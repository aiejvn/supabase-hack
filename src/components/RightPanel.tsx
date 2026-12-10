import { useMemo } from 'react';
import type { Branch, CrewWithStats, Event, MapResponse, PanelState, TimeWindow } from '../types';
import Overview from './Overview';
import CountryPanel from './CountryPanel';
import CrewPanel from './CrewPanel';

interface Props {
  panel: PanelState;
  onPanel: (p: PanelState) => void;
  win: TimeWindow;
  map: MapResponse | null;
  crews: CrewWithStats[] | null;
  asOf: number;
  onOpenCrew: (id: string) => void;
  onOpenCountry: (iso2: string) => void;
  onReport: (e: Event) => void;
  crewFocus: string | null;
  onCrewFocus: (id: string | null) => void;
}

export default function RightPanel(p: Props) {
  const crewBranch = useMemo(() => {
    const m: Record<string, Branch> = {};
    for (const c of p.crews ?? []) m[c.id] = c.branch;
    return m;
  }, [p.crews]);

  return (
    <aside className="panel" aria-live="polite">
      {p.panel.kind !== 'overview' && (
        <button className="back-btn" onClick={() => p.onPanel({ kind: 'overview' })}>
          ← Network overview
        </button>
      )}
      {p.panel.kind === 'overview' && <Overview map={p.map} crews={p.crews} win={p.win} onOpenCrew={p.onOpenCrew} onOpenCountry={p.onOpenCountry} />}
      {p.panel.kind === 'country' && (
        <CountryPanel
          key={`${p.panel.iso2}-${p.win}`}
          iso2={p.panel.iso2}
          win={p.win}
          asOf={p.asOf}
          crewBranch={crewBranch}
          onOpenCrew={p.onOpenCrew}
          onReport={p.onReport}
        />
      )}
      {p.panel.kind === 'crew' && (
        <CrewPanel
          key={p.panel.id}
          id={p.panel.id}
          asOf={p.asOf}
          stats={p.crews?.find((c) => c.id === (p.panel as { id: string }).id) ?? null}
          onOpenCrew={p.onOpenCrew}
          onOpenCountry={p.onOpenCountry}
          onReport={p.onReport}
          focused={p.crewFocus === p.panel.id}
          onFocus={p.onCrewFocus}
        />
      )}
    </aside>
  );
}
