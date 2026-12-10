import { useMemo } from 'react';
import type { Branch, CrewWithStats, TimeWindow } from '../types';
import { BRANCHES, BRANCH_COLOR, BRANCH_DESC, BRANCH_LABEL, VICTIM_RED, WINDOW_LABEL, pctChange } from '../util';
import Sparkline from './Sparkline';
import { ConfChip, TierBadge, TrendTag } from './Badges';

export interface Layers {
  heat: boolean;
  events: boolean;
  links: boolean;
  victims: boolean;
}

const LAYER_INFO: { key: keyof Layers; label: string; desc: string; red?: boolean }[] = [
  { key: 'heat', label: 'Activity heat', desc: 'Shades countries by how many events were seen there.' },
  { key: 'events', label: 'Live events', desc: 'One dot per event, coloured by branch. Newest pulse.' },
  { key: 'links', label: 'Links', desc: 'Arcs join countries where the same crew is active.' },
  { key: 'victims', label: 'Victim signals', desc: 'Reports of harm to people, many of them minors.', red: true },
];

interface Props {
  layers: Layers;
  onLayers: (l: Layers) => void;
  branch: Branch | null;
  onBranch: (b: Branch | null) => void;
  crews: CrewWithStats[] | null;
  crewsError: string | null;
  crewsLoading: boolean;
  win: TimeWindow;
  selectedCrew: string | null;
  onOpenCrew: (id: string) => void;
}

export default function LeftRail({ layers, onLayers, branch, onBranch, crews, crewsError, crewsLoading, win, selectedCrew, onOpenCrew }: Props) {
  const list = useMemo(
    () =>
      (crews ?? [])
        .filter((c) => !branch || c.branch === branch)
        .sort((a, b) => b.events_window - a.events_window || a.name.localeCompare(b.name)),
    [crews, branch],
  );

  return (
    <aside className="rail">
      <section className="rail-sec">
        <h2 className="sec-title">Layers</h2>
        {LAYER_INFO.map((l) => (
          <label key={l.key} className={`layer ${l.red ? 'layer-red' : ''}`}>
            <input type="checkbox" checked={layers[l.key]} onChange={(e) => onLayers({ ...layers, [l.key]: e.target.checked })} />
            <span>
              <span className="layer-name">
                {l.red && <span className="dot" style={{ background: VICTIM_RED }} />}
                {l.label}
              </span>
              <span className="layer-desc">{l.desc}</span>
            </span>
          </label>
        ))}
      </section>

      <section className="rail-sec">
        <h2 className="sec-title">Branch</h2>
        <div className="chips">
          <button className={`chip ${branch === null ? 'on' : ''}`} onClick={() => onBranch(null)} aria-pressed={branch === null}>
            All
          </button>
          {BRANCHES.map((b) => (
            <button
              key={b}
              className={`chip ${branch === b ? 'on' : ''}`}
              style={{ ['--c' as string]: BRANCH_COLOR[b] }}
              onClick={() => onBranch(branch === b ? null : b)}
              title={BRANCH_DESC[b]}
              aria-pressed={branch === b}
            >
              <span className="dot" style={{ background: BRANCH_COLOR[b] }} />
              {BRANCH_LABEL[b]}
            </button>
          ))}
        </div>
      </section>

      <section className="rail-sec watch">
        <h2 className="sec-title">
          Watchlist <span className="sec-sub">crews by events, {WINDOW_LABEL[win]}</span>
        </h2>
        {crewsError && !crews && <div className="note err">Could not load crews: {crewsError}</div>}
        {crewsLoading && !crews && <div className="note">Loading crews…</div>}
        {crews && !list.length && <div className="note">No crews in this branch.</div>}
        <ul className="watchlist">
          {list.map((c) => (
            <li key={c.id}>
              <button
                className={`watch-row ${selectedCrew === c.id ? 'sel' : ''} ${c.events_window === 0 ? 'idle' : ''}`}
                onClick={() => onOpenCrew(c.id)}
                title={`${c.name}: ${c.summary}\n${c.events_window} events (${pctChange(c.events_window, c.events_prev_window)} vs previous period). Status: ${c.status}.`}
              >
                <span className="wr-bar" style={{ background: BRANCH_COLOR[c.branch] }} />
                <span className="wr-name">
                  <span className="wr-title">{c.name}</span>
                  <span className="wr-meta">
                    <TierBadge tier={c.tier} />
                    {c.is_cluster && <span className="tag">unnamed cluster</span>}
                    {c.status !== 'active' && <span className="tag">{c.status}</span>}
                  </span>
                </span>
                <Sparkline values={c.spark} color={BRANCH_COLOR[c.branch]} />
                <span className="wr-num">
                  <span className="mono">{c.events_window}</span>
                  <TrendTag trend={c.trend} showWord={false} />
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="foot-note">
          Sparkline: daily events, last 30 days. Arrow compares this window with the one before it. Confidence of crew attribution varies:
          see e.g. <ConfChip c="Corroborated" />.
        </p>
      </section>
    </aside>
  );
}
