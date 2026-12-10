import type { Branch, Event } from '../types';
import { BRANCH_COLOR, fmtTime, relTime, typeLabel } from '../util';
import { ConfChip } from './Badges';

interface Props {
  events: Event[];
  asOf: number;
  crewBranch?: Record<string, Branch>;
  onOpenCrew?: (id: string) => void;
  onOpenCountry?: (iso2: string) => void;
  onReport: (e: Event) => void;
  showCrew?: boolean;
  showCountry?: boolean;
  limit?: number;
}

/** Compact vertical event timeline used in the country and crew panels. */
export default function EventList({ events, asOf, crewBranch, onOpenCrew, onOpenCountry, onReport, showCrew = true, showCountry = true, limit = 50 }: Props) {
  if (!events.length) return <div className="note">No events in this period.</div>;
  return (
    <ol className="evlist">
      {events.slice(0, limit).map((e) => {
        const br = crewBranch?.[e.crew_id];
        return (
          <li key={e.id} className="ev">
            <span className="ev-bar" style={{ background: br ? BRANCH_COLOR[br] : 'var(--line-strong)' }} />
            <div className="ev-body">
              <div className="ev-head">
                <span className="mono dim" title={fmtTime(e.ts)}>{relTime(e.ts, asOf)}</span>
                <span className="ev-type">{typeLabel(e.type)}</span>
                {showCrew && (
                  <button className="link-btn" onClick={() => onOpenCrew?.(e.crew_id)}>
                    {e.crew_name}
                  </button>
                )}
                {showCountry && (
                  <button className="link-btn mono" onClick={() => onOpenCountry?.(e.country)}>
                    {e.country}
                  </button>
                )}
                <ConfChip c={e.confidence} />
              </div>
              <div className="ev-sum">{e.summary}</div>
            </div>
            <button className="btn btn-xs report-btn" onClick={() => onReport(e)} title="Get the right place to report this">
              Report this
            </button>
          </li>
        );
      })}
    </ol>
  );
}
