import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Contact, Dumbbell, Film, Languages, LogIn, ScrollText, Users, type LucideIcon } from 'lucide-react';

import { Empty, Loading, PageHeader, TableSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { FilterForm } from '@/features/FilterForm';
import { dayKey, formatDateTime, formatDay, formatTime, type Dict, type Lang } from '@/i18n';
import { CONTENT_KINDS } from '@/lib/api/types';
import { actionGroups, actionLabel, changeText } from '@/lib/format';
import { all, load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.activity.title };
}

const UUID = /^[0-9a-f-]{36}$/i;
const SELECT = 'min-h-11 cursor-pointer rounded-xl border border-edge bg-surface px-3';
const LINK = 'text-iris underline underline-offset-2';

/** An entry's icon, by what it is about. */
function iconOf(action: string): LucideIcon {
  if (action === 'staff.sign_in') return LogIn;
  if (action.startsWith('staff.')) return Users;
  if (action.startsWith('exercise.video') || action.startsWith('media.')) return Film;
  if (action.startsWith('exercise.')) return Dumbbell;
  if (action.startsWith('content.')) return Languages;
  if (action.startsWith('customer.')) return Contact;
  return ScrollText;
}
const isContentKind = (type: string | null) => (CONTENT_KINDS as readonly (string | null)[]).includes(type);

/**
 * Every change made in the panel, newest first. The filters and "Older" are plain links and a GET form,
 * so the address always says what is shown and the page works without scripts.
 */
export default async function Activity({ searchParams }: { searchParams: Promise<{ staff?: string; action?: string; before?: string }> }) {
  const [{ lang, d }, q] = await Promise.all([getI18n(), searchParams]);
  return (
    <>
      <PageHeader title={d.activity.title} lead={d.activity.lead} />
      <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={10} /></Loading>}>
        <Body q={q} lang={lang} d={d} />
      </Suspense>
    </>
  );
}

/** The filters (whose member list comes from the same read) and the entries; filters apply as you choose. */
async function Body({ q, lang, d }: { q: { staff?: string; action?: string; before?: string }; lang: Lang; d: Dict }) {
  const t = d.activity;
  const groups = actionGroups(d);
  // Only values this page offers reach the api; anything else in the address is ignored.
  const staffId = q.staff && UUID.test(q.staff) ? q.staff : undefined;
  const action = groups.find((g) => g.prefix === q.action)?.prefix;
  const before = q.before && /^\d{1,15}$/.test(q.before) ? q.before : undefined;

  const { data } = await load('audit.view', (token) => all(read.audit(token, { staffId, action, before }), read.staff(token)));
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const [{ entries, nextBefore }, { staff }] = data;
  const older = new URLSearchParams();
  if (staffId) older.set('staff', staffId);
  if (action) older.set('action', action);
  if (nextBefore) older.set('before', String(nextBefore));
  const now = await requestNow();
  // Newest first, grouped by the day in Georgia.
  const days = [...Map.groupBy(entries, (e) => dayKey(e.at))];

  return (
    <FilterForm
      label={t.what}
      results={
        <>
          {entries.length ? (
            <div className="grid gap-6">
              {days.map(([day, list]) => (
                <section key={day} className="grid gap-2" aria-label={formatDay(lang, list[0].at, now, d.common)}>
                  <h3 className="sticky top-14 z-[1] -mx-1 bg-ground/90 px-1 py-1 text-sm font-medium text-muted backdrop-blur-sm lg:top-0">{formatDay(lang, list[0].at, now, d.common)}</h3>
                  <ol className="panel relative grid py-1">
                    {list.map((e) => {
                      const member = e.targetType === 'staff' && e.targetId !== e.staff.id ? staff.find((s) => s.id === e.targetId)?.name : undefined;
                      const details = [member, changeText(d, e, lang), e.note].filter(Boolean).join(' · ');
                      const Icon = iconOf(e.action);
                      return (
                        <li key={e.id} className="relative flex gap-3 px-4 py-3 [&+&]:border-t [&+&]:border-hairline">
                          <span aria-hidden="true" className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-elevated text-muted">
                            <Icon size={15} strokeWidth={2} />
                          </span>
                          <div className="grid min-w-0 flex-1 gap-0.5">
                            <p className="flex flex-wrap items-baseline gap-x-1.5">
                              <span className="font-medium">{e.staff.name}</span>
                              <span className="text-muted">{actionLabel(d, e.action)}</span>
                              {e.targetType === 'exercise' && e.targetId ? (
                                <Link href={`/exercises?edit=exercise:${e.targetId}`} className={LINK}>
                                  {e.targetId}
                                </Link>
                              ) : null}
                              {e.targetType === 'customer' && e.targetId ? (
                                e.action === 'customer.delete' ? (
                                  <span className="text-faint">{t.deletedCustomer}</span>
                                ) : (
                                  <Link href={`/customers/${e.targetId}`} className={LINK}>
                                    {d.customers.colCustomer}
                                  </Link>
                                )
                              ) : null}
                              {isContentKind(e.targetType) && e.targetId ? (
                                <Link href={`/exercises?tab=${e.targetType}&edit=${e.targetType}:${e.targetId}`} className={LINK}>
                                  {e.targetId}
                                </Link>
                              ) : null}
                            </p>
                            {details ? <p className="text-sm text-faint">{details}</p> : null}
                          </div>
                          <time dateTime={e.at} title={formatDateTime(lang, e.at)} className="num shrink-0 pt-0.5 text-sm font-normal text-faint">
                            {formatTime(lang, e.at)}
                          </time>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
          ) : (
            <Empty>{before ? t.emptyOlder : t.empty}</Empty>
          )}

          {nextBefore ? (
            <Link href={`/activity?${older}`} className={`justify-self-start ${LINK}`}>
              {t.older}
            </Link>
          ) : null}
        </>
      }>
      <label className="grid gap-1.5 text-sm text-muted">
        {t.member}
        <select name="staff" defaultValue={staffId ?? ''} className={SELECT}>
          <option value="">{t.everyone}</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-sm text-muted">
        {t.what}
        <select name="action" defaultValue={action ?? ''} className={SELECT}>
          <option value="">{t.everything}</option>
          {groups.map((g) => (
            <option key={g.prefix} value={g.prefix}>
              {g.label}
            </option>
          ))}
        </select>
      </label>
      <noscript>
        <button type="submit" className="min-h-11 rounded-xl px-5 font-medium shadow-[inset_0_0_0_1px_var(--color-edge)]">
          {d.common.show}
        </button>
      </noscript>
      {staffId || action || before ? (
        <Link href="/activity" className={`inline-flex min-h-11 items-center ${LINK}`}>
          {d.common.clear}
        </Link>
      ) : null}
    </FilterForm>
  );
}
