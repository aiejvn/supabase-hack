import { createContext, useContext, type ReactNode } from 'react';

export const GlossaryContext = createContext<Record<string, string>>({});

export function useGlossary() {
  return useContext(GlossaryContext);
}

/** Inline term with a dotted underline; hover shows the glossary definition (or the fallback). */
export function Term({ k, fallback, children }: { k: string; fallback?: string; children?: ReactNode }) {
  const g = useGlossary();
  const def = g[k.toLowerCase()] ?? fallback;
  if (!def) return <>{children ?? k}</>;
  return (
    <span className="term" title={def} tabIndex={0} aria-label={`${typeof children === 'string' ? children : k}: ${def}`}>
      {children ?? k}
    </span>
  );
}
