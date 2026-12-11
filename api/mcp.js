// Read-only MCP server (Streamable HTTP, stateless JSON responses). POST JSON-RPC to /api/mcp.
import * as data from './_lib/data.js';

const str = { type: 'string' };
const TOOLS = [
  { name: 'list_crews', description: 'All tracked Com crews: name or COM-C### cluster ID, branch, DSB tier, status, activity in a time window, trend.', inputSchema: { type: 'object', properties: { window: { type: 'string', enum: ['24h', '7d', '30d', '90d'] } } },
    run: async (a) => (await data.listCrews(a)).crews.map(({ spark, ...c }) => c) },
  { name: 'get_crew', description: 'Full crew profile: aliases, name etymology, tier, timeline, personas, infrastructure, related crews.', inputSchema: { type: 'object', properties: { id: str }, required: ['id'] }, run: (a) => data.getCrew(a.id) },
  { name: 'get_events', description: 'Events filtered by crew id, country (ISO2), type and time (ISO since/until). Newest first.', inputSchema: { type: 'object', properties: { crew: str, country: str, type: str, since: str, until: str, limit: { type: 'number' } } }, run: (a) => data.events(a) },
  { name: 'get_map', description: 'Per-country snapshot for a time window: event counts, heat 0-1, trend, top crews, victim-signal counts, plus links between countries and a plain-English summary.', inputSchema: { type: 'object', properties: { window: { type: 'string', enum: ['24h', '7d', '30d', '90d'] }, branch: str } },
    run: async (a) => { const m = await data.mapSnapshot(a); return { ...m, countries: m.countries.filter((c) => c.events), recent: m.recent.slice(0, 20) }; } },
  { name: 'pivot', description: 'Everything linked to a channel, invite link, domain, wallet or handle.', inputSchema: { type: 'object', properties: { value: str }, required: ['value'] }, run: (a) => data.pivot(a.value) },
  { name: 'get_routing', description: 'Who to report a finding to. finding: child | cyber | org_creds | personal | violence | platform. country: ISO2 of the victim. If anyone is in immediate danger, call local emergency services first.', inputSchema: { type: 'object', properties: { country: str, finding: { type: 'string', enum: ['child', 'cyber', 'org_creds', 'personal', 'violence', 'platform'] } }, required: ['country', 'finding'] }, run: (a) => data.routing(a.country, a.finding) },
  { name: 'explain_term', description: 'Plain-English definition of a term (e.g. "SIM swap", "DSB tier", "Cluster"). Omit term to list all.', inputSchema: { type: 'object', properties: { term: str } },
    run: async (a) => { const { terms } = await data.glossary(); if (!a.term) return terms; const t = a.term.toLowerCase(); return terms.filter((x) => x.term.toLowerCase().includes(t) || t.includes(x.term.toLowerCase())); } },
  { name: 'get_updates', description: 'Everything new since a cursor (ISO timestamp). Returns events, changed crews and next_cursor to pass next time. Poll this to stay current.', inputSchema: { type: 'object', properties: { since: str } }, run: (a) => data.updates(a.since) },
];

const ok = (id, result) => ({ jsonrpc: '2.0', id, result });
const err = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

async function dispatch(m) {
  const { id, method, params = {} } = m;
  if (method === 'initialize') return ok(id, { protocolVersion: params.protocolVersion || '2025-06-18', capabilities: { tools: {} },
    serverInfo: { name: 'comsight', version: '1.0.0' }, instructions: 'Read-only access to ComSight. Data is aggregated from public open-source reporting. Never contact the actors; for imminent danger, call emergency services.' });
  if (method?.startsWith('notifications/')) return null;
  if (method === 'ping') return ok(id, {});
  if (method === 'tools/list') return ok(id, { tools: TOOLS.map(({ run, ...t }) => t) });
  if (method === 'tools/call') {
    const tool = TOOLS.find((t) => t.name === params.name);
    if (!tool) return err(id, -32602, `Unknown tool ${params.name}`);
    try {
      const out = await tool.run(params.arguments || {});
      return ok(id, { content: [{ type: 'text', text: JSON.stringify(out ?? { error: 'not found' }) }] });
    } catch (e) {
      return ok(id, { isError: true, content: [{ type: 'text', text: String(e.message || e) }] });
    }
  }
  return err(id ?? null, -32601, `Method not found: ${method}`);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, mcp-session-id, mcp-protocol-version');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method === 'GET') return res.status(405).json({ error: 'Use POST with JSON-RPC. Tools: ' + TOOLS.map((t) => t.name).join(', ') });
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const msgs = Array.isArray(body) ? body : [body];
  const out = (await Promise.all(msgs.map(dispatch))).filter(Boolean);
  if (!out.length) return res.status(202).end();
  res.setHeader('Content-Type', 'application/json');
  res.status(200).send(JSON.stringify(Array.isArray(body) ? out : out[0]));
}
