import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Badge, Empty, Loading, PageHeader, Pager, Table, TableSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Avatar, Status } from '@/components/people';
import { Notice } from '@/components/ui';
import { FilterForm } from '@/features/FilterForm';
import { fill, formatDate, formatRelative, type Dict, type Lang } from '@/i18n';
import { CUSTOMER_FILTERS, type CustomerFilter } from '@/lib/api/types';
import { load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.customers.title };
}

const FIELD = 'min-h-11 rounded-xl border border-edge bg-surface px-3.5 text-base text-text placeholder:text-faint focus:border-text';
const LINK = 'text-iris underline underline-offset-2';

type Query = { query: string; filter: CustomerFilter; page: number };

function href(q: Query, page: number): string {
  const params = new URLSearchParams();
  if (q.query) params.set('q', q.query);
  if (q.filter !== 'all') params.set('filter', q.filter);
  if (page > 1) params.set('page', String(page));
  return `/customers${params.size ? `?${params}` : ''}`;
}

/**
 * Customers, searched on the server (the list can grow past what a browser should hold), 25 a page.
 * The search applies as you type and the filter as you choose it; the address always says what is shown.
 */
export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; page?: string; deleted?: string }> }) {
  const [{ lang, d }, sp] = await Promise.all([getI18n(), searchParams]);
  const t = d.customers;
  const q: Query = {
    query: (sp.q ?? '').trim().slice(0, 100),
    filter: (CUSTOMER_FILTERS as readonly string[]).includes(sp.filter ?? '') ? (sp.filter as CustomerFilter) : 'all',
    page: /^[1-9]\d{0,4}$/.test(sp.page ?? '') ? Number(sp.page) : 1,
  };

  return (
    <>
      <PageHeader title={t.title} lead={t.lead} />
      {sp.deleted ? <Notice>{d.customer.deleted}</Notice> : null}

      <FilterForm
        label={t.search}
        results={
          <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={10} /></Loading>}>
            <Rows q={q} lang={lang} d={d} />
          </Suspense>
        }>
        <label className="grid min-w-56 flex-1 gap-1.5 text-sm text-muted">
          {t.search}
          <input type="search" name="q" defaultValue={q.query} placeholder={t.searchHint} maxLength={100} autoComplete="off" className={FIELD} />
        </label>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.filter}
          <select name="filter" defaultValue={q.filter === 'all' ? '' : q.filter} className={`${FIELD} cursor-pointer`}>
            {CUSTOMER_FILTERS.map((f) => (
              <option key={f} value={f === 'all' ? '' : f}>
                {t.filters[f]}
              </option>
            ))}
          </select>
        </label>
        <noscript>
          <button type="submit" className="min-h-11 rounded-xl px-5 font-medium shadow-[inset_0_0_0_1px_var(--color-edge)]">
            {d.common.show}
          </button>
        </noscript>
        {q.query || q.filter !== 'all' ? (
          <Link href="/customers" className={`inline-flex min-h-11 items-center ${LINK}`}>
            {d.common.clear}
          </Link>
        ) : null}
      </FilterForm>
    </>
  );
}

async function Rows({ q, lang, d }: { q: Query; lang: Lang; d: Dict }) {
  const t = d.customers;
  const { data } = await load('customers.view', (token) => read.customers(token, q));
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const { customers, total, pageSize } = data;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const now = await requestNow();

  return (
    <>
      <p className="text-sm text-faint" role="status">
        {fill(t.found, { n: total })}
      </p>
      {customers.length ? (
        <Table label={t.table} head={[t.colCustomer, t.colPhone, t.colPro, t.colSubscription, t.colDevices, t.colJoined]}>
          {customers.map((c) => (
            <tr key={c.id} className="transition-colors hover:bg-elevated">
              <td>
                <Link href={`/customers/${c.id}`} className="flex items-center gap-3 rounded-lg">
                  <Avatar name={c.firstName ? `${c.firstName} ${c.lastName ?? ''}` : c.email} />
                  <span className="min-w-0">
                    <span className={`block truncate ${c.firstName ? '' : 'text-muted'}`}>{c.firstName ? `${c.firstName} ${c.lastName ?? ''}` : t.noProfile}</span>
                    <span className="block truncate text-sm text-faint">{c.email}</span>
                  </span>
                </Link>
              </td>
              <td className="whitespace-nowrap text-muted">{c.phone ?? ''}</td>
              <td>{c.pro ? c.pro.source === 'test' ? <Badge>{fill(t.testProUntil, { date: formatDate(lang, c.pro.until) })}</Badge> : <Badge tone="iris">{fill(t.proUntil, { date: formatDate(lang, c.pro.until) })}</Badge> : <span className="text-sm text-faint">{t.noPro}</span>}</td>
              <td>
                <span className="flex flex-wrap gap-1.5">
                  {c.subscription === 'active' ? <Status tone="iris">{t.subActive}</Status> : null}
                  {c.subscription === 'canceled' ? <Status>{t.subCanceled}</Status> : null}
                  {c.failedAttempts ? <Status tone="warn">{fill(t.subFailing, { n: c.failedAttempts })}</Status> : null}
                </span>
              </td>
              <td className="num text-muted">{c.devices}</td>
              <td className="whitespace-nowrap text-muted" title={c.createdAt ? formatDate(lang, c.createdAt) : undefined}>
                {c.createdAt ? formatRelative(lang, c.createdAt, now) : ''}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>{t.none}</Empty>
      )}

      <Pager page={q.page} pages={pages} href={(p) => href(q, p)} d={d.common} />
    </>
  );
}
