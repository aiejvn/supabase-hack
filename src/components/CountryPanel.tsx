import { api } from '../api';
import { useAsync } from '../hooks';
import type { Branch, Event, TimeWindow } from '../types';
import { BRANCH_COLOR, BRANCH_LABEL, TREND_TEXT, VICTIM_RED, WINDOW_LABEL, fmtNum } from '../util';
import { TrendTag } from './Badges';
import EventList from './EventList';

interface Props {
  iso2: string;
  win: TimeWindow;
  asOf: number;
  crewBranch: Record<string, Branch>;
  onOpenCrew: (id: string) => void;
  onReport: (e: Event) => void;
}

export default function CountryPanel({ iso2, win, asOf, crewBranch, onOpenCrew, onReport }: Props) {
  const q = useAsync((s) => api.country(iso2, win, s), [iso2, win]);
  if (q.error && !q.data)
    return (
      <div className="pane">
        <div className="note err">Could not load {iso2}: {q.error}</div>
        <button className="btn" onClick={q.reload}>Retry</button>
      </div>
    );
  if (!q.data) return <div className="pane"><div className="note">Loading {iso2}…</div></div>;
  const d = q.data;
  const crewMax = Math.max(1, ...d.crews.map((c) => c.count));
  const vMax = Math.max(1, ...d.victim_signals.map((v) => v.count));
  return (
    <div className="pane">
      <div className="pane-kicker">COUNTRY · {WINDOW_LABEL[win].toUpperCase()}</div>
      <h2 className="pane-title">
        {d.country.name} <span className="mono dim">{d.country.iso2}</span>
      </h2>
      <div className="row-gap">
        <TrendTag trend={d.trend} /> <span className="dim">{TREND_TEXT[d.trend]}</span>
      </div>
      <p className="summary">{d.summary}</p>

      <h3 className="h3">
        Crews active here <span className="sub">events in window</span>
      </h3>
      {!d.crews.length && <div className="note">No crews seen here in this window.</div>}
      <div className="bars">
        {d.crews.map((c) => (
          <button key={c.id} className="bar-row clickable" onClick={() => onOpenCrew(c.id)} title={`${BRANCH_LABEL[c.branch]} · open crew`}>
            <span className="bar-label">{c.name}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${(c.count / crewMax) * 100}%`, background: BRANCH_COLOR[c.branch] }} />
            </span>
            <span className="mono bar-num">{fmtNum(c.count)}</span>
          </button>
        ))}
      </div>

      <h3 className="h3 victim-text">
        Victim signals <span className="sub">reports of harm to people, by category</span>
      </h3>
      {!d.victim_signals.length && <div className="note">No victim signals recorded in this window.</div>}
      <div className="bars">
        {d.victim_signals.map((v) => (
          <div key={v.category} className="bar-row">
            <span className="bar-label">{v.category}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${(v.count / vMax) * 100}%`, background: VICTIM_RED }} />
            </span>
            <span className="mono bar-num">{fmtNum(v.count)}</span>
          </div>
        ))}
      </div>

      <h3 className="h3">
        Recent events <span className="sub">newest first</span>
      </h3>
      <EventList events={d.events} asOf={asOf} crewBranch={crewBranch} onOpenCrew={onOpenCrew} onReport={onReport} showCountry={false} />
    </div>
  );
}
