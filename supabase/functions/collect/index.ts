// Phase 2 collector: pulls public, googleable OSINT into public.raw_items (service-role only, see migration).
// Invoked every 15 min by pg_cron (supabase/cron.sql). Each run handles the least-recently-run sources, then
// backfills full page text for items whose feed only carried a snippet. Text only: media is never downloaded.
import { createClient } from 'jsr:@supabase/supabase-js@2';

type Item = { url: string; title?: string; published_at?: string | null; body?: string; full_text?: boolean; meta?: Record<string, unknown> };
type Source = { id: string; run: (cursor: string | null) => Promise<Item[]> };

const UA = 'Mozilla/5.0 (compatible; ComSight-collector; +https://comsight.vercel.app)';
const SOURCES_PER_RUN = 10;
const BACKFILL_PER_RUN = 30;
const BODY_CAP = 50_000;

// Terms tagged on every item (raw_items.matched). Nothing is dropped for not matching.
const WATCH = ['the com', '764', 'scattered spider', 'shinyhunters', 'lapsus', 'octo tempest', 'unc3944', 'sextortion', 'swatting', 'sim swap', 'sim-swap', 'no lives matter', 'cvlt', 'nihilistic violent'];
const WATCH_RE = WATCH.map((t) => [t, new RegExp(`\\b${t.replace(/[$-]/g, '\\$&')}\\b`, 'i')] as const);
const SEARCH_TERMS = ['"Scattered Spider"', 'ShinyHunters', '"764 network"', '"the Com" cybercrime', 'sextortion', 'swatting', '"SIM swap"'];

const RSS = {
  fbi: 'https://www.fbi.gov/feeds/national-press-releases/rss.xml',
  ic3: 'https://www.ic3.gov/PSA/RSS',
  nca: 'https://www.nationalcrimeagency.gov.uk/news?format=feed&type=rss',
  europol: 'https://www.europol.europa.eu/cms/api/rss/news',
  krebs: 'https://krebsonsecurity.com/feed/',
  unit42: 'https://unit42.paloaltonetworks.com/feed/',
  microsoft: 'https://www.microsoft.com/en-us/security/blog/feed/',
  crowdstrike: 'https://www.crowdstrike.com/en-us/blog/feed',
  bleepingcomputer: 'https://www.bleepingcomputer.com/feed/',
  therecord: 'https://therecord.media/feed',
  databreaches: 'https://databreaches.net/feed/',
  cyberscoop: 'https://cyberscoop.com/feed/',
  securityweek: 'https://www.securityweek.com/feed/',
  darkreading: 'https://www.darkreading.com/rss.xml',
  theregister: 'https://www.theregister.com/security/headlines.atom',
  thehackernews: 'https://thehackernews.com/feeds/posts/default',
  '404media': 'https://www.404media.co/rss/',
  techcrunch: 'https://techcrunch.com/category/security/feed/',
};

const get = async (url: string, headers: Record<string, string> = {}) => {
  const r = await fetch(url, { headers: { 'User-Agent': UA, ...headers }, signal: AbortSignal.timeout(15_000), redirect: 'follow' });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };
const decode = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m);
const cdata = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
export function htmlToText(html: string) {
  let h = html.replace(/<(script|style|noscript|svg|head|nav|footer|form)\b[\s\S]*?<\/\1>/gi, ' ');
  const main = h.match(/<article\b[\s\S]*<\/article>/i) ?? h.match(/<main\b[\s\S]*<\/main>/i);
  if (main) h = main[0];
  h = h.replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ');
  return decode(h).replace(/[ \t\f\r]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, BODY_CAP);
}
const iso = (d: string | number | undefined | null) => {
  if (d === undefined || d === null || d === '') return null;
  const t = typeof d === 'number' ? d : Date.parse(d);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};
const tag = (block: string, name: string) => block.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i'))?.[1];

// RSS 2.0 and Atom. content:encoded counts as full text; a bare description is a snippet to backfill later.
async function rss(url: string): Promise<Item[]> {
  const xml = await (await get(url)).text();
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>|<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  return blocks.map((b) => {
    const link = cdata(tag(b, 'link') ?? '').trim() || b.match(/<link\b[^>]*href="([^"]+)"/i)?.[1] || '';
    const content = tag(b, 'content:encoded') ?? tag(b, 'content');
    const desc = content ?? tag(b, 'description') ?? tag(b, 'summary') ?? '';
    return { url: decode(link), title: htmlToText(decode(cdata(tag(b, 'title') ?? ''))), published_at: iso(cdata(tag(b, 'pubDate') ?? tag(b, 'published') ?? tag(b, 'updated') ?? tag(b, 'dc:date') ?? '').trim()),
      body: htmlToText(decode(cdata(desc))), full_text: !!content && content.length > 1500 };
  }).filter((i) => i.url);
}

const names = (x: unknown) => (Array.isArray(x) ? x.map((c) => c.name) : []);

// DOJ API ignores keyword filters, so this takes every press release (newest first) until it reaches the cursor.
async function doj(cursor: string | null): Promise<Item[]> {
  const out: Item[] = [];
  for (let page = 0; page < 3; page++) {
    const j = await (await get(`https://www.justice.gov/api/v1/press_releases.json?pagesize=50&page=${page}&sort=date&direction=DESC`)).json();
    for (const r of j.results ?? []) out.push({ url: r.url, title: r.title, published_at: iso(Number(r.date) * 1000), body: htmlToText(r.body ?? ''), full_text: true,
      meta: { component: names(r.component), topic: names(r.topic), uuid: r.uuid } });
    if (!cursor || !j.results?.length || out.at(-1)!.published_at! <= cursor) break;
  }
  return out;
}

// GDELT allows one request per 5s, so it is a single combined query per run. Its OR groups take only words or quoted phrases.
async function gdelt(): Promise<Item[]> {
  const q = encodeURIComponent(`(${SEARCH_TERMS.filter((t) => /^("[^"]+"|\S+)$/.test(t)).join(' OR ')})`);
  const r = await get(`https://api.gdeltproject.org/api/v2/doc/doc?query=${q}&mode=artlist&format=json&maxrecords=250&timespan=1d&sort=datedesc`);
  const text = await r.text();
  if (!text.startsWith('{')) throw new Error(`gdelt: ${text.slice(0, 120)}`);
  return (JSON.parse(text).articles ?? []).map((a: Record<string, string>) => ({ url: a.url, title: a.title,
    published_at: iso(a.seendate?.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z')),
    meta: { domain: a.domain, language: a.language, sourcecountry: a.sourcecountry } }));
}

// Google News links are JS redirects that can't be resolved server-side, so these stay title + snippet (GDELT has direct URLs).
const gnews = (term: string) => async () => (await rss(`https://news.google.com/rss/search?q=${encodeURIComponent(term)}&hl=en-US&gl=US&ceid=US:en`))
  .map((i) => ({ ...i, full_text: true, meta: { query: term, note: 'google news redirect; snippet only' } }));

// Bing News RSS still answers datacenter IPs (Google News and GDELT throttle them). Links wrap the article URL in `url=`.
const bing = (term: string) => async () => (await rss(`https://www.bing.com/news/search?q=${encodeURIComponent(term)}&format=rss`))
  .map((i) => ({ ...i, url: new URL(i.url).searchParams.get('url') ?? i.url, meta: { query: term } }));

async function courtlistener(): Promise<Item[]> {
  const token = Deno.env.get('COURTLISTENER_TOKEN')!;
  const q = encodeURIComponent(SEARCH_TERMS.join(' OR '));
  const j = await (await get(`https://www.courtlistener.com/api/rest/v4/search/?type=r&order_by=dateFiled%20desc&q=${q}`, { Authorization: `Token ${token}` })).json();
  return (j.results ?? []).map((r: Record<string, any>) => ({ url: `https://www.courtlistener.com${r.docket_absolute_url}`, title: r.caseName, published_at: iso(r.dateFiled),
    body: htmlToText((r.recap_documents ?? []).map((d: Record<string, string>) => d.snippet ?? '').join('\n')), meta: { court: r.court, docket_number: r.docketNumber } }));
}

// Public channel web previews (t.me/s/<channel>): the last ~20 posts. Post text is kept; photos and files are not.
async function telegram(channel: string): Promise<Item[]> {
  const html = await (await get(`https://t.me/s/${channel}`)).text();
  return html.split('tgme_widget_message_wrap').slice(1).map((b) => {
    const post = b.match(/data-post="([^"]+)"/)?.[1];
    const text = b.match(/tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
    return { url: post ? `https://t.me/${post}` : '', published_at: iso(b.match(/<time datetime="([^"]+)"/)?.[1]), body: htmlToText(text), full_text: true, meta: { channel } };
  }).filter((i) => i.url);
}

function sources(): Source[] {
  const list: Source[] = [
    ...Object.entries(RSS).map(([id, url]) => ({ id, run: () => rss(url) })),
    { id: 'doj', run: doj },
    { id: 'gdelt', run: gdelt },
    ...SEARCH_TERMS.map((t) => ({ id: `gnews:${t}`, run: gnews(t) })),
    ...SEARCH_TERMS.map((t) => ({ id: `bing:${t}`, run: bing(t) })),
  ];
  if (Deno.env.get('COURTLISTENER_TOKEN')) list.push({ id: 'courtlistener', run: courtlistener });
  for (const ch of (Deno.env.get('TELEGRAM_CHANNELS') ?? '').split(',').map((s) => s.trim()).filter(Boolean)) list.push({ id: `tg:${ch}`, run: () => telegram(ch) });
  return list;
}

const matched = (i: Item) => WATCH_RE.filter(([, re]) => re.test(`${i.title ?? ''}\n${i.body ?? ''}`)).map(([t]) => t);

Deno.serve(async (req) => {
  const deadline = Date.now() + 110_000;
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  // The cron secret lives only in Vault; Postgres compares it (supabase/migrations/*_collect_auth.sql).
  const { data: authorized } = await db.rpc('collect_secret_ok', { s: req.headers.get('x-cron-secret') ?? '' });
  if (authorized !== true) return new Response('unauthorized', { status: 401 });
  const report: Record<string, unknown> = {};

  const { data: state = [] } = await db.from('source_state').select('*');
  const byId = Object.fromEntries((state ?? []).map((s) => [s.source, s]));
  const due = sources().sort((a, b) => (byId[a.id]?.last_run ?? '').localeCompare(byId[b.id]?.last_run ?? '')).slice(0, SOURCES_PER_RUN);

  for (const src of due) {
    if (Date.now() > deadline) break;
    const prev = byId[src.id];
    try {
      const items = (await src.run(prev?.cursor ?? null)).filter((i) => /^https?:\/\//.test(i.url));
      const rows = items.map((i) => ({ source: src.id, url: i.url, title: i.title || null, published_at: i.published_at ?? null, body: i.body || null,
        full_text: i.full_text ?? false, matched: matched(i), meta: i.meta ?? {} }));
      const { data: inserted, error } = rows.length ? await db.from('raw_items').upsert(rows, { onConflict: 'source,url', ignoreDuplicates: true }).select('id') : { data: [], error: null };
      if (error) throw error;
      const newest = rows.map((r) => r.published_at).filter(Boolean).sort().at(-1) ?? prev?.cursor ?? null;
      await db.from('source_state').upsert({ source: src.id, cursor: newest, last_run: new Date().toISOString(), last_error: null, items_total: (prev?.items_total ?? 0) + (inserted?.length ?? 0) });
      report[src.id] = { fetched: rows.length, new: inserted?.length ?? 0 };
    } catch (e) {
      const msg = String((e as Error).message ?? e).slice(0, 500);
      await db.from('source_state').upsert({ source: src.id, cursor: prev?.cursor ?? null, last_run: new Date().toISOString(), last_error: msg, items_total: prev?.items_total ?? 0 });
      report[src.id] = { error: msg };
    }
  }

  // Backfill: fetch the linked page for snippet-only items. full_text flips to true either way so failures aren't retried forever.
  const { data: pending = [] } = await db.from('raw_items').select('id,url,title,body,meta,published_at').eq('full_text', false).order('fetched_at').limit(BACKFILL_PER_RUN);
  let filled = 0;
  await Promise.all((pending ?? []).map(async (row) => {
    if (Date.now() > deadline) return;
    let body = row.body, meta = row.meta ?? {}, published_at = row.published_at;
    try {
      const r = await get(row.url);
      if (!(r.headers.get('content-type') ?? '').includes('html')) throw new Error(`skipped ${r.headers.get('content-type')}`);
      const html = await r.text();
      const text = htmlToText(html);
      // JS-rendered pages (Europol) come back as a loading stub; keep the feed text then.
      if (text.length <= (row.body?.length ?? 0)) throw new Error('page text shorter than feed text (JS-rendered?)');
      body = text;
      // Feeds without dates: take the page's own publish time.
      published_at ??= iso(html.match(/article:published_time"\s+content="([^"]+)"/)?.[1] ?? html.match(/<time[^>]+datetime="([^"]+)"/)?.[1]);
      meta = { ...meta, resolved_url: r.url };
      filled++;
    } catch (e) {
      meta = { ...meta, fetch_error: String((e as Error).message ?? e).slice(0, 200) };
    }
    await db.from('raw_items').update({ body, published_at, full_text: true, meta, matched: matched({ url: row.url, title: row.title, body }) }).eq('id', row.id);
  }));
  report.backfill = { attempted: pending?.length ?? 0, filled };

  return Response.json(report);
});
