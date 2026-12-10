import type { Branch, Confidence, CrewStatus, Tier, TimeWindow, Trend } from './types';

export const BRANCHES: Branch[] = ['hacking_fraud', 'extortion', 'violence_for_hire'];

export const BRANCH_LABEL: Record<Branch, string> = {
  hacking_fraud: 'Hacking & fraud',
  extortion: 'Extortion',
  violence_for_hire: 'Violence for hire',
};

export const BRANCH_DESC: Record<Branch, string> = {
  hacking_fraud: 'SIM swaps, phishing kits, credential leaks, crypto theft.',
  extortion: 'Coercing victims, often minors, with threats or images.',
  violence_for_hire: 'Paid real-world harm: swatting, assault, arson ads.',
};

/** One colour, one meaning. Red is reserved for victim signals / harm to minors and is NOT in here. */
export const BRANCH_COLOR: Record<Branch, string> = {
  hacking_fraud: '#38d6e8',
  extortion: '#a98bff',
  violence_for_hire: '#f2b33d',
};

export const VICTIM_RED = '#ff4d5e';

export const TREND_ARROW: Record<Trend, string> = { rising: '▲', steady: '■', cooling: '▼' };
export const TREND_TEXT: Record<Trend, string> = {
  rising: 'more activity than the previous period',
  steady: 'about the same as the previous period',
  cooling: 'less activity than the previous period',
};

export const WINDOWS: TimeWindow[] = ['24h', '7d', '30d', '90d'];
export const WINDOW_LABEL: Record<TimeWindow, string> = {
  '24h': 'last 24 hours',
  '7d': 'last 7 days',
  '30d': 'last 30 days',
  '90d': 'last 90 days',
};

export const TIER_TEXT: Record<Tier, string> = {
  I: 'Tier I: uses tools and scripts made by others; low technical skill.',
  II: 'Tier II: buys or adapts existing kits and known exploits.',
  III: 'Tier III: finds its own weaknesses, e.g. its own help-desk social engineering. The top end for Com crews.',
};

export const TIER_SCALE =
  'DSB capability tiers run I–VI. I–II use other people\'s tools; III–IV discover their own weaknesses; V–VI are nation-state level. Com crews sit in I–III.';

export const STATUS_TEXT: Record<CrewStatus, string> = {
  active: 'Seen recently and operating normally.',
  quiet: 'Little or no recent activity; may be dormant.',
  split: 'Members broke away to form a separate group.',
  disrupted: 'Main channels taken down (e.g. by law enforcement).',
  rebranded: 'Reappeared under a new name with the same people or infrastructure.',
};

export const CONFIDENCE_TEXT: Record<Confidence, string> = {
  Confirmed: 'Verified by multiple independent sources or direct evidence.',
  Corroborated: 'Supported by more than one source, not fully verified.',
  Unverified: 'Single source; treat as a lead, not a fact.',
  Disputed: 'Sources disagree; may be wrong.',
};

export function typeLabel(t: string): string {
  const s = t.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fmtNum(n: number): string {
  return n.toLocaleString('en-GB');
}

/** Relative time vs `now` (the dataset's as_of). */
export function relTime(iso: string, now: number): string {
  const d = Math.max(0, now - Date.parse(iso));
  const m = Math.round(d / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function fmtTime(iso: string): string {
  const d = new Date(iso);
  return d.toISOString().slice(5, 16).replace('T', ' ') + 'Z';
}

export function fmtDate(iso: string): string {
  return iso.slice(0, 10);
}

/** Small deterministic hash -> [0,1). */
export function hash01(s: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

export function pctChange(now: number, prev: number): string {
  if (prev === 0) return now > 0 ? 'new' : '0%';
  const p = Math.round(((now - prev) / prev) * 100);
  return `${p > 0 ? '+' : ''}${p}%`;
}

export const FINDINGS: { code: import('./types').Finding; label: string; hint: string }[] = [
  { code: 'child', label: 'Sextortion or exploitation of a minor', hint: 'Someone under 18 is being threatened, groomed or exploited.' },
  { code: 'cyber', label: 'Leaked organisation credentials / keys, or a cyber incident', hint: 'Passwords, API keys, access for sale, or an active intrusion.' },
  { code: 'org_creds', label: 'Tell the affected organisation', hint: 'You want the company or school whose data leaked to know.' },
  { code: 'personal', label: 'Leaked personal accounts', hint: 'Personal logins, phone numbers or addresses of individuals.' },
  { code: 'violence', label: 'Threats, swatting or violence for hire', hint: 'Someone is offering or threatening real-world harm.' },
  { code: 'platform', label: 'Com channels or accounts on a platform', hint: 'A server, channel or account the platform should review.' },
];
