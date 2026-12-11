import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { COUNTRIES } from '../../shared/countries.js';
import type { Event, Finding, RoutingResponse } from '../types';
import { FINDINGS, fmtDate, typeLabel } from '../util';

type Step = 'danger' | 'emergency' | 'finding' | 'country' | 'result';

const EMERGENCY = [
  { n: '911', where: 'United States, Canada' },
  { n: '999', where: 'United Kingdom' },
  { n: '112', where: 'European Union, India (works on most mobiles worldwide)' },
  { n: '000', where: 'Australia' },
  { n: '111', where: 'New Zealand' },
];

const SORTED_COUNTRIES = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));

export default function ReportModal({ event, onClose }: { event: Event | null; onClose: () => void }) {
  const [step, setStep] = useState<Step>('danger');
  const [finding, setFinding] = useState<Finding | null>(null);
  const [victim, setVictim] = useState(event?.country ?? '');
  const [platformCountry, setPlatformCountry] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const stepNo = { danger: 1, emergency: 1, finding: 2, country: 3, result: 4 }[step];

  return (
    <div className="modal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="report-title" tabIndex={-1} ref={dialogRef}>
        <div className="modal-head">
          <h2 id="report-title">Report this</h2>
          <span className="dim mono">step {stepNo}/4</span>
          <button className="btn icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {event && (
          <div className="modal-ctx">
            <span className="mono dim">{event.id}</span> · {event.crew_name} · {typeLabel(event.type)} · {event.country}
          </div>
        )}
        <div className="modal-body">
          {step === 'danger' && (
            <>
              <h3 className="q">Is anyone in immediate danger?</h3>
              <p className="dim">For example: a threat of violence happening now, someone at risk of self-harm, or a child in danger right now.</p>
              <div className="choice-row">
                <button className="btn btn-big danger-btn" onClick={() => setStep('emergency')}>
                  Yes
                </button>
                <button className="btn btn-big" onClick={() => setStep('finding')}>
                  No
                </button>
              </div>
            </>
          )}

          {step === 'emergency' && (
            <>
              <div className="emergency">
                <div className="em-title">Call emergency services now</div>
                <ul className="em-list">
                  {EMERGENCY.map((e) => (
                    <li key={e.n}>
                      <a href={`tel:${e.n}`} className="em-num mono">
                        {e.n}
                      </a>
                      <span>{e.where}</span>
                    </li>
                  ))}
                </ul>
                <p>Tell them where the person is, what is happening, and what you have seen. Stay on the line.</p>
              </div>
              <button className="link-btn" onClick={() => setStep('finding')}>
                When it is safe: continue to find where to report it online →
              </button>
            </>
          )}

          {step === 'finding' && (
            <>
              <h3 className="q">What did you find?</h3>
              <div className="options">
                {FINDINGS.map((f) => (
                  <button
                    key={f.code}
                    className={`option ${finding === f.code ? 'on' : ''} ${f.code === 'child' ? 'opt-child' : ''}`}
                    onClick={() => {
                      setFinding(f.code);
                      setStep('country');
                    }}
                  >
                    <span className="opt-label">{f.label}</span>
                    <span className="opt-hint">{f.hint}</span>
                  </button>
                ))}
              </div>
              <Nav onBack={() => setStep('danger')} />
            </>
          )}

          {step === 'country' && (
            <>
              <h3 className="q">Where is the victim?</h3>
              <label className="field">
                <span>Victim's country</span>
                <select value={victim} onChange={(e) => setVictim(e.target.value)}>
                  <option value="">Choose a country…</option>
                  {SORTED_COUNTRIES.map((c) => (
                    <option key={c.iso2} value={c.iso2}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>
                  Platform's home country <span className="dim">(optional: where the app or site is based, e.g. United States for Discord)</span>
                </span>
                <select value={platformCountry} onChange={(e) => setPlatformCountry(e.target.value)}>
                  <option value="">Skip / not sure</option>
                  {SORTED_COUNTRIES.map((c) => (
                    <option key={c.iso2} value={c.iso2}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <Nav onBack={() => setStep('finding')} onNext={() => setStep('result')} nextDisabled={!victim} nextLabel="Show where to report" />
            </>
          )}

          {step === 'result' && finding && (
            <Result event={event} finding={finding} victim={victim} platformCountry={platformCountry} onBack={() => setStep('country')} />
          )}
        </div>
      </div>
    </div>
  );
}

function Nav({ onBack, onNext, nextDisabled, nextLabel = 'Next' }: { onBack: () => void; onNext?: () => void; nextDisabled?: boolean; nextLabel?: string }) {
  return (
    <div className="nav-row">
      <button className="btn" onClick={onBack}>
        ← Back
      </button>
      {onNext && (
        <button className="btn btn-primary" onClick={onNext} disabled={nextDisabled}>
          {nextLabel} →
        </button>
      )}
    </div>
  );
}

function Result({ event, finding, victim, platformCountry, onBack }: { event: Event | null; finding: Finding; victim: string; platformCountry: string; onBack: () => void }) {
  const [routes, setRoutes] = useState<{ label: string; data: RoutingResponse | null; error: string | null }[]>([]);
  const [copied, setCopied] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    const targets = [{ label: 'Victim\'s country', iso: victim }];
    if (platformCountry && platformCountry !== victim) targets.push({ label: 'Platform\'s home country', iso: platformCountry });
    setRoutes(targets.map((t) => ({ label: t.label, data: null, error: null })));
    targets.forEach((t, i) =>
      api.routing(t.iso, finding, ctrl.signal).then(
        (data) => setRoutes((r) => r.map((x, j) => (j === i ? { ...x, data } : x))),
        (e: Error) => e.name !== 'AbortError' && setRoutes((r) => r.map((x, j) => (j === i ? { ...x, error: e.message } : x))),
      ),
    );
    return () => ctrl.abort();
  }, [victim, platformCountry, finding]);

  const findingLabel = FINDINGS.find((f) => f.code === finding)?.label ?? finding;
  const text = useMemo(() => {
    const lines = [`What I found: ${findingLabel}`];
    if (event) {
      lines.push(
        `Reference: ${event.id}`,
        `Group: ${event.crew_name} (${event.crew_id})`,
        `Activity type: ${typeLabel(event.type)}`,
        `Time observed: ${new Date(event.ts).toUTCString()}`,
        `Country: ${event.country}`,
        `Summary: ${event.summary}`,
        `Source confidence: ${event.confidence}`,
      );
    }
    lines.push(`Victim's country: ${victim}${platformCountry ? ` · Platform's country: ${platformCountry}` : ''}`);
    lines.push('Links / account names (add here):', '');
    lines.push('Note: this information comes from ComSight, which aggregates public open-source reporting.');
    return lines.join('\n');
  }, [event, findingLabel, victim, platformCountry]);
  const [draft, setDraft] = useState(text);
  useEffect(() => setDraft(text), [text]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
    } catch {
      textRef.current?.select();
      document.execCommand('copy');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
      <h3 className="q">Where to report: {findingLabel}</h3>
      <ul className="notes">
        <li>
          <b>We never send reports for you.</b> You contact these services yourself.
        </li>
        <li>
          <b>Never contact or confront the people involved.</b> It can put victims and you at risk and can destroy evidence.
        </li>
        {finding === 'child' && (
          <li className="victim-text">
            <b>Don't download, screenshot or forward images.</b> Report the link or account name only.
          </li>
        )}
      </ul>

      {routes.map((r) => (
        <div key={r.label} className="route">
          <div className="route-head">
            {r.label}
            {r.data && (
              <span className="dim">
                {' '}
                · {r.data.country_name} ({r.data.region})
              </span>
            )}
          </div>
          {!r.data && !r.error && <div className="note">Looking up contacts…</div>}
          {r.error && <div className="note err">Could not load contacts: {r.error}</div>}
          {r.data && !r.data.contacts.length && <div className="note">No specific contact on file. Use the platform's own report button and your local police.</div>}
          {r.data && (
            <ul className="contacts">
              {r.data.contacts.map((c, i) => (
                <li key={i}>
                  {c.url ? (
                    <a href={c.url} target="_blank" rel="noopener noreferrer">
                      {c.body} ↗
                    </a>
                  ) : (
                    <span>{c.body}</span>
                  )}
                  <span className="dim small mono">verified {fmtDate(c.last_verified)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}

      <label className="field">
        <span>Report text (prefilled — add the links or account names, then copy)</span>
        <textarea ref={textRef} value={draft} onChange={(e) => setDraft(e.target.value)} rows={9} className="mono" />
      </label>
      <div className="nav-row">
        <button className="btn" onClick={onBack}>
          ← Back
        </button>
        <button className="btn btn-primary" onClick={copy}>
          {copied ? 'Copied ✓' : 'Copy report text'}
        </button>
      </div>
    </>
  );
}
