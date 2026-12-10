import type { Confidence, Tier, Trend } from '../types';
import { CONFIDENCE_TEXT, TIER_SCALE, TIER_TEXT, TREND_ARROW, TREND_TEXT } from '../util';

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <span className={`tier tier-${tier}`} title={`${TIER_TEXT[tier]}\n\n${TIER_SCALE}`}>
      T{tier}
    </span>
  );
}

export function TrendTag({ trend, showWord = true }: { trend: Trend; showWord?: boolean }) {
  return (
    <span className={`trend trend-${trend}`} title={`${trend}: ${TREND_TEXT[trend]}`}>
      {TREND_ARROW[trend]}
      {showWord && <> {trend}</>}
    </span>
  );
}

export function ConfChip({ c }: { c: Confidence }) {
  return (
    <span className={`conf conf-${c}`} title={`${c}: ${CONFIDENCE_TEXT[c]}`}>
      {c}
    </span>
  );
}
