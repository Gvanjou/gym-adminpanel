import { Meter } from '@/components/figures';
import { Badge } from '@/components/layout';
import { Status } from '@/components/people';
import { fill, formatCount, type Dict, type Lang } from '@/i18n';
import type { rowState } from '@/lib/campaign';

/** A row's state: its dot, or "All used" as a badge. */
export function StateMark({ state, t }: { state: ReturnType<typeof rowState>; t: Dict['campaigns'] }) {
  if (state === 'all_used') return <Badge tone="warn">{t.states.all_used}</Badge>;
  return <Status tone={state === 'active' ? 'iris' : 'neutral'}>{t.states[state]}</Status>;
}

/** "12 of 100" over a meter, or the count alone when a code has no limit. */
export function Used({ uses, maxUses, lang, t }: { uses: number; maxUses: number | null; lang: Lang; t: Dict['campaigns'] }) {
  if (maxUses === null) return <p className="num text-sm">{formatCount(lang, uses)}</p>;
  return (
    <>
      <p className="num text-sm">{fill(t.usedOf, { n: formatCount(lang, uses), max: formatCount(lang, maxUses) })}</p>
      <div className="pt-1.5">
        <Meter value={maxUses ? uses / maxUses : 0} label={t.cols.used} />
      </div>
    </>
  );
}
