import { useMemo } from 'react';
import type { Event } from '../types';
import { relTime, typeLabel } from '../util';

/** Continuously scrolling tape of the latest events, like a stock ticker. */
export default function Ticker({ events, asOf, onOpenCrew }: { events: Event[]; asOf: number; onOpenCrew: (id: string) => void }) {
  const items = useMemo(() => events.slice(0, 40), [events]);
  if (!items.length) {
    return (
      <div className="ticker" aria-label="Latest events">
        <span className="ticker-label">LATEST</span>
        <div className="ticker-viewport">
          <span className="ticker-empty">Waiting for events…</span>
        </div>
      </div>
    );
  }
  // Duration scales with length so speed stays constant.
  const duration = Math.max(40, items.length * 4.5);
  const row = (dup: boolean) =>
    items.map((e) => (
      <button
        key={(dup ? 'b' : 'a') + e.id}
        className="tick"
        onClick={() => onOpenCrew(e.crew_id)}
        tabIndex={dup ? -1 : 0}
        aria-hidden={dup || undefined}
        title={e.summary}
      >
        <span className="tick-crew">{e.crew_name}</span>
        <span className="tick-sep">·</span>
        <span>{typeLabel(e.type)}</span>
        <span className="tick-sep">·</span>
        <span className="mono">{e.country}</span>
        <span className="tick-sep">·</span>
        <span className="mono dim">{relTime(e.ts, asOf)}</span>
      </button>
    ));
  return (
    <div className="ticker" aria-label="Latest events ticker">
      <span className="ticker-label">LATEST</span>
      <div className="ticker-viewport">
        <div className="ticker-track" style={{ animationDuration: `${duration}s` }}>
          {row(false)}
          {row(true)}
        </div>
      </div>
    </div>
  );
}
