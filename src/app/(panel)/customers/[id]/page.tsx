import { ChevronLeft, Smartphone, TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { Meter, StatTile } from '@/components/figures';
import { Badge, Card, Loading, Section, Skeleton, StatGrid, Table, TableSkeleton } from '@/components/layout';
import { Avatar, Status } from '@/components/people';
import { NoAccess } from '@/components/NoAccess';
import { Notice } from '@/components/ui';
import { DeleteCustomer, EndPro, GiveProForm, RenewSwitch, SignOutEverywhere } from '@/features/CustomerActions';
import { fill, formatDate, formatDateTime, formatGel, formatRelative, type Dict, type Lang } from '@/i18n';
import type { Customer, CustomerProPeriod } from '@/lib/api/types';
import { deleteRisk } from '@/lib/customerDelete';
import { proEnd } from '@/lib/format';
import { can, load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.customers.title };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type PeriodState = 'stateLive' | 'stateUpcoming' | 'stateOver' | 'stateRevoked';
const DAY = 86400000;

function periodState(p: CustomerProPeriod, now: number): PeriodState {
  if (p.revokedAt) return 'stateRevoked';
  if (Date.parse(p.endsAt) <= now) return 'stateOver';
  return Date.parse(p.startsAt) > now ? 'stateUpcoming' : 'stateLive';
}

const SEGMENT: Record<PeriodState, string> = {
  stateLive: 'bg-chart-1',
  stateUpcoming: 'bg-chart-pale/70',
  stateOver: 'bg-chart-2/60',
  stateRevoked: 'bg-[repeating-linear-gradient(135deg,var(--color-danger)_0_3px,transparent_3px_7px)] opacity-70',
};

/**
 * Every Pro period on one line of time, from the first start to the last end, with today marked: the
 * gaps, overlaps-in-waiting and what we ended show at a glance. Each segment is named in words too.
 */
function PeriodTimeline({ periods, now, lang, d }: { periods: CustomerProPeriod[]; now: number; lang: Lang; d: Dict }) {
  const t = d.customer;
  const shownEnd = (p: CustomerProPeriod) =>
    p.plan === 'lifetime' && !p.revokedAt ? Math.max(now, Date.parse(p.startsAt)) + 30 * DAY : Date.parse(p.revokedAt ?? p.endsAt);
  const start = Math.min(...periods.map((p) => Date.parse(p.startsAt)), now);
  const end = Math.max(...periods.map(shownEnd), now) + DAY;
  const at = (ms: number) => `${((ms - start) / (end - start)) * 100}%`;
  return (
    <div className="grid gap-2">
      <div className="relative h-8">
        <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-hairline" />
        {periods.map((p) => {
          const from = Date.parse(p.startsAt);
          const to = shownEnd(p);
          const state = periodState(p, now);
          return (
            <span
              key={p.id}
              title={`${d.source[p.source]} · ${d.plan[p.plan]} · ${formatDate(lang, p.startsAt)} – ${proEnd(lang, d, p.endsAt)} · ${t[state]}`}
              className={`chart-fill absolute top-1/2 h-3 -translate-y-1/2 rounded-full ${SEGMENT[state]}`}
              style={{ left: at(from), width: `max(6px, calc(${at(to)} - ${at(from)}))` }}
            />
          );
        })}
        <span aria-hidden="true" className="absolute inset-y-0 w-px bg-text/70" style={{ left: at(now) }}>
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full rounded bg-elevated px-1.5 text-[11px] text-muted">{t.now}</span>
        </span>
      </div>
      <div className="flex justify-between text-xs text-faint">
        <span>{formatDate(lang, new Date(start).toISOString())}</span>
        <span>{formatDate(lang, new Date(end - DAY).toISOString())}</span>
      </div>
    </div>
  );
}

/** Four numbers about the customer: Pro left, money paid, phones, backup. */
function Summary({ c, now, lang, d }: { c: Customer; now: number; lang: Lang; d: Dict }) {
  const t = d.customer;
  const current = c.pro.find((p) => periodState(p, now) === 'stateLive');
  const until = c.pro.filter((p) => !p.revokedAt && Date.parse(p.endsAt) > now).map((p) => p.endsAt).sort().at(-1);
  const left = until ? Math.ceil((Date.parse(until) - now) / DAY) : 0;
  const paid = c.orders.filter((o) => !o.test && (o.status === 'approved' || o.status === 'reversed'));
  const lastSeen = c.devices.map((v) => v.lastSeenAt).sort().at(-1);
  return (
    <StatGrid>
      <StatTile label={t.tileStatus} value={current && until ? proEnd(lang, d, until) : t.tileNoPro}>
        {current && until && !until.startsWith('9999-') ? (
          <>
            <p className="text-sm text-faint">{fill(t.daysLeft, { n: left })}</p>
            <div className="pt-2.5">
              <Meter value={(now - Date.parse(current.startsAt)) / Math.max(DAY, Date.parse(until) - Date.parse(current.startsAt))} label={t.tileStatus} />
            </div>
          </>
        ) : null}
      </StatTile>
      <StatTile label={t.tilePaid} value={formatGel(lang, paid.reduce((n, o) => n + o.amountMinor - o.reversedMinor, 0))}>
        <p className="text-sm text-faint">{fill(t.paidCount, { n: paid.length })}</p>
      </StatTile>
      <StatTile label={t.tilePhones} value={String(c.devices.length)}>
        <p className="text-sm text-faint">{lastSeen ? fill(t.lastActive, { when: formatRelative(lang, lastSeen, now) }) : t.noDevices}</p>
      </StatTile>
      <StatTile label={t.tileBackup} value={c.backup ? fill(t.backupWorkouts, { n: c.backup.workouts }) : t.none}>
        {c.backup ? <p className="text-sm text-faint">{fill(t.savedWhen, { when: formatRelative(lang, c.backup.updatedAt, now) })}</p> : null}
      </StatTile>
    </StatGrid>
  );
}

/**
 * One customer: who they are, their Pro, subscription, payments and phones, and what support may do
 * about them. The api logs that this page was opened; it never sends the backup's contents or a card.
 */
export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ lang, d }, { id }] = await Promise.all([getI18n(), params]);
  if (!UUID.test(id)) notFound();
  return (
    <Suspense
      fallback={
        <Loading label={d.common.loading}>
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-64" />
          <div className="panel grid gap-3 p-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-4 w-full max-w-sm" />
            ))}
          </div>
          <TableSkeleton rows={3} />
        </Loading>
      }>
      <Body id={id} lang={lang} d={d} />
    </Suspense>
  );
}

async function Body({ id, lang, d }: { id: string; lang: Lang; d: Dict }) {
  const t = d.customer;
  const { me, data: c } = await load('customers.view', (token) => read.customer(token, id));
  if (!c) return <NoAccess title={d.customers.title} text={d.error.noAccess} />;

  const now = await requestNow();
  const manage = can(me, 'customers.manage');
  const admin = can(me, 'customers.admin');
  const date = (iso: string) => formatDate(lang, iso);
  const live = c.pro.filter((p) => periodState(p, now) !== 'stateRevoked' && Date.parse(p.endsAt) > now);
  const proUntil = live.map((p) => p.endsAt).sort().at(-1);
  const proNow = live.some((p) => periodState(p, now) === 'stateLive');
  // Only test Pro is running: it reads as a test, never as the plain "Pro" (Legal 41 §2.2).
  const testOnly = proNow && live.every((p) => p.source === 'test');
  const sub = c.subscription;
  const risk = deleteRisk(c.pro, now);

  return (
    <>
      <header className="grid gap-4">
        <Link href="/customers" className="inline-flex min-h-9 items-center gap-1 justify-self-start text-muted hover:text-text">
          <ChevronLeft aria-hidden="true" size={18} />
          {t.back}
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={c.profile ? `${c.profile.firstName} ${c.profile.lastName}` : c.email} size={56} />
          <div className="grid min-w-0 gap-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-[26px] leading-tight font-bold tracking-tight">{c.profile ? `${c.profile.firstName} ${c.profile.lastName}` : c.email}</h1>
              {testOnly && proUntil ? <Badge>{fill(t.testPro, { date: proEnd(lang, d, proUntil) })}</Badge> : proNow ? <Badge tone="iris">Pro</Badge> : null}
            </div>
            <p className="text-muted">
              {/* No phone (Legal 104 A1): none is asked any more, and the ones kept from before wait for the clean-up. */}
              {c.email}
            </p>
            {c.profile ? (
              <p className="text-sm text-faint">
                {fill(t.joined, { date: date(c.profile.createdAt) })} · {fill(t.terms, { version: c.profile.termsVersion, date: date(c.profile.termsAcceptedAt) })}
              </p>
            ) : null}
          </div>
        </div>
        {c.profile ? null : <Notice>{t.noProfile}</Notice>}
      </header>

      <Summary c={c} now={now} lang={lang} d={d} />

      <Section title={t.pro}>
        <Card className="grid gap-4">
          <p>{proNow && proUntil ? fill(t.proNow, { date: proEnd(lang, d, proUntil) }) : t.proNone}</p>
          {c.pro.length ? <PeriodTimeline periods={c.pro} now={now} lang={lang} d={d} /> : null}
          {manage ? <GiveProForm userId={c.id} d={d} /> : null}
        </Card>
        {c.pro.length ? (
          <Table label={t.periods} head={manage ? [t.colSource, t.colPlan, t.colFrom, t.colTo, t.colState, ''] : [t.colSource, t.colPlan, t.colFrom, t.colTo, t.colState]}>
            {c.pro.map((p) => {
              const state = periodState(p, now);
              const running = state === 'stateLive' || state === 'stateUpcoming';
              return (
                <tr key={p.id}>
                  <td>
                    <p className="flex flex-wrap items-center gap-2">
                      {d.source[p.source]}
                      {p.source === 'test' ? <Badge>{fill(t.testPro, { date: proEnd(lang, d, p.endsAt) })}</Badge> : null}
                    </p>
                    {p.note ? <p className="text-sm text-faint">{p.note}</p> : null}
                  </td>
                  <td className="text-muted">{d.plan[p.plan]}</td>
                  <td className="whitespace-nowrap text-muted">{date(p.startsAt)}</td>
                  <td className="whitespace-nowrap text-muted">{proEnd(lang, d, p.endsAt)}</td>
                  <td>
                    <Status tone={state === 'stateLive' ? 'iris' : state === 'stateRevoked' ? 'warn' : 'neutral'}>{t[state]}</Status>
                    {running && p.willRenew ? <span className="ml-2 text-sm text-faint">{t.renews}</span> : null}
                  </td>
                  {manage ? <td className="text-right">{running && (p.source === 'manual' || p.source === 'test') ? <EndPro userId={c.id} entitlementId={p.id} d={d} /> : null}</td> : null}
                </tr>
              );
            })}
          </Table>
        ) : null}
      </Section>

      <Section title={t.subscription}>
        <Card className="grid gap-3">
          {sub ? (
            <>
              <p className="flex flex-wrap items-center gap-2">
                {fill(t.subLine, { plan: d.plan[sub.plan], date: date(sub.endsAt) })}
                {sub.test ? <Badge>{t.testMode}</Badge> : null}
              </p>
              <ul className="grid gap-1 text-muted">
                {sub.status === 'active' && sub.nextChargeAt ? <li>{fill(t.nextCharge, { date: date(sub.nextChargeAt) })}</li> : null}
                {sub.status === 'canceled' ? <li>{t.renewOff}</li> : null}
                {sub.status === 'ended' && sub.endedReason ? <li>{fill(t.subEnded, { reason: t.endedReason[sub.endedReason] })}</li> : null}
                {sub.cardLast4 ? <li>{fill(t.card, { last4: sub.cardLast4 })}</li> : null}
                {sub.failedAttempts ? <li className="text-danger">{fill(t.failed, { n: sub.failedAttempts })}</li> : null}
              </ul>
              {manage && sub.status !== 'ended' ? <RenewSwitch userId={c.id} on={sub.status === 'active'} d={t} /> : null}
            </>
          ) : (
            <p className="text-muted">{t.noSubscription}</p>
          )}
        </Card>
      </Section>

      <Section title={t.payments}>
        {c.orders.length ? (
          <Table label={t.payments} head={[t.colDate, t.colPlan, t.colKind, t.colAmount, t.colState]}>
            {c.orders.map((o) => (
              <tr key={o.id}>
                <td className="whitespace-nowrap text-muted">{formatDateTime(lang, o.approvedAt ?? o.createdAt)}</td>
                <td>{d.plan[o.plan]}</td>
                <td className="text-muted">{o.kind === 'renewal' ? t.kindRenewal : t.kindInitial}</td>
                <td className="num whitespace-nowrap">{formatGel(lang, o.amountMinor)}</td>
                <td>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={o.status === 'approved' ? 'iris' : o.status === 'declined' || o.status === 'reversed' ? 'warn' : 'neutral'}>{d.orderStatus[o.status]}</Badge>
                    {o.reversedMinor ? <span className="text-sm text-faint">{fill(t.refunded, { amount: formatGel(lang, o.reversedMinor) })}</span> : null}
                    {o.test ? <Badge>{t.testMode}</Badge> : null}
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="panel px-4 py-6 text-muted">{t.noPayments}</p>
        )}
      </Section>

      <Section title={t.devices}>
        <Card className="grid gap-2">
          {c.devices.length ? (
            <ul className="grid gap-1.5">
              {c.devices.map((v, i) => (
                <li key={i} className="flex items-center gap-3">
                  <Smartphone aria-hidden="true" size={16} className="shrink-0 text-faint" />
                  <span>{fill(t.device, { platform: v.platform === 'ios' ? 'iPhone' : 'Android', version: v.appVersion ?? '?' })}</span>
                  <span className="text-sm text-faint">{fill(t.lastActive, { when: formatRelative(lang, v.lastSeenAt, now) })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">{t.noDevices}</p>
          )}
          <p className="text-sm text-faint">{fill(t.sessions, { n: c.webSessions })}</p>
          <p className="text-sm text-faint">{c.backup ? fill(t.backupYes, { workouts: c.backup.workouts, date: date(c.backup.updatedAt) }) : t.backupNo}</p>
        </Card>
      </Section>

      {manage || admin ? (
        <Section title={t.account}>
          <div className="grid gap-3">
            {manage ? (
              <Card className="flex flex-wrap items-center justify-between gap-4">
                <div className="grid max-w-[60ch] gap-1">
                  <p>{t.signOut}</p>
                  <p className="text-sm text-muted">{t.signOutLead}</p>
                </div>
                <SignOutEverywhere userId={c.id} d={{ ...t, keep: d.staff.keep }} />
              </Card>
            ) : null}
            {admin ? (
              <>
                <Card className="flex flex-wrap items-center justify-between gap-4">
                  <div className="grid max-w-[60ch] gap-1">
                    <p>{t.export}</p>
                    <p className="text-sm text-muted">{t.exportLead}</p>
                  </div>
                  {/* A plain download link to this panel's own route: the file never passes through a script. */}
                  <a href={`/customers/${c.id}/export`} download className="inline-flex min-h-9 items-center rounded-xl bg-surface px-3 text-sm font-medium shadow-[inset_0_0_0_1px_var(--color-edge)] hover:bg-elevated">
                    {t.export}
                  </a>
                </Card>
                <Card className="grid gap-4 shadow-[inset_0_0_0_1px_var(--color-danger-line)]">
                  <div className="grid max-w-[60ch] gap-1">
                    <p className="flex items-center gap-2 text-danger">
                      <TriangleAlert aria-hidden="true" size={16} />
                      {t.careful}
                    </p>
                    <p>{t.delete}</p>
                    <p className="text-sm text-muted">{t.deleteLead}</p>
                  </div>
                  <DeleteCustomer userId={c.id} paidUntil={risk.paidUntil ? date(risk.paidUntil) : null} appleRenews={risk.appleRenews} d={d} />
                </Card>
              </>
            ) : null}
          </div>
        </Section>
      ) : null}
    </>
  );
}
