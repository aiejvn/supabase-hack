import { useEffect, useState } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
  terms: { term: string; definition: string }[] | null;
  error: string | null;
  loading: boolean;
}

export default function GlossaryDrawer({ open, onClose, terms, error, loading }: Props) {
  const [filter, setFilter] = useState('');
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const f = filter.trim().toLowerCase();
  const list = (terms ?? [])
    .filter((t) => !f || t.term.toLowerCase().includes(f) || t.definition.toLowerCase().includes(f))
    .sort((a, b) => a.term.localeCompare(b.term));

  return (
    <>
      <div className={`scrim ${open ? 'show' : ''}`} onClick={onClose} aria-hidden />
      <aside className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open} aria-label="Glossary">
        <div className="drawer-head">
          <h2>Glossary</h2>
          <button className="btn icon-btn" onClick={onClose} aria-label="Close glossary">
            ✕
          </button>
        </div>
        <input type="search" className="drawer-search" placeholder="Filter terms…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        {loading && !terms && <div className="note">Loading…</div>}
        {error && !terms && <div className="note err">Could not load glossary: {error}</div>}
        <dl className="gloss">
          {list.map((t) => (
            <div key={t.term} className="gloss-item">
              <dt>{t.term}</dt>
              <dd>{t.definition}</dd>
            </div>
          ))}
        </dl>
        {terms && !list.length && <div className="note">No matching terms.</div>}
      </aside>
    </>
  );
}
