import Link from 'next/link';

import { Notice } from '@/components/ui';
import { fill, formatDateTime, type Dict, type Lang } from '@/i18n';
import { requireMe } from '@/server/data';

/**
 * A change to an AI budget in the last 7 days, on every page (plan/62 §12): a raised daily stop or pool is
 * the quickest way to an unexpected bill, so it stays in sight until it is a week old. The api sends it only
 * to staff who can read the activity log.
 */
export async function AiBudgetBanner({ lang, d }: { lang: Lang; d: Dict }) {
  const { me } = await requireMe();
  const c = me.aiBudgetChange;
  if (!c) return null;
  const t = d.aiBudget;
  const names = d.ops.settings.names as Record<string, { label: string } | undefined>;
  const value = (v: string | null) => v ?? t.default;
  return (
    <Notice>
      <strong className="font-semibold text-text">{t.title}.</strong>{' '}
      {fill(t.body, { name: c.by, setting: names[c.name]?.label ?? c.name, from: value(c.before), to: value(c.after), when: formatDateTime(lang, c.at) })}{' '}
      <Link href="/activity?action=ai.budget.set" className="underline underline-offset-2">
        {t.check}
      </Link>
    </Notice>
  );
}
