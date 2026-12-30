import { dict, fill } from '@/lib/dict';
import type { Lang } from '@/lib/i18n';
import { formatRange, toUsd } from '@/lib/pricing';

/** Somoni and, when the rate is set, dollars. The header switch decides which of the two leads. */
export function Price({ tjs, to, rate, lang, unit }: {
  tjs: number; to?: number; rate: number | null; lang: Lang; unit?: string;
}) {
  return (
    <span className="price">
      <span className="tjs">{formatRange(tjs, to, lang)} TJS</span>
      {rate ? <span className="usd">≈ {formatRange(toUsd(tjs, rate), to === undefined ? undefined : toUsd(to, rate), lang)} USD</span> : null}
      {unit && <span className="unit">{unit}</span>}
    </span>
  );
}

/** Explains the dollar figures. Without a rate there are none, so there is nothing to explain. */
export function RateNote({ rate, lang }: { rate: number | null; lang: Lang }) {
  return rate ? <p className="rate-note">{fill(dict(lang).usdNote, { rate })}</p> : null;
}
