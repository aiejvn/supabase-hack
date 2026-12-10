import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useAsync } from './hooks';
import { GlossaryContext } from './glossary';
import type { Branch, Event, PanelState, TimeWindow } from './types';
import TopBar from './components/TopBar';
import Ticker from './components/Ticker';
import LeftRail, { type Layers } from './components/LeftRail';
import WorldMap from './components/WorldMap';
import RightPanel from './components/RightPanel';
import LiveFeed from './components/LiveFeed';
import ReportModal from './components/ReportModal';
import GlossaryDrawer from './components/GlossaryDrawer';

const REPLAY_N = 30;
const REPLAY_MS = 1500;

export default function App() {
  const [win, setWin] = useState<TimeWindow>('7d');
  const [branch, setBranch] = useState<Branch | null>(null); // null = all branches
  const [crewFocus, setCrewFocus] = useState<string | null>(null);
  const [layers, setLayers] = useState<Layers>({ heat: true, events: true, links: true, victims: false });
  const [panel, setPanel] = useState<PanelState>({ kind: 'overview' });
  const [report, setReport] = useState<{ open: boolean; event: Event | null }>({ open: false, event: null });
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  const map = useAsync((s) => api.map(win, branch ?? undefined, crewFocus ?? undefined, s), [win, branch, crewFocus]);
  const crews = useAsync((s) => api.crews(win, s), [win]);
  const glossary = useAsync((s) => api.glossary(s), []);

  const glossaryMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const t of glossary.data?.terms ?? []) m[t.term.toLowerCase()] = t.definition;
    return m;
  }, [glossary.data]);

  const crewBranch = useMemo(() => {
    const m: Record<string, Branch> = {};
    for (const c of crews.data?.crews ?? []) m[c.id] = c.branch;
    return m;
  }, [crews.data]);

  const recent = map.data?.recent ?? [];
  const links = map.data?.links ?? [];

  // "Live" replay: hold back the newest events, then release them oldest-first every REPLAY_MS.
  const [revealed, setRevealed] = useState(0);
  const replayN = Math.min(REPLAY_N, recent.length);
  useEffect(() => {
    setRevealed(0);
  }, [map.data]);
  useEffect(() => {
    if (revealed >= replayN) return;
    const t = setTimeout(() => setRevealed((r) => r + 1), revealed === 0 ? 400 : REPLAY_MS);
    return () => clearTimeout(t);
  }, [revealed, replayN]);

  const visible = useMemo(() => recent.slice(replayN - revealed), [recent, replayN, revealed]);
  const latestId = revealed > 0 ? visible[0]?.id ?? null : null;
  const asOf = map.data ? Date.parse(map.data.as_of) : Date.now();

  const openCrew = useCallback((id: string) => setPanel({ kind: 'crew', id }), []);
  const openCountry = useCallback((iso2: string) => setPanel({ kind: 'country', iso2 }), []);
  const openReport = useCallback((event: Event | null) => setReport({ open: true, event }), []);

  return (
    <GlossaryContext.Provider value={glossaryMap}>
      <div className="app">
        <TopBar
          win={win}
          onWin={setWin}
          onOpenCrew={openCrew}
          onOpenCountry={openCountry}
          onGlossary={() => setGlossaryOpen(true)}
          onReport={() => openReport(null)}
          asOf={map.data?.as_of ?? null}
        />
        <Ticker events={recent} asOf={asOf} onOpenCrew={openCrew} />
        <div className="main">
          <LeftRail
            layers={layers}
            onLayers={setLayers}
            branch={branch}
            onBranch={setBranch}
            crews={crews.data?.crews ?? null}
            crewsError={crews.error}
            crewsLoading={crews.loading}
            win={win}
            selectedCrew={panel.kind === 'crew' ? panel.id : null}
            onOpenCrew={openCrew}
          />
          <WorldMap
            data={map.data}
            loading={map.loading}
            error={map.error}
            onRetry={map.reload}
            events={visible}
            links={links}
            latestId={latestId}
            layers={layers}
            crewBranch={crewBranch}
            selectedCountry={panel.kind === 'country' ? panel.iso2 : null}
            crewFocus={crewFocus}
            onClearFocus={() => setCrewFocus(null)}
            onOpenCountry={openCountry}
            onOpenCrew={openCrew}
            replay={{ revealed, total: replayN }}
          />
          <RightPanel
            panel={panel}
            onPanel={setPanel}
            win={win}
            map={map.data}
            crews={crews.data?.crews ?? null}
            asOf={asOf}
            onOpenCrew={openCrew}
            onOpenCountry={openCountry}
            onReport={openReport}
            crewFocus={crewFocus}
            onCrewFocus={setCrewFocus}
          />
        </div>
        <LiveFeed
          events={visible}
          latestId={latestId}
          asOf={asOf}
          crewBranch={crewBranch}
          onOpenCrew={openCrew}
          onOpenCountry={openCountry}
          onReport={openReport}
          replay={{ revealed, total: replayN }}
        />
        {report.open && <ReportModal event={report.event} onClose={() => setReport({ open: false, event: null })} />}
        <GlossaryDrawer
          open={glossaryOpen}
          onClose={() => setGlossaryOpen(false)}
          terms={glossary.data?.terms ?? null}
          error={glossary.error}
          loading={glossary.loading}
        />
      </div>
    </GlossaryContext.Provider>
  );
}
