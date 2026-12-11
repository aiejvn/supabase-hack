// Shared data access for all API routes and the MCP server. Reads Supabase over its REST API (public read-only via RLS).
const URL_ = process.env.SUPABASE_URL || 'https://sintfptswkataerilngk.supabase.co';
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_vIafUftYBewkOCn4pbh8IQ_K2BN1qpC';

async function rest(path, { all = false } = {}) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Range: `${from}-${from + 999}` } });
    if (!r.ok) throw new Error(`supabase ${path}: ${r.status} ${await r.text()}`);
    const rows = await r.json();
    out.push(...rows);
    if (!all || rows.length < 1000) return out;
  }
}

let cache = null;
let cachedAt = 0;
export async function load() {
  if (cache && Date.now() - cachedAt < 60_000) return cache;
  const [crews, personas, infrastructure, events, victims, routing, glossary, countries] = await Promise.all([
    rest('crews?select=*'), rest('personas?select=*'), rest('infrastructure?select=*'),
    rest('events?select=*&order=ts.desc', { all: true }), rest('victim_signals?select=*', { all: true }),
    rest('routing_contacts?select=*'), rest('glossary?select=*&order=term'), rest('countries?select=*'),
  ]);
  const crewById = Object.fromEntries(crews.map((c) => [c.id, c]));
  const countryByIso = Object.fromEntries(countries.map((c) => [c.iso2, c]));
  for (const e of events) e.crew_name = crewById[e.crew_id]?.name ?? e.crew_id;
  // Live data: windows are measured from now, not from the newest event.
  const asOf = Date.now();
  cache = { crews, personas, infrastructure, events, victims, routing, glossary, countries, crewById, countryByIso, asOf };
  cachedAt = Date.now();
  return cache;
}

export const WINDOWS = { '24h': 1, '7d': 7, '30d': 30, '90d': 90 };
const windowMs = (w) => (WINDOWS[w] ?? 7) * 864e5;

export function inWindow(d, win, { branch, crew } = {}) {
  const ms = windowMs(win);
  const lo = d.asOf - ms;
  const prevLo = lo - ms;
  const ok = (e) => (!crew || e.crew_id === crew) && (!branch || d.crewById[e.crew_id]?.branch === branch);
  const cur = [], prev = [];
  for (const e of d.events) {
    if (!ok(e)) continue;
    const t = Date.parse(e.ts);
    if (t > lo) cur.push(e);
    else if (t > prevLo) prev.push(e);
  }
  return { cur, prev, lo };
}

export function trend(cur, prev) {
  if (prev === 0) return cur > 0 ? 'rising' : 'steady';
  const r = cur / prev;
  return r > 1.15 ? 'rising' : r < 0.85 ? 'cooling' : 'steady';
}

const count = (arr, key) => arr.reduce((m, x) => ((m[key(x)] = (m[key(x)] || 0) + 1), m), {});
const BRANCH_WORD = { hacking_fraud: 'hacking/fraud', extortion: 'extortion', violence_for_hire: 'violence-for-hire' };

export async function mapSnapshot({ window = '7d', branch, crew } = {}) {
  const d = await load();
  const { cur, prev, lo } = inWindow(d, window, { branch, crew });
  const byC = count(cur, (e) => e.country);
  const byCPrev = count(prev, (e) => e.country);
  const max = Math.max(1, ...Object.values(byC));
  const vByC = {};
  const vLo = new Date(lo - 6 * 864e5).toISOString().slice(0, 10);
  for (const v of d.victims) if (v.week >= vLo) vByC[v.country] = (vByC[v.country] || 0) + v.count;
  const countries = d.countries.map((c) => {
    const evs = cur.filter((e) => e.country === c.iso2);
    const crews = Object.entries(count(evs, (e) => e.crew_id)).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ id, name: d.crewById[id]?.name ?? id, count: n }));
    return { iso2: c.iso2, num: c.num, name: c.name, lon: c.lon, lat: c.lat, events: byC[c.iso2] || 0, heat: (byC[c.iso2] || 0) / max, trend: trend(byC[c.iso2] || 0, byCPrev[c.iso2] || 0), top_crews: crews, victim_signals: vByC[c.iso2] || 0 };
  });
  // Links: countries sharing the same crew; weight = min of the two counts.
  const crewCountry = {};
  for (const e of cur) ((crewCountry[e.crew_id] ||= {})[e.country] = (crewCountry[e.crew_id][e.country] || 0) + 1);
  const links = [];
  for (const [cid, m] of Object.entries(crewCountry)) {
    const top = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 5);
    for (let i = 1; i < top.length; i++) links.push({ from: top[0][0], to: top[i][0], crew_id: cid, crew_name: d.crewById[cid]?.name ?? cid, weight: Math.min(top[0][1], top[i][1]) });
  }
  const activeCrews = new Set(cur.map((e) => e.crew_id));
  const topCountry = countries.slice().sort((a, b) => b.events - a.events)[0];
  const byBranch = count(cur, (e) => d.crewById[e.crew_id]?.branch);
  const topBranch = Object.entries(byBranch).sort((a, b) => b[1] - a[1])[0];
  const overall = trend(cur.length, prev.length);
  const summary = cur.length
    ? `${cur.length} events in the last ${window} across ${Object.keys(byC).length} countries, ${overall} versus the previous ${window}. Most activity: ${topCountry.name}; biggest branch: ${BRANCH_WORD[topBranch[0]]}.`
    : `No activity in the last ${window}.`;
  return { window, as_of: new Date(d.asOf).toISOString(), totals: { events: cur.length, countries: Object.keys(byC).length, crews_active: activeCrews.size }, summary, trend: overall, by_branch: byBranch,
    countries, links: links.sort((a, b) => b.weight - a.weight).slice(0, 40), recent: cur.slice(0, 300) };
}

function daily(d, events, days) {
  const out = [];
  const byDay = count(events, (e) => e.ts.slice(0, 10));
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(d.asOf - i * 864e5).toISOString().slice(0, 10);
    out.push({ date, count: byDay[date] || 0 });
  }
  return out;
}

export async function listCrews({ window = '7d' } = {}) {
  const d = await load();
  const { cur, prev } = inWindow(d, window);
  const c1 = count(cur, (e) => e.crew_id), c0 = count(prev, (e) => e.crew_id);
  return { crews: d.crews.map((c) => {
    const ev = d.events.filter((e) => e.crew_id === c.id);
    return { ...c, events_window: c1[c.id] || 0, events_prev_window: c0[c.id] || 0, trend: trend(c1[c.id] || 0, c0[c.id] || 0), spark: daily(d, ev, 30).map((x) => x.count) };
  }).sort((a, b) => b.events_window - a.events_window) };
}

export async function getCrew(id) {
  const d = await load();
  const crew = d.crewById[id];
  if (!crew) return null;
  const ev = d.events.filter((e) => e.crew_id === id);
  const personas = d.personas.filter((p) => p.crew_ids.includes(id));
  const infrastructure = d.infrastructure.filter((i) => i.crew_ids.includes(id));
  const related = new Map();
  for (const x of [...personas, ...infrastructure]) for (const other of x.crew_ids) if (other !== id) related.set(other, { id: other, name: d.crewById[other]?.name ?? other, via: x.handle ? `persona ${x.handle}` : `${x.type} ${x.identifier}` });
  for (const a of crew.aliases || []) for (const c of d.crews) if (c.id !== id && a.includes(c.name) && !related.has(c.id)) related.set(c.id, { id: c.id, name: c.name, via: 'lineage (split or rebrand)' });
  return { crew, personas, infrastructure, events: ev.slice(0, 200), daily: daily(d, ev, 90), related_crews: [...related.values()] };
}

export async function getCountry(iso2, window = '7d') {
  const d = await load();
  const c = d.countryByIso[iso2];
  if (!c) return null;
  const { cur, prev } = inWindow(d, window);
  const ev = cur.filter((e) => e.country === iso2);
  const pv = prev.filter((e) => e.country === iso2);
  const crews = Object.entries(count(ev, (e) => e.crew_id)).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, name: d.crewById[id]?.name, branch: d.crewById[id]?.branch, count: n }));
  const t = trend(ev.length, pv.length);
  const vs = Object.entries(d.victims.filter((v) => v.country === iso2).reduce((m, v) => ((m[v.category] = (m[v.category] || 0) + v.count), m), {})).map(([category, n]) => ({ category, count: n })).sort((a, b) => b.count - a.count);
  const topBranch = Object.entries(count(ev, (e) => d.crewById[e.crew_id]?.branch)).sort((a, b) => b[1] - a[1])[0];
  const summary = ev.length ? `${topBranch ? BRANCH_WORD[topBranch[0]][0].toUpperCase() + BRANCH_WORD[topBranch[0]].slice(1) : 'Activity'} activity ${t}, ${crews.length} crew${crews.length === 1 ? '' : 's'} active in the last ${window}.` : `No activity in the last ${window}.`;
  return { country: { iso2, name: c.name }, summary, trend: t, crews, events: ev.slice(0, 50), victim_signals: vs };
}

export async function search(q) {
  const d = await load();
  const s = String(q || '').toLowerCase().trim();
  if (!s) return { crews: [], personas: [], infrastructure: [], countries: [] };
  const has = (...xs) => xs.some((x) => String(x ?? '').toLowerCase().includes(s));
  return {
    crews: d.crews.filter((c) => has(c.id, c.name, ...(c.aliases || []))).slice(0, 10),
    personas: d.personas.filter((p) => has(p.handle)).slice(0, 10),
    infrastructure: d.infrastructure.filter((i) => has(i.identifier, i.invite_link)).slice(0, 10),
    countries: d.countries.filter((c) => has(c.name, c.iso2)).map((c) => ({ iso2: c.iso2, name: c.name })).slice(0, 10),
  };
}

const EU = ['IE', 'DE', 'NL', 'SE', 'FI', 'DK', 'FR', 'BE', 'ES', 'IT', 'PT', 'PL', 'CZ', 'AT', 'EE', 'LT', 'RO', 'GR'];
const REGION = { US: 'US', GB: 'UK', CA: 'CA', AU: 'AU', NZ: 'NZ', IN: 'IN' };
export const regionFor = (iso2) => REGION[iso2] || (EU.includes(iso2) ? 'EU' : 'OTHER');

export async function routing(country = 'US', finding = 'cyber') {
  const d = await load();
  const region = regionFor(country);
  const base = ['platform', 'personal', 'org_creds'].includes(finding) ? 'ANY' : region;
  let contacts = d.routing.filter((r) => r.region === base && r.finding === finding);
  if (finding === 'org_creds') contacts = contacts.concat(d.routing.filter((r) => r.region === region && r.finding === 'cyber'));
  if (finding === 'child') contacts = contacts.concat(d.routing.filter((r) => r.region === 'OTHER' && r.body.includes('Take It Down')));
  if (!contacts.length) contacts = d.routing.filter((r) => r.region === 'OTHER' && r.finding === finding);
  const seen = new Set();
  contacts = contacts.filter((c) => !seen.has(c.body) && seen.add(c.body)).map(({ body, url, last_verified }) => ({ body, url, last_verified }));
  return { region, country_name: d.countryByIso[country]?.name ?? country, finding, contacts };
}

export async function glossary() {
  const d = await load();
  return { terms: d.glossary };
}

export async function events({ crew, country, type, since, until, limit = 100 } = {}) {
  const d = await load();
  const out = d.events.filter((e) => (!crew || e.crew_id === crew) && (!country || e.country === country) && (!type || e.type === type) && (!since || e.ts > since) && (!until || e.ts <= until));
  return { count: out.length, events: out.slice(0, Math.min(Number(limit) || 100, 1000)) };
}

export async function pivot(value) {
  const d = await load();
  const s = String(value || '').toLowerCase();
  const infra = d.infrastructure.filter((i) => i.identifier.toLowerCase() === s || (i.invite_link || '').toLowerCase() === s || i.identifier.toLowerCase().includes(s));
  const personas = d.personas.filter((p) => p.handle.toLowerCase().includes(s));
  const crewIds = new Set([...infra, ...personas].flatMap((x) => x.crew_ids));
  return { match: { infrastructure: infra, personas }, crews: [...crewIds].map((id) => d.crewById[id]), events: d.events.filter((e) => infra.some((i) => i.id === e.infra_id)).slice(0, 50) };
}

export async function updates(since) {
  const d = await load();
  const s = since || new Date(d.asOf - 864e5).toISOString();
  const ev = d.events.filter((e) => e.ts > s);
  const crews = d.crews.filter((c) => (c.updated_at || '') > s);
  return { since: s, events: ev, crews, next_cursor: ev.length ? ev[0].ts : s };
}
