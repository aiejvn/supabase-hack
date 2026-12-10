import { useState } from 'react';
import { api } from '../api';
import { useAsync } from '../hooks';
import type { CrewWithStats, Event } from '../types';
import { BRANCH_COLOR, BRANCH_DESC, BRANCH_LABEL, STATUS_TEXT, TIER_SCALE, TIER_TEXT, fmtDate, pctChange, typeLabel } from '../util';
import { ConfChip, TierBadge, TrendTag } from './Badges';
import ActivityChart from './ActivityChart';
import EventList from './EventList';
import { Term } from '../glossary';

interface Props {
  id: string;
  asOf: number;
  stats: CrewWithStats | null;
  onOpenCrew: (id: string) => void;
  onOpenCountry: (iso2: string) => void;
  onReport: (e: Event) => void;
  focused: boolean;
  onFocus: (id: string | null) => void;
}

export default function CrewPanel({ id, asOf, stats, onOpenCrew, onOpenCountry, onReport, focused, onFocus }: Props) {
  const q = useAsync((s) => api.crew(id, s), [id]);
  const [showNaming, setShowNaming] = useState(false);

  if (q.error && !q.data)
    return (
      <div className="pane">
        <div className="note err">Could not load crew {id}: {q.error}</div>
        <button className="btn" onClick={q.reload}>Retry</button>
      </div>
    );
  if (!q.data) return <div className="pane"><div className="note">Loading {id}…</div></div>;

  const { crew, personas, infrastructure, events, daily, related_crews } = q.data;
  const color = BRANCH_COLOR[crew.branch];
  const crewBranch = { [crew.id]: crew.branch };

  return (
    <div className="pane">
      <div className="pane-kicker" style={{ color }}>
        CREW · {BRANCH_LABEL[crew.branch].toUpperCase()}
      </div>
      <h2 className="pane-title">
        {crew.name} <span className="mono dim">{crew.id}</span>
      </h2>
      <div className="badges">
        <span className="tag">{crew.is_cluster ? 'unnamed cluster' : 'named crew'}</span>
        <TierBadge tier={crew.tier} />
        <span className={`tag status-${crew.status}`} title={STATUS_TEXT[crew.status]}>
          {crew.status}
        </span>
        <ConfChip c={crew.confidence} />
        {stats && <TrendTag trend={stats.trend} />}
      </div>
      <p className="summary">{crew.summary}</p>

      <dl className="facts">
        <dt>Branch</dt>
        <dd>
          <span className="dot" style={{ background: color }} /> {BRANCH_LABEL[crew.branch]} <span className="dim">— {BRANCH_DESC[crew.branch]}</span>
        </dd>
        <dt>
          <Term k="tier" fallback={TIER_SCALE}>Tier</Term>
        </dt>
        <dd>
          {TIER_TEXT[crew.tier]} <span className="dim">{TIER_SCALE}</span>
        </dd>
        <dt>Status</dt>
        <dd>
          {crew.status} <span className="dim">— {STATUS_TEXT[crew.status]}</span>
        </dd>
        <dt>Seen</dt>
        <dd className="mono">
          {fmtDate(crew.first_seen)} → {fmtDate(crew.last_seen)}
        </dd>
        {stats && (
          <>
            <dt>This window</dt>
            <dd>
              <span className="mono">{stats.events_window}</span> events{' '}
              <span className="dim">
                ({pctChange(stats.events_window, stats.events_prev_window)} vs the {stats.events_prev_window} in the period before)
              </span>
            </dd>
          </>
        )}
        <dt>Countries</dt>
        <dd className="country-chips">
          {crew.countries.map((c) => (
            <button key={c} className="chip chip-xs mono" onClick={() => onOpenCountry(c)}>
              {c}
            </button>
          ))}
        </dd>
      </dl>

      <button className={`btn btn-sm ${focused ? 'on' : ''}`} onClick={() => onFocus(focused ? null : crew.id)}>
        {focused ? 'Show all crews on map' : 'Show only this crew on map'}
      </button>

      <h3 className="h3">
        Activity <span className="sub">events per day, last 90 days</span>
      </h3>
      <ActivityChart daily={daily} color={color} />

      <section className="ety">
        <h3 className="h3">Etymology <span className="sub">where the name comes from</span></h3>
        <p>{crew.etymology}</p>
        {crew.aliases.length > 0 && (
          <p>
            <span className="dim">Also known as:</span>{' '}
            {crew.aliases.map((a) => (
              <span key={a} className="tag alias">
                {a}
              </span>
            ))}
          </p>
        )}
        <button className="link-btn" onClick={() => setShowNaming((v) => !v)} aria-expanded={showNaming}>
          {showNaming ? '▾' : '▸'} How security vendors name threat groups
        </button>
        {showNaming && (
          <div className="naming">
            <div className="realworld-tag">REAL-WORLD EXPLAINER · not linked to the mock crews</div>
            <ul>
              <li>
                <b>CrowdStrike</b> uses animals for origin/motive: <i>Spider</i> = eCrime (criminal), <i>Panda</i> = China, <i>Bear</i> = Russia,{' '}
                <i>Kitten</i> = Iran, <i>Chollima</i> = North Korea.
              </li>
              <li>
                <b>Microsoft</b> uses weather: <i>Tempest</i> = financially motivated, <i>Typhoon</i> = China, <i>Blizzard</i> = Russia,{' '}
                <i>Storm-####</i> = a developing group not yet attributed.
              </li>
              <li>
                <b>Mandiant</b> uses numbers: <i>APT##</i> = state-backed, <i>FIN##</i> = financially motivated, <i>UNC####</i> = uncategorised
                cluster.
              </li>
              <li>
                Real example: <b>Scattered Spider</b> (CrowdStrike) = <b>Octo Tempest</b> (Microsoft) = <b>UNC3944</b> (Mandiant) — three vendor names
                for one Com-linked crew. Cross-referencing aliases is how analysts avoid double counting.
              </li>
              <li>
                On this map, <span className="mono">COM-C###</span> plays the same role as Storm-#### / UNC####: a cluster that is tracked but not yet named.
              </li>
            </ul>
          </div>
        )}
      </section>

      <h3 className="h3">
        <Term k="persona" fallback="An online identity (handle) linked to a crew.">Personas</Term> <span className="sub">{personas.length} handles</span>
      </h3>
      {!personas.length && <div className="note">None recorded.</div>}
      <ul className="kv-list">
        {personas.map((p) => (
          <li key={p.id}>
            <span className="mono">{p.handle}</span>
            <span className="dim">{p.platforms.join(', ')}</span>
            <ConfChip c={p.confidence} />
            <span className="mono dim small">
              {fmtDate(p.first_seen)}→{fmtDate(p.last_seen)}
            </span>
            {p.crew_ids.filter((c) => c !== crew.id).map((c) => (
              <button key={c} className="link-btn small" onClick={() => onOpenCrew(c)} title="This persona is also linked to another crew">
                also {c}
              </button>
            ))}
          </li>
        ))}
      </ul>

      <h3 className="h3">
        <Term k="infrastructure" fallback="Channels, servers, domains, bots and wallets a crew uses.">Infrastructure</Term>{' '}
        <span className="sub">{infrastructure.length} items · links are mock</span>
      </h3>
      {!infrastructure.length && <div className="note">None recorded.</div>}
      <ul className="kv-list">
        {infrastructure.map((i) => (
          <li key={i.id}>
            <span className="tag">{typeLabel(i.type)}</span>
            <span className="mono break">{i.identifier}</span>
            {i.invite_link && (
              <a className="mono break small" href={i.invite_link} target="_blank" rel="noopener noreferrer nofollow">
                {i.invite_link}
              </a>
            )}
            <ConfChip c={i.confidence} />
            {i.crew_ids.filter((c) => c !== crew.id).map((c) => (
              <button key={c} className="link-btn small" onClick={() => onOpenCrew(c)} title="Shared with another crew">
                shared with {c}
              </button>
            ))}
          </li>
        ))}
      </ul>

      <h3 className="h3">
        Related crews <span className="sub">pivot through shared people or infrastructure</span>
      </h3>
      {!related_crews.length && <div className="note">No related crews recorded.</div>}
      <ul className="mini-list">
        {related_crews.map((r) => (
          <li key={r.id}>
            <button className="mini-row" onClick={() => onOpenCrew(r.id)}>
              <span className="grow">{r.name}</span>
              <span className="dim small">{r.via}</span>
              <span className="mono dim">{r.id} →</span>
            </button>
          </li>
        ))}
      </ul>

      <h3 className="h3">
        Events timeline <span className="sub">newest first, {events.length} shown</span>
      </h3>
      <EventList events={events} asOf={asOf} crewBranch={crewBranch} onOpenCountry={onOpenCountry} onReport={onReport} showCrew={false} limit={200} />
    </div>
  );
}
