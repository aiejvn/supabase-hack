import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../api';
import type { SearchResponse, TimeWindow } from '../types';
import { BRANCH_COLOR, WINDOWS, WINDOW_LABEL, fmtTime, typeLabel } from '../util';

interface Props {
  win: TimeWindow;
  onWin: (w: TimeWindow) => void;
  onOpenCrew: (id: string) => void;
  onOpenCountry: (iso2: string) => void;
  onGlossary: () => void;
  onReport: () => void;
  asOf: string | null;
}

export default function TopBar({ win, onWin, onOpenCrew, onOpenCountry, onGlossary, onReport, asOf }: Props) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden>◉</span>
        <h1>COMSIGHT</h1>
      </div>
      <Search onOpenCrew={onOpenCrew} onOpenCountry={onOpenCountry} />
      <div className="win-group" role="group" aria-label="Time window">
        {WINDOWS.map((w) => (
          <button key={w} className={`win-btn ${w === win ? 'on' : ''}`} onClick={() => onWin(w)} title={`Show the ${WINDOW_LABEL[w]}`} aria-pressed={w === win}>
            {w}
          </button>
        ))}
      </div>
      {asOf && (
        <span className="asof" title="Time of the latest record in the dataset. Everything is measured back from here.">
          as of <span className="mono">{fmtTime(asOf)}</span>
        </span>
      )}
      <AgentConnect />
      <button className="btn report-top" onClick={onReport} title="Found something? Get the right place to report it.">
        Report
      </button>
      <button className="btn icon-btn" onClick={onGlossary} title="Glossary: what the terms mean" aria-label="Open glossary">
        ?
      </button>
    </header>
  );
}

function Search({ onOpenCrew, onOpenCountry }: { onOpenCrew: (id: string) => void; onOpenCountry: (iso2: string) => void }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<SearchResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setRes(null);
      setErr(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      api.search(term, ctrl.signal).then(
        (r) => {
          setRes(r);
          setErr(null);
          setLoading(false);
        },
        (e: Error) => {
          if (e.name === 'AbortError') return;
          setErr(e.message);
          setLoading(false);
        },
      );
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const pick = (fn: () => void) => {
    fn();
    setOpen(false);
    setQ('');
  };

  const empty =
    res && !res.crews.length && !res.personas.length && !res.infrastructure.length && !res.countries.length;

  return (
    <div className="search" ref={boxRef}>
      <input
        type="search"
        placeholder="Search crews, handles, channels, countries…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        aria-label="Search"
      />
      {open && q.trim().length >= 2 && (
        <div className="search-results" role="listbox">
          {loading && !res && <div className="sr-note">Searching…</div>}
          {err && <div className="sr-note err">Search failed: {err}</div>}
          {empty && <div className="sr-note">No matches.</div>}
          {res && res.crews.length > 0 && (
            <Group title="Crews">
              {res.crews.map((c) => (
                <button key={c.id} className="sr-item" onClick={() => pick(() => onOpenCrew(c.id))}>
                  <span className="dot" style={{ background: BRANCH_COLOR[c.branch] }} />
                  <span className="sr-main">{c.name}</span>
                  {c.is_cluster && <span className="tag">unnamed cluster</span>}
                  <span className="sr-sub mono">{c.id}</span>
                </button>
              ))}
            </Group>
          )}
          {res && res.countries.length > 0 && (
            <Group title="Countries">
              {res.countries.map((c) => (
                <button key={c.iso2} className="sr-item" onClick={() => pick(() => onOpenCountry(c.iso2))}>
                  <span className="sr-main">{c.name}</span>
                  <span className="sr-sub mono">{c.iso2}</span>
                </button>
              ))}
            </Group>
          )}
          {res && res.personas.length > 0 && (
            <Group title="Personas (opens owning crew)">
              {res.personas.map((p) => (
                <button key={p.id} className="sr-item" disabled={!p.crew_ids.length} onClick={() => pick(() => onOpenCrew(p.crew_ids[0]))}>
                  <span className="sr-main mono">{p.handle}</span>
                  <span className="sr-sub">{p.platforms.join(', ')} → {p.crew_ids.join(', ')}</span>
                </button>
              ))}
            </Group>
          )}
          {res && res.infrastructure.length > 0 && (
            <Group title="Infrastructure (opens owning crew)">
              {res.infrastructure.map((i) => (
                <button key={i.id} className="sr-item" disabled={!i.crew_ids.length} onClick={() => pick(() => onOpenCrew(i.crew_ids[0]))}>
                  <span className="sr-main mono">{i.identifier}</span>
                  <span className="sr-sub">{typeLabel(i.type)} → {i.crew_ids.join(', ')}</span>
                </button>
              ))}
            </Group>
          )}
        </div>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="sr-group">
      <div className="sr-title">{title}</div>
      {children}
    </div>
  );
}

function AgentConnect() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const url = `${window.location.origin}/mcp`;
  const snippets: { id: string; title: string; hint: string; text: string }[] = [
    { id: 'prompt', title: 'Paste into your agent', hint: 'Plain-English instructions any MCP-capable assistant can follow.',
      text: `Connect to the ComSight MCP server at ${url} (Streamable HTTP, no auth, read-only).\nTools: list_crews, get_crew, get_events, get_map, pivot, get_routing, explain_term, get_updates.\nStart with get_map {"window":"7d"} for an overview. To stay current, call get_updates with the next_cursor from your previous call.\nNever contact the people involved; if anyone is in immediate danger, tell me to call emergency services first.` },
    { id: 'claude', title: 'Claude Code', hint: 'Run in a terminal.', text: `claude mcp add --transport http comsight ${url}` },
    { id: 'json', title: 'MCP client config (JSON)', hint: 'For clients that take an mcpServers block (Claude Desktop, Cursor, etc.).',
      text: JSON.stringify({ mcpServers: { comsight: { type: 'http', url } } }, null, 2) },
    { id: 'curl', title: 'Ping it with curl', hint: 'Check for new events since a timestamp.',
      text: `curl -s -X POST ${url} -H "content-type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_updates","arguments":{"since":"2026-12-09T00:00:00Z"}}}'` },
  ];
  const copy = (id: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    });
  };
  return (
    <>
      <button className="btn agent-btn" onClick={() => setOpen(true)} title="Connect an AI agent to this data over MCP">
        Connect agent
      </button>
      {open && (
        <div className="agent-overlay" onClick={() => setOpen(false)}>
          <div className="agent-modal" role="dialog" aria-label="Connect an agent" onClick={(e) => e.stopPropagation()}>
            <div className="agent-head">
              <h2>Connect your agent</h2>
              <button className="btn icon-btn" onClick={() => setOpen(false)} aria-label="Close">×</button>
            </div>
            <p className="agent-lead">
              Agents can pull everything on this map, and poll for updates, from one read-only MCP endpoint. No account or key needed.
            </p>
            <div className="agent-url">
              <span className="mono">{url}</span>
              <button className="btn" onClick={() => copy('url', url)}>{copied === 'url' ? 'Copied' : 'Copy'}</button>
            </div>
            {snippets.map((s) => (
              <div key={s.id} className="agent-snippet">
                <div className="agent-snippet-head">
                  <div>
                    <div className="agent-snippet-title">{s.title}</div>
                    <div className="agent-snippet-hint">{s.hint}</div>
                  </div>
                  <button className="btn" onClick={() => copy(s.id, s.text)}>{copied === s.id ? 'Copied' : 'Copy'}</button>
                </div>
                <pre>{s.text}</pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
