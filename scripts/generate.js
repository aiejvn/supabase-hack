// Generates fictional Com mock data as SQL seed files in ../seed.
// Run: node scripts/generate.js
// Every crew, handle, channel, domain and wallet here is invented. Domains use the reserved .example TLD.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { COUNTRIES, BY_ISO } from '../shared/countries.js';

const END = Date.parse('2026-12-10T22:00:00Z');
const DAYS = 90;
const START = END - DAYS * 864e5;

// Deterministic PRNG so the seed is reproducible.
let s = 20261210;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const wpick = (items, w) => {
  const t = w.reduce((a, b) => a + b, 0);
  let r = rnd() * t;
  for (let i = 0; i < items.length; i++) if ((r -= w[i]) <= 0) return items[i];
  return items.at(-1);
};
const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => `array[${a.map(q).join(',')}]::text[]`;
const day = (d) => new Date(START + d * 864e5).toISOString().slice(0, 10);

const ETY_CLUSTER =
  'Unnamed cluster. Like Microsoft\'s "Storm-####" and Mandiant\'s "UNC####", a COM-C number means activity is grouped but not yet understood well enough to name. It is promoted to a named crew once its identity is stable.';

// start/end: active day range. base: events per day at peak. trend: growth over its life (+ rising, - fading).
const CREWS = [
  { id: 'CRW-01', name: 'Glasshook', branch: 'hacking_fraud', tier: 'III', start: 0, end: 90, base: 5.2, trend: 0.2, home: ['US', 'GB', 'CA'],
    aliases: ['COM-C014 (cluster ID before promotion)'],
    ety: 'Named crew (promoted from COM-C014). "Glasshook" refers to its cloned login pages: a transparent lure with a hook. Tier III: runs its own phone-based social engineering against help desks, the top end of Com capability.',
    summary: 'SIM-swap and help-desk social engineering crew targeting telecom and SaaS accounts.' },
  { id: 'CRW-02', name: 'Static Choir', branch: 'hacking_fraud', tier: 'II', start: 0, end: 90, base: 3.4, trend: 0, home: ['GB', 'US', 'NL'],
    aliases: ['StaticChoir', 'S-Choir'],
    ety: 'Named crew. From the bot-voiced "choir" calls it uses in phone scams. Tier II: buys phishing kits and reuses known exploits.',
    summary: 'Phishing-kit reseller and account-takeover crew.' },
  { id: 'CRW-03', name: 'Paper Lantern', branch: 'hacking_fraud', tier: 'III', start: 0, end: 90, base: 4.0, trend: -0.3, home: ['US', 'CA', 'AU'], splitDay: 40, splitInto: 'COM-C118',
    aliases: ['PLantern'],
    ety: 'Named crew. From its habit of "lighting up" leaked data on paste sites before selling it. Tier III. Split on ' + 'day 40 of the window; the breakaway is tracked as COM-C118.',
    summary: 'Data-theft and extortion-for-leak crew; lost members in a split.' },
  { id: 'CRW-04', name: 'Kerosene Saints', branch: 'extortion', tier: 'I', start: 0, end: 90, base: 3.6, trend: 0.9, home: ['US', 'GB', 'DE', 'SE'],
    aliases: ['KSaints', 'k3rosene'],
    ety: 'Named crew. Self-chosen name seen in recruitment posts. Tier I: relies on intimidation rather than technical skill.',
    summary: 'Extortion crew targeting young users on gaming and chat platforms; activity rising.' },
  { id: 'CRW-05', name: 'Hollow Vow', branch: 'extortion', tier: 'II', start: 0, end: 90, base: 2.8, trend: 0.1, home: ['GB', 'IE', 'AU', 'NZ'],
    aliases: ['HVow'],
    ety: 'Named crew. From the false promises used in its grooming scripts. Tier II.',
    summary: 'Extortion crew operating across English-speaking time zones.' },
  { id: 'CRW-06', name: 'Night Ledger', branch: 'hacking_fraud', tier: 'II', start: 0, end: 55, base: 3.2, trend: 0.2, home: ['US', 'DE', 'PL'], takedownDay: 55, rebrandInto: 'CRW-07',
    aliases: ['NLedger'],
    ety: 'Named crew. From the crypto-theft ledgers it posted as bragging. Disrupted on day 55 by a takedown; resurfaced as Ashfall Ledger.',
    summary: 'Crypto-theft crew; disrupted by a takedown, then rebranded.' },
  { id: 'CRW-07', name: 'Ashfall Ledger', branch: 'hacking_fraud', tier: 'II', start: 62, end: 90, base: 3.0, trend: 0.6, home: ['US', 'DE', 'RO'],
    aliases: ['Night Ledger (previous name)'],
    ety: 'Named crew. Rebrand of Night Ledger after its takedown: "ash" after the fire. Same infrastructure overlap and personas confirm the link.',
    summary: 'Rebrand of Night Ledger; rebuilding quickly.' },
  { id: 'CRW-08', name: 'Velvet Gnash', branch: 'violence_for_hire', tier: 'I', start: 0, end: 90, base: 2.2, trend: 0.3, home: ['US', 'CA', 'MX'],
    aliases: ['VGnash'],
    ety: 'Named crew. From the name of its main channel. Tier I.',
    summary: 'Advertises swatting and violence-for-hire; mostly threats, some real-world incidents.' },
  { id: 'CRW-09', name: 'Brickwave', branch: 'violence_for_hire', tier: 'I', start: 0, end: 70, base: 2.0, trend: -0.9, home: ['GB', 'FR', 'NL'],
    aliases: ['brickw4ve'],
    ety: 'Named crew. From its "brick through the window" advertisements. Tier I. Fading since mid-window.',
    summary: 'Violence-for-hire crew, now going quiet.' },
  { id: 'CRW-10', name: 'Moth Signal', branch: 'extortion', tier: 'I', start: 0, end: 90, base: 2.6, trend: -0.2, home: ['US', 'BR', 'PH'], splitDay: 30, splitInto: 'COM-C121',
    aliases: ['MothSig'],
    ety: 'Named crew. From the moth emoji used as its signature. Tier I. Split on day 30; breakaway tracked as COM-C121.',
    summary: 'Extortion crew with a wide geographic spread.' },
  { id: 'COM-C107', name: 'COM-C107', cluster: true, branch: 'hacking_fraud', tier: 'I', start: 10, end: 90, base: 1.4, trend: 0.4, home: ['IN', 'SG', 'AE'],
    aliases: [], ety: ETY_CLUSTER, summary: 'Small account-takeover cluster, not yet named.' },
  { id: 'COM-C118', name: 'COM-C118', cluster: true, branch: 'hacking_fraud', tier: 'II', start: 40, end: 90, base: 2.0, trend: 0.7, home: ['CA', 'AU', 'US'],
    aliases: ['Paper Lantern (parent crew)'], ety: ETY_CLUSTER + ' Broke away from Paper Lantern.', summary: 'Breakaway from Paper Lantern; growing.' },
  { id: 'COM-C121', name: 'COM-C121', cluster: true, branch: 'extortion', tier: 'I', start: 30, end: 90, base: 1.6, trend: 0.3, home: ['BR', 'AR', 'MX'],
    aliases: ['Moth Signal (parent crew)'], ety: ETY_CLUSTER + ' Broke away from Moth Signal.', summary: 'Breakaway from Moth Signal, Latin America focus.' },
  { id: 'COM-C126', name: 'COM-C126', cluster: true, branch: 'violence_for_hire', tier: 'I', start: 75, end: 90, base: 1.8, trend: 1.2, home: ['AU', 'NZ', 'GB'],
    aliases: [], ety: ETY_CLUSTER, summary: 'New cluster advertising swatting; appeared two weeks ago.' },
];

const TYPES = {
  hacking_fraud: [['sim_swap', 4], ['phishing_kit', 3], ['credential_leak', 3], ['crypto_theft', 2], ['recruitment_post', 3], ['new_channel', 1]],
  extortion: [['extortion_campaign', 5], ['recruitment_post', 4], ['new_channel', 1.5], ['doxxing_threat', 2], ['platform_removal', 1]],
  violence_for_hire: [['violence_ad', 4], ['swatting_threat', 4], ['recruitment_post', 3], ['new_channel', 1]],
};

const SUMMARY = {
  sim_swap: (c, k) => `SIM-swap attempt against a mobile customer in ${k} attributed to ${c}`,
  phishing_kit: (c, k) => `${c} advertised an updated phishing kit; lure pages seen targeting users in ${k}`,
  credential_leak: (c, k) => `Batch of leaked credentials for organisations in ${k} posted by ${c}`,
  crypto_theft: (c, k) => `Crypto wallet drain linked to ${c}; victim reported in ${k}`,
  recruitment_post: (c, k) => `${c} posted a recruitment call aimed at teenagers; responses seen from ${k}`,
  new_channel: (c, k) => `${c} opened a new channel; early members located in ${k}`,
  extortion_campaign: (c, k) => `Extortion messages to young users in ${k} traced to ${c}`,
  doxxing_threat: (c, k) => `${c} threatened to publish a target's personal details (${k})`,
  platform_removal: (c, k) => `Platform removed accounts tied to ${c} after reports from ${k}`,
  violence_ad: (c, k) => `${c} advertised violence-for-hire services targeting ${k}`,
  swatting_threat: (c, k) => `Swatting threat against an address in ${k} claimed by ${c}`,
  split: (c, k) => `${c} split; a breakaway group is now tracked separately`,
  takedown: (c, k) => `Law-enforcement takedown disrupted ${c}'s main channels`,
  rebrand: (c, k) => `${c} resurfaced under a new name with overlapping infrastructure`,
};

const ADJ = ['void', 'neon', 'quiet', 'rust', 'feral', 'ghost', 'lunar', 'acid', 'velvet', 'cinder', 'hollow', 'static', 'paper', 'grim', 'ivory', 'mute'];
const NOUN = ['tulip', 'fox', 'saint', 'wire', 'moth', 'heron', 'ledger', 'lantern', 'brick', 'choir', 'hook', 'drift', 'ember', 'nail', 'pike', 'crow'];
const PLATFORMS = ['Discord', 'Telegram', 'Instagram', 'Roblox', 'TikTok', 'Snapchat'];
const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(rnd() * 16)]).join('');
const confidence = () => wpick(['Confirmed', 'Corroborated', 'Unverified', 'Disputed'], [25, 56, 15, 4]);

// Infrastructure and personas per crew.
const infra = [];
const personas = [];
for (const c of CREWS) {
  const slug = c.name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const items = [
    ['discord_server', `${slug}-hq`, `https://discord.gg/mock${hex(6)}`],
    ['telegram_channel', `@${slug}_${hex(3)}`, `https://t.me/mock_${slug}${hex(3)}`],
    ['domain', `${slug}-${hex(4)}.example`, null],
    ['wallet', `bc1qmock${hex(30)}`, null],
  ];
  if (rnd() < 0.6) items.push(['telegram_bot', `@${slug}_bot`, `https://t.me/mock_${slug}_bot`]);
  if (rnd() < 0.5) items.push(['paste', `paste-${hex(8)}.example`, null]);
  items.forEach(([type, identifier, link], i) => {
    const fs = Math.max(c.start, Math.floor(rnd() * 30) + c.start);
    infra.push({ id: `INF-${c.id}-${i + 1}`, type, identifier, invite_link: link, crew_ids: [c.id], confidence: confidence(), first_seen: day(fs), last_seen: day(Math.min(c.end, 89)) });
  });
  const n = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const handle = `${pick(ADJ)}${pick(NOUN)}_${Math.floor(rnd() * 99)}`;
    personas.push({ id: `PER-${c.id}-${i + 1}`, handle, platforms: [...new Set([pick(PLATFORMS), pick(PLATFORMS)])], crew_ids: [c.id], confidence: confidence(), first_seen: day(c.start), last_seen: day(Math.min(c.end, 89)) });
  }
}
// Shared infrastructure that links crews (pivots).
const link = (inf, crew) => inf.crew_ids.push(crew);
link(infra.find((i) => i.id === 'INF-CRW-06-4'), 'CRW-07'); // Ledger wallet reused after rebrand
link(infra.find((i) => i.id === 'INF-CRW-03-2'), 'COM-C118'); // Paper Lantern channel shared with breakaway
link(infra.find((i) => i.id === 'INF-CRW-10-1'), 'COM-C121');
link(infra.find((i) => i.id === 'INF-CRW-01-3'), 'CRW-02'); // shared phishing domain
personas.find((p) => p.id === 'PER-CRW-06-1').crew_ids.push('CRW-07');
personas.find((p) => p.id === 'PER-CRW-04-1').crew_ids.push('CRW-05');

// Events.
const events = [];
let eid = 0;
const countryWeights = (c) => COUNTRIES.map((k) => k.weight * (c.home.includes(k.iso2) ? 6 : 1));
for (const c of CREWS) {
  const [types, tw] = [TYPES[c.branch].map((t) => t[0]), TYPES[c.branch].map((t) => t[1])];
  const crewInfra = infra.filter((i) => i.crew_ids.includes(c.id));
  for (let d = c.start; d < Math.min(c.end, DAYS); d++) {
    const life = (d - c.start) / Math.max(1, c.end - c.start);
    let rate = c.base * Math.max(0.15, 1 + c.trend * (life - 0.5) * 2);
    if (c.splitDay && d >= c.splitDay) rate *= 0.6;
    if (c.takedownDay && d >= c.takedownDay - 3) rate *= 0.4;
    const dow = new Date(START + d * 864e5).getUTCDay();
    if (dow === 0 || dow === 6) rate *= 1.35;
    const n = Math.max(0, Math.round(rate + (rnd() - 0.5) * rate * 0.8));
    for (let i = 0; i < n; i++) {
      const country = wpick(COUNTRIES, countryWeights(c));
      const localHour = wpick([...Array(24).keys()], [2, 1.5, 1, 0.5, 0.3, 0.3, 0.3, 0.5, 0.7, 0.8, 1, 1.2, 1.5, 1.6, 1.8, 2.2, 3, 3.8, 4.6, 5.2, 5.6, 5, 4, 3]);
      const ts = START + d * 864e5 + (localHour - country.utc) * 36e5 + Math.floor(rnd() * 36e5);
      if (ts > END) continue;
      const type = wpick(types, tw);
      events.push({ id: `EVT-${String(++eid).padStart(5, '0')}`, ts: new Date(ts).toISOString(), type, country: country.iso2, crew_id: c.id,
        infra_id: crewInfra.length && rnd() < 0.6 ? pick(crewInfra).id : null, summary: SUMMARY[type](c.name, country.name), confidence: confidence() });
    }
  }
  const lifecycle = (type, d, country) => events.push({ id: `EVT-${String(++eid).padStart(5, '0')}`, ts: new Date(START + d * 864e5 + 20 * 36e5).toISOString(), type, country, crew_id: c.id, infra_id: null, summary: SUMMARY[type](c.name, BY_ISO[country].name), confidence: 'Confirmed' });
  if (c.splitDay) lifecycle('split', c.splitDay, c.home[0]);
  if (c.takedownDay) lifecycle('takedown', c.takedownDay, c.home[0]);
  if (c.id === 'CRW-07') lifecycle('rebrand', c.start, c.home[0]);
}
events.sort((a, b) => a.ts.localeCompare(b.ts));

// Crew rows with first/last seen and countries derived from events.
const crewRows = CREWS.map((c) => {
  const ev = events.filter((e) => e.crew_id === c.id);
  const counts = {};
  ev.forEach((e) => (counts[e.country] = (counts[e.country] || 0) + 1));
  const countries = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  let status = 'active';
  if (c.takedownDay) status = 'disrupted';
  else if (c.end < 80) status = 'quiet';
  else if (c.splitDay) status = 'split';
  if (c.id === 'CRW-07') status = 'rebranded';
  return { id: c.id, name: c.name, is_cluster: !!c.cluster, branch: c.branch, tier: c.tier, status, aliases: c.aliases, etymology: c.ety, summary: c.summary,
    countries, confidence: c.cluster ? 'Unverified' : 'Corroborated', first_seen: ev[0]?.ts.slice(0, 10) ?? day(c.start), last_seen: ev.at(-1)?.ts.slice(0, 10) ?? day(c.end) };
});

// Victim signals: weekly aggregates per country, from extortion and violence events.
const CAT = { extortion_campaign: 'Sextortion of minors', doxxing_threat: 'Doxxing', swatting_threat: 'Swatting', violence_ad: 'Violence-for-hire', sim_swap: 'Account takeover', crypto_theft: 'Financial theft' };
const vs = {};
for (const e of events) {
  const cat = CAT[e.type];
  if (!cat) continue;
  const t = Date.parse(e.ts);
  const week = new Date(t - (((new Date(t).getUTCDay() + 6) % 7) * 864e5)).toISOString().slice(0, 10);
  const platform = pick(PLATFORMS);
  const key = `${week}|${e.country}|${cat}|${platform}`;
  vs[key] = (vs[key] || 0) + 1 + Math.floor(rnd() * 3);
}

// Routing contacts.
const V = '2026-12-10';
const ROUTING = [
  ['US', 'child', 'NCMEC CyberTipline', 'https://report.cybertip.org/'],
  ['US', 'cyber', 'CISA', 'https://www.cisa.gov/report'],
  ['US', 'cyber', 'FBI IC3', 'https://www.ic3.gov/'],
  ['US', 'violence', 'FBI tips', 'https://tips.fbi.gov/'],
  ['US', 'violence', 'Local police (911 if imminent)', null],
  ['UK', 'child', 'Internet Watch Foundation (imagery)', 'https://report.iwf.org.uk/'],
  ['UK', 'child', 'NCA CEOP', 'https://www.ceop.police.uk/Safety-Centre/'],
  ['UK', 'cyber', 'NCSC', 'https://www.ncsc.gov.uk/section/about-this-website/report-scam-website'],
  ['UK', 'cyber', 'Action Fraud (becoming Report Fraud)', 'https://www.actionfraud.police.uk/'],
  ['UK', 'violence', 'Local police (999 if imminent)', null],
  ['EU', 'child', 'National hotline in the INHOPE network', 'https://www.inhope.org/EN/articles/report-here'],
  ['EU', 'cyber', 'National CSIRT (EU CSIRTs Network)', 'https://csirtsnetwork.eu/'],
  ['EU', 'violence', 'National police (112 if imminent)', null],
  ['CA', 'child', 'Cybertip.ca', 'https://www.cybertip.ca/'],
  ['CA', 'cyber', 'Canadian Centre for Cyber Security', 'https://www.cyber.gc.ca/en/incident-management'],
  ['CA', 'cyber', 'RCMP NC3', 'https://www.rcmp-grc.gc.ca/en/the-national-cybercrime-coordination-centre-nc3'],
  ['CA', 'violence', 'Local police (911 if imminent)', null],
  ['AU', 'child', 'ACCCE', 'https://www.accce.gov.au/report'],
  ['AU', 'child', 'eSafety Commissioner', 'https://www.esafety.gov.au/report'],
  ['AU', 'cyber', 'ASD ACSC ReportCyber', 'https://www.cyber.gov.au/report-and-recover/report'],
  ['AU', 'violence', 'Local police (000 if imminent)', null],
  ['NZ', 'child', 'Netsafe', 'https://netsafe.org.nz/'],
  ['NZ', 'child', 'DIA Digital Child Exploitation Team', 'https://www.dia.govt.nz/Censorship-Reporting-Child-Sexual-Abuse-Material'],
  ['NZ', 'cyber', 'NCSC NZ', 'https://www.ncsc.govt.nz/'],
  ['NZ', 'violence', 'NZ Police (111 if imminent)', null],
  ['IN', 'child', 'National Cyber Crime Reporting Portal', 'https://cybercrime.gov.in/'],
  ['IN', 'cyber', 'CERT-In', 'https://www.cert-in.org.in/'],
  ['IN', 'violence', 'cybercrime.gov.in / 112', 'https://cybercrime.gov.in/'],
  ['OTHER', 'child', 'INHOPE hotline finder', 'https://www.inhope.org/EN/articles/report-here'],
  ['OTHER', 'child', 'NCMEC Take It Down (image removal, worldwide)', 'https://takeitdown.ncmec.org/'],
  ['OTHER', 'cyber', 'National CERT via the FIRST directory', 'https://www.first.org/members/teams/'],
  ['OTHER', 'violence', 'Local emergency number', null],
  ['ANY', 'platform', 'The platform\'s trust & safety / report tool', null],
  ['ANY', 'personal', 'The affected platform, plus Have I Been Pwned for checking exposure', 'https://haveibeenpwned.com/'],
  ['ANY', 'org_creds', 'The organisation\'s security contact (/.well-known/security.txt)', null],
];

const GLOSSARY = [
  ['The Com', 'A loose, decentralised online network of mostly young cybercriminals, split into many small crews that recruit, compete, split and rebrand.'],
  ['Crew', 'A named subgroup inside the Com. Crews can split, merge, go quiet or rebrand.'],
  ['Cluster (COM-C###)', 'Activity grouped together but not understood well enough to name yet; promoted to a named crew once its identity is stable.'],
  ['DSB tier', 'US Defense Science Board capability scale, I to VI. I–II use others\' tools; III–IV find their own weaknesses; V–VI are nation-state level.'],
  ['SIM swap', 'Tricking a mobile carrier into moving someone\'s phone number to an attacker\'s SIM, to intercept login codes.'],
  ['Phishing kit', 'A ready-made set of fake login pages sold or shared so others can steal passwords.'],
  ['Sextortion', 'Threatening to share intimate images unless the victim pays or sends more. When the victim is a minor, report to a child-protection hotline.'],
  ['Swatting', 'Making a fake emergency report so armed police are sent to someone\'s address.'],
  ['Doxxing', 'Publishing someone\'s private personal details to harass or threaten them.'],
  ['Violence-for-hire', 'Paying someone to commit real-world violence or vandalism against a target.'],
  ['Pivot', 'Following a shared identifier (channel, wallet, handle, domain) from one record to related ones.'],
  ['Confidence', 'How sure we are: Confirmed (multiple strong sources), Corroborated (two or more sources), Unverified (single source), Disputed (conflicting sources).'],
  ['Etymology', 'Where a crew\'s name comes from and what each vendor\'s alias for it means.'],
  ['Takedown', 'Law enforcement or platforms removing a crew\'s channels or arresting members.'],
  ['Rebrand', 'A crew reappearing under a new name, usually with overlapping people or infrastructure.'],
  ['Heat', 'How much activity a country has in the selected time window, relative to the busiest country.'],
];

// Write SQL.
mkdirSync(new URL('../seed/', import.meta.url), { recursive: true });
const out = (name, sql) => writeFileSync(new URL(`../seed/${name}`, import.meta.url), sql);
out('00_reset.sql', 'truncate public.events, public.personas, public.infrastructure, public.victim_signals, public.routing_contacts, public.glossary, public.crews restart identity cascade;\n');
out('01_crews.sql', 'insert into public.crews (id,name,is_cluster,branch,tier,status,aliases,etymology,summary,countries,confidence,first_seen,last_seen) values\n' +
  crewRows.map((c) => `(${q(c.id)},${q(c.name)},${c.is_cluster},${q(c.branch)},${q(c.tier)},${q(c.status)},${q(JSON.stringify(c.aliases))}::jsonb,${q(c.etymology)},${q(c.summary)},${arr(c.countries)},${q(c.confidence)},${q(c.first_seen)},${q(c.last_seen)})`).join(',\n') + ';\n' +
  'insert into public.personas (id,handle,platforms,crew_ids,confidence,first_seen,last_seen) values\n' +
  personas.map((p) => `(${q(p.id)},${q(p.handle)},${arr(p.platforms)},${arr(p.crew_ids)},${q(p.confidence)},${q(p.first_seen)},${q(p.last_seen)})`).join(',\n') + ';\n' +
  'insert into public.infrastructure (id,type,identifier,invite_link,crew_ids,confidence,first_seen,last_seen) values\n' +
  infra.map((i) => `(${q(i.id)},${q(i.type)},${q(i.identifier)},${q(i.invite_link)},${arr(i.crew_ids)},${q(i.confidence)},${q(i.first_seen)},${q(i.last_seen)})`).join(',\n') + ';\n' +
  'insert into public.routing_contacts (region,finding,body,url,last_verified) values\n' +
  ROUTING.map(([r, f, b, u]) => `(${q(r)},${q(f)},${q(b)},${q(u)},${q(V)})`).join(',\n') + ';\n' +
  'insert into public.glossary (term,definition) values\n' + GLOSSARY.map(([t, d]) => `(${q(t)},${q(d)})`).join(',\n') + ';\n' +
  'insert into public.victim_signals (week,country,category,platform,count) values\n' +
  Object.entries(vs).map(([k, n]) => { const [w, c, cat, p] = k.split('|'); return `(${q(w)},${q(c)},${q(cat)},${q(p)},${n})`; }).join(',\n') + ';\n');
const CHUNK = 800;
for (let i = 0; i < events.length; i += CHUNK) {
  const part = events.slice(i, i + CHUNK);
  out(`02_events_${String(i / CHUNK + 1).padStart(2, '0')}.sql`, 'insert into public.events (id,ts,type,country,crew_id,infra_id,summary,confidence) values\n' +
    part.map((e) => `(${q(e.id)},${q(e.ts)},${q(e.type)},${q(e.country)},${q(e.crew_id)},${q(e.infra_id)},${q(e.summary)},${q(e.confidence)})`).join(',\n') + ';\n');
}
const countriesHit = new Set(events.map((e) => e.country)).size;
console.log(`crews ${crewRows.length}, personas ${personas.length}, infra ${infra.length}, events ${events.length}, countries ${countriesHit}, victim rows ${Object.keys(vs).length}`);

// Compact seed for loading through the Supabase MCP (summaries rebuilt in SQL from templates).
{
  const TPL = Object.fromEntries(Object.entries(SUMMARY).map(([k, f]) => [k, f('{c}', '{k}')]));
  const t0 = Math.floor(START / 6e4);
  const conf = ['Confirmed', 'Corroborated', 'Unverified', 'Disputed'];
  const rows = events.map((e) => [Number(e.id.slice(4)), Math.floor(Date.parse(e.ts) / 6e4) - t0, e.type, e.country, e.crew_id, e.infra_id ? e.infra_id.slice(4) : 0, conf.indexOf(e.confidence)]);
  const half = Math.ceil(rows.length / 2);
  const sqlFor = (part) => `insert into public.events (id,ts,type,country,crew_id,infra_id,summary,confidence)
select 'EVT-'||lpad((r->>0),5,'0'), to_timestamp((${t0} + (r->>1)::int) * 60), r->>2, r->>3, r->>4,
  case when r->>5 = '0' then null else 'INF-'||(r->>5) end,
  replace(replace(t.tpl->>(r->>2), '{c}', c.name), '{k}', k.name),
  (array['Confirmed','Corroborated','Unverified','Disputed'])[(r->>6)::int + 1]
from jsonb_array_elements('${JSON.stringify(part)}'::jsonb) r
cross join (select '${JSON.stringify(TPL).replace(/'/g, "''")}'::jsonb as tpl) t
join public.crews c on c.id = r->>4
join public.countries k on k.iso2 = r->>3;`;
  out('compact_events_1.sql', sqlFor(rows.slice(0, half)));
  out('compact_events_2.sql', sqlFor(rows.slice(half)));
  const vsRows = Object.entries(vs).map(([k, n]) => [...k.split('|'), n]);
  out('compact_victims.sql', `insert into public.victim_signals (week,country,category,platform,count)
select (r->>0)::date, r->>1, r->>2, r->>3, (r->>4)::int from jsonb_array_elements('${JSON.stringify(vsRows)}'::jsonb) r;`);
  const full = readFileSync(new URL('../seed/01_crews.sql', import.meta.url), 'utf8');
  out('compact_core.sql', full.slice(0, full.indexOf('insert into public.victim_signals')));
  out('compact_countries.sql', 'insert into public.countries (iso2,num,name,lon,lat) values\n' + COUNTRIES.map((c) => `(${q(c.iso2)},${q(c.num)},${q(c.name)},${c.lon},${c.lat})`).join(',\n') + ';\n');
}

// Packed events: one string, rows "minute.typeIdx.countryIdx.crewIdx.infraIdx.confIdx" joined by ";" (ids = order).
{
  const TYPEL = Object.keys(SUMMARY);
  const CREWL = CREWS.map((c) => c.id);
  const INFL = infra.map((i) => i.id);
  const ISO = COUNTRIES.map((c) => c.iso2);
  const conf = ['Confirmed', 'Corroborated', 'Unverified', 'Disputed'];
  const t0 = Math.floor(START / 6e4);
  const packed = events.map((e) => [Math.floor(Date.parse(e.ts) / 6e4) - t0, TYPEL.indexOf(e.type), ISO.indexOf(e.country), CREWL.indexOf(e.crew_id), e.infra_id ? INFL.indexOf(e.infra_id) + 1 : 0, conf.indexOf(e.confidence)].join('.')).join(';');
  const TPL = Object.fromEntries(Object.entries(SUMMARY).map(([k, f]) => [k, f('{c}', '{k}')]));
  const lit = (a) => `array[${a.map(q).join(',')}]`;
  out('packed_events.sql', `with p as (select ord, string_to_array(x, '.')::int[] v from unnest(string_to_array('${packed}', ';')) with ordinality as u(x, ord)),
L as (select ${lit(TYPEL)} ty, ${lit(ISO)} iso, ${lit(CREWL)} cr, ${lit(INFL)} inf, '${JSON.stringify(TPL).replace(/'/g, "''")}'::jsonb tpl)
insert into public.events (id,ts,type,country,crew_id,infra_id,summary,confidence)
select 'EVT-'||lpad(ord::text,5,'0'), to_timestamp((${t0} + v[1]) * 60.0), L.ty[v[2]+1], L.iso[v[3]+1], L.cr[v[4]+1],
  case when v[5] = 0 then null else L.inf[v[5]] end,
  replace(replace(L.tpl->>(L.ty[v[2]+1]), '{c}', c.name), '{k}', k.name),
  (array['Confirmed','Corroborated','Unverified','Disputed'])[v[6]+1]
from p cross join L join public.crews c on c.id = L.cr[v[4]+1] join public.countries k on k.iso2 = L.iso[v[3]+1];`);
}
