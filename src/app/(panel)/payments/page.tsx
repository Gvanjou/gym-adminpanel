import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { ColumnChart } from '@/components/charts';
import { ChartCard } from '@/components/figures';
import { Badge, ChartSkeleton, Empty, Loading, PageHeader, Section, Table, TableSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { FilterForm } from '@/features/FilterForm';
import { fill, formatDate, formatDateTime, formatGel, type Dict, type Lang } from '@/i18n';
import { SUBSCRIPTION_FILTERS, type SubscriptionFilter } from '@/lib/api/types';
import { incomeChart, incomeTotal } from '@/lib/chartData';
import { all, can, load, read } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.payments.title };
}

const STATUSES = ['approved', 'reversed', 'declined', 'created', 'expired'] as const;
const SELECT = 'min-h-11 cursor-pointer rounded-xl border border-edge bg-surface px-3';
const LINK = 'text-iris underline underline-offset-2';

/** "2026-11" as the month's name in the panel's language. */
const monthName = (lang: Lang, month: string) => new Intl.DateTimeFormat(lang === 'ka' ? 'ka-GE' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));

type Query = { status?: string; test: boolean; before?: string; subFilter: SubscriptionFilter };

/**
 * Money from the website: income by month (with the accountant's CSV), the orders and the live
 * subscriptions. Read-only; a change to one customer's Pro or renewal is made on that customer's page.
 * Income and the lists are separate reads, each streamed on its own; the filters apply as you choose.
 */
export default async function Payments({ searchParams }: { searchParams: Promise<{ status?: string; test?: string; before?: string; sub?: string }> }) {
  const [{ lang, d }, sp] = await Promise.all([getI18n(), searchParams]);
  const t = d.payments;
  const q: Query = {
    status: (STATUSES as readonly string[]).includes(sp.status ?? '') ? sp.status : undefined,
    test: sp.test === 'true',
    before: sp.before && !Number.isNaN(Date.parse(sp.before)) ? sp.before : undefined,
    subFilter: (SUBSCRIPTION_FILTERS as readonly string[]).includes(sp.sub ?? '') ? (sp.sub as SubscriptionFilter) : 'all',
  };
  const { status, test, subFilter } = q;

  return (
    <>
      <PageHeader title={t.title} lead={t.lead} />

      <Suspense fallback={<Loading label={d.common.loading}><ChartSkeleton /><TableSkeleton rows={3} /></Loading>}>
        <Income lang={lang} d={d} />
      </Suspense>

      <FilterForm
        label={t.orders}
        results={
          <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={8} /></Loading>}>
            <Lists q={q} lang={lang} d={d} />
          </Suspense>
        }>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.status}
          <select name="status" defaultValue={status ?? ''} className={SELECT}>
            <option value="">{t.allStatuses}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {d.orderStatus[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.subscriptions}
          <select name="sub" defaultValue={subFilter} className={SELECT}>
            {SUBSCRIPTION_FILTERS.map((f) => (
              <option key={f} value={f}>
                {t.subFilters[f]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.mode}
          <select name="test" defaultValue={test ? 'true' : 'false'} className={SELECT}>
            <option value="false">{t.live}</option>
            <option value="true">{t.test}</option>
          </select>
        </label>
        <noscript>
          <button type="submit" className="min-h-11 rounded-xl px-5 font-medium shadow-[inset_0_0_0_1px_var(--color-edge)]">
            {d.common.show}
          </button>
        </noscript>
      </FilterForm>
    </>
  );
}

async function Income({ lang, d }: { lang: Lang; d: Dict }) {
  const t = d.payments;
  const { data } = await load('payments.view', read.income);
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const { months } = data;
  const shownMonths = months.filter((m, i) => i < 3 || m.payments > 0);
  return (
    <Section title={t.income}>
      <ChartCard title={incomeTotal(lang, months, d.dashboard)}>
        <ColumnChart name={d.dashboard.incomeChart} {...incomeChart(lang, months, d.dashboard)} />
      </ChartCard>
      <Table label={t.income} head={[t.colMonth, t.colPaid, t.colRefunded, t.colNet, t.colCount, '']}>
        {shownMonths.map((m) => (
          <tr key={m.month}>
            <td>{monthName(lang, m.month)}</td>
            <td className="num">{formatGel(lang, m.paidMinor)}</td>
            <td className="num text-muted">{formatGel(lang, m.refundedMinor)}</td>
            <td className="num">{formatGel(lang, m.paidMinor - m.refundedMinor)}</td>
            <td className="num text-muted">{m.payments}</td>
            <td className="text-right">
              {m.payments ? (
                <a href={`/payments/export?month=${m.month}`} download aria-label={fill(t.downloadLabel, { month: monthName(lang, m.month) })} className={LINK}>
                  {t.download}
                </a>
              ) : null}
            </td>
          </tr>
        ))}
      </Table>
    </Section>
  );
}

async function Lists({ q, lang, d }: { q: Query; lang: Lang; d: Dict }) {
  const t = d.payments;
  const { status, test, before, subFilter } = q;
  const { me, data } = await load('payments.view', (token) => all(read.orders(token, { status, test, before }), read.subscriptions(token, subFilter, test)));
  if (!data) return null;
  const [{ orders, nextBefore }, { subscriptions }] = data;
  const openCustomers = can(me, 'customers.view');
  // No email with an account: this role may not see who paid (security review L6); no account: it was deleted.
  const customer = (userId: string | null, email: string | null) =>
    userId && !email ? (
      <span className="text-faint">{t.emailHidden}</span>
    ) : userId && email ? (
      openCustomers ? (
        <Link href={`/customers/${userId}`} className={LINK}>
          {email}
        </Link>
      ) : (
        email
      )
    ) : (
      <span className="text-faint">{t.deletedAccount}</span>
    );
  const older = new URLSearchParams();
  if (status) older.set('status', status);
  if (test) older.set('test', 'true');
  if (subFilter !== 'all') older.set('sub', subFilter);
  if (nextBefore) older.set('before', nextBefore);

  return (
    <>
      <Section title={t.orders} aside={test ? t.test : undefined}>
        {orders.length ? (
          <Table label={t.orders} head={[d.customer.colDate, t.colCustomer, d.customer.colPlan, d.customer.colAmount, t.status]}>
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="whitespace-nowrap text-muted">{formatDateTime(lang, o.approvedAt ?? o.createdAt)}</td>
                <td>{customer(o.userId, o.email)}</td>
                <td className="text-muted">
                  {d.plan[o.plan]}
                  {o.kind === 'renewal' ? ` · ${d.customer.kindRenewal}` : ''}
                </td>
                <td className="num whitespace-nowrap">{formatGel(lang, o.amountMinor)}</td>
                <td>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={o.status === 'approved' ? 'iris' : o.status === 'declined' || o.status === 'reversed' ? 'warn' : 'neutral'}>{d.orderStatus[o.status]}</Badge>
                    {o.reversedMinor ? <span className="text-sm text-faint">{fill(d.customer.refunded, { amount: formatGel(lang, o.reversedMinor) })}</span> : null}
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>{t.noOrders}</Empty>
        )}
        {nextBefore ? (
          <Link href={`/payments?${older}`} className={`justify-self-start ${LINK}`}>
            {t.older}
          </Link>
        ) : null}
      </Section>

      <Section title={t.subscriptions} aside={subFilter === 'all' ? undefined : t.subFilters[subFilter]}>
        {subscriptions.length ? (
          <Table label={t.subscriptions} head={[t.colCustomer, d.customer.colPlan, t.colNext, t.colEnds, t.colCard, t.status]}>
            {subscriptions.map((s) => (
              <tr key={s.userId}>
                <td>{customer(s.userId, s.email)}</td>
                <td className="text-muted">{d.plan[s.plan]}</td>
                <td className="whitespace-nowrap text-muted">{s.nextChargeAt ? formatDate(lang, s.nextChargeAt) : ''}</td>
                <td className="whitespace-nowrap text-muted">{formatDate(lang, s.endsAt)}</td>
                <td className="num text-muted">{s.cardLast4 ? `•••• ${s.cardLast4}` : ''}</td>
                <td>
                  <span className="flex flex-wrap gap-1.5">
                    <Badge>{s.status === 'active' ? d.customers.subActive : d.customers.subCanceled}</Badge>
                    {s.failedAttempts ? <Badge tone="warn">{fill(d.customers.subFailing, { n: s.failedAttempts })}</Badge> : null}
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>{t.noSubscriptions}</Empty>
        )}
      </Section>
    </>
  );
}
