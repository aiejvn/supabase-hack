import type { Branch, Event } from '../types';
import { BRANCH_COLOR, fmtTime, relTime, typeLabel } from '../util';
import { ConfChip } from './Badges';

interface Props {
  events: Event[];
  latestId: string | null;
  asOf: number;
  crewBranch: Record<string, Branch>;
  onOpenCrew: (id: string) => void;
  onOpenCountry: (iso2: string) => void;
  onReport: (e: Event) => void;
  replay: { revealed: number; total: number };
}

export default function LiveFeed({ events, latestId, asOf, crewBranch, onOpenCrew, onOpenCountry, onReport, replay }: Props) {
  return (
    <section className="feed" aria-label="Live event feed">
      <div className="feed-head">
        <span className="sec-title">Live feed</span>
        <span className="sec-sub">
          newest first ·{' '}
          {replay.revealed < replay.total ? `replaying latest events (${replay.revealed}/${replay.total})` : 'caught up with the latest data'}
        </span>
      </div>
      <div className="feed-scroll">
        <table className="feed-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Crew</th>
              <th>Type</th>
              <th>Country</th>
              <th title="How sure we are that this event happened and is attributed correctly">Confidence</th>
              <th className="hide-narrow">Summary</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {!events.length && (
              <tr>
                <td colSpan={7} className="note">
                  No events yet.
                </td>
              </tr>
            )}
            {events.slice(0, 120).map((e) => {
              const br = crewBranch[e.crew_id];
              return (
                <tr key={e.id} className={e.id === latestId ? 'flash' : undefined}>
                  <td className="mono dim" title={fmtTime(e.ts)}>
                    {relTime(e.ts, asOf)}
                  </td>
                  <td>
                    <button className="link-btn" onClick={() => onOpenCrew(e.crew_id)}>
                      <span className="dot" style={{ background: br ? BRANCH_COLOR[br] : 'var(--line-strong)' }} />
                      {e.crew_name}
                    </button>
                  </td>
                  <td>{typeLabel(e.type)}</td>
                  <td>
                    <button className="link-btn mono" onClick={() => onOpenCountry(e.country)}>
                      {e.country}
                    </button>
                  </td>
                  <td>
                    <ConfChip c={e.confidence} />
                  </td>
                  <td className="hide-narrow feed-sum" title={e.summary}>
                    {e.summary}
                  </td>
                  <td>
                    <button className="btn btn-xs report-btn" onClick={() => onReport(e)}>
                      Report
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
