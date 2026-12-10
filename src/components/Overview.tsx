import { useMemo } from 'react';
import type { CrewWithStats, MapResponse, TimeWindow } from '../types';
import { BRANCHES, BRANCH_COLOR, BRANCH_DESC, BRANCH_LABEL, TREND_ARROW, WINDOW_LABEL, fmtNum, pctChange } from '../util';
import { TierBadge, TrendTag } from './Badges';
import { Term } from '../glossary';

interface Props {
  map: MapResponse | null;
  crews: CrewWithStats[] | null;
  win: TimeWindow;
  onOpenCrew: (id: string) => void;
  onOpenCountry: (iso2: string) => void;
}

export default function Overview({ map, crews, win, onOpenCrew, onOpenCountry }: Props) {
  const rising = useMemo(
    () =>
      (crews ?? [])
        .filter((c) => c.trend === 'rising')
        .sort((a, b) => b.events_window - b.events_prev_window - (a.events_window - a.events_prev_window))
        .slice(0, 5),
    [crews],
  );
  const byBranch = useMemo(() => {
    const m = { hacking_fraud: 0, extortion: 0, violence_for_hire: 0 };
    for (const c of crews ?? []) m[c.branch] += c.events_window;
    return m;
  }, [crews]);
  const branchMax = Math.max(1, ...Object.values(byBranch));
  const topCountries = useMemo(() => [...(map?.countries ?? [])].sort((a, b) => b.events - a.events).slice(0, 6), [map]);

  return (
    <div className="pane">
      <div className="pane-kicker">NETWORK OVERVIEW · {WINDOW_LABEL[win].toUpperCase()}</div>
      {!map && <div className="note">Loading overview…</div>}
      {map && (
        <>
          <div className="stats">
            <Stat value={fmtNum(map.totals.events)} label="events" hint="Things seen: recruitment posts, scams, threats, new channels." />
            <Stat value={fmtNum(map.totals.countries)} label="countries" hint="Countries where at least one event was seen." />
            <Stat value={fmtNum(map.totals.crews_active)} label="active crews" hint="Distinct crews or clusters with at least one event." />
          </div>
          <p className="summary">{map.summary}</p>
        </>
      )}

      <h3 className="h3">
        Rising crews <span className="sub">more activity than the period before</span>
      </h3>
      {crews && !rising.length && <div className="note">No crews are rising in this window.</div>}
      <ul className="mini-list">
        {rising.map((c) => (
          <li key={c.id}>
            <button className="mini-row" onClick={() => onOpenCrew(c.id)}>
              <span className="dot" style={{ background: BRANCH_COLOR[c.branch] }} />
              <span className="grow">{c.name}</span>
              <TierBadge tier={c.tier} />
              <span className="mono">{c.events_window}</span>
              <span className="mono trend trend-rising" title="Change vs previous period of the same length">
                {TREND_ARROW.rising} {pctChange(c.events_window, c.events_prev_window)}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <h3 className="h3">
        By <Term k="branch" fallback="The Com has three broad branches by what crews do.">branch</Term>
        <span className="sub"> share of events</span>
      </h3>
      <div className="bars">
        {BRANCHES.map((b) => (
          <div key={b} className="bar-row" title={BRANCH_DESC[b]}>
            <span className="bar-label">{BRANCH_LABEL[b]}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${(byBranch[b] / branchMax) * 100}%`, background: BRANCH_COLOR[b] }} />
            </span>
            <span className="mono bar-num">{fmtNum(byBranch[b])}</span>
          </div>
        ))}
      </div>

      <h3 className="h3">
        Busiest countries <span className="sub">click to drill in</span>
      </h3>
      <ul className="mini-list">
        {topCountries.map((c) => (
          <li key={c.iso2}>
            <button className="mini-row" onClick={() => onOpenCountry(c.iso2)}>
              <span className="mono dim">{c.iso2}</span>
              <span className="grow">{c.name}</span>
              <span className="mono">{fmtNum(c.events)}</span>
              <TrendTag trend={c.trend} showWord={false} />
            </button>
          </li>
        ))}
      </ul>

      <p className="foot-note">
        The Com is a loose network of small online crews that recruit young people into fraud, extortion and violence. This map shows a{' '}
        <b>fictional</b> dataset to demonstrate how defenders can track it. Click any crew or country for detail.
      </p>
    </div>
  );
}

function Stat({ value, label, hint }: { value: string; label: string; hint: string }) {
  return (
    <div className="stat" title={hint}>
      <div className="stat-v mono">{value}</div>
      <div className="stat-l">{label}</div>
      <div className="stat-h">{hint}</div>
    </div>
  );
}
