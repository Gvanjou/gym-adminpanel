import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Badge, Empty, Loading, PageHeader, TableSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Notice } from '@/components/ui';
import { StateMark, Used } from '@/features/campaigns/marks';
import { FilterForm } from '@/features/FilterForm';
import { fill, formatCount, formatGel, type Dict, type Lang } from '@/i18n';
import type { CampaignRow } from '@/lib/api/types';
import { datesText, rowState } from '@/lib/campaign';
import { load, read } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.campaigns.title };
}

const FIELD = 'min-h-11 rounded-xl border border-edge bg-surface px-3.5 text-base text-text placeholder:text-faint focus:border-text';
const LINK = 'text-iris underline underline-offset-2';
const PRIMARY = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-iris-deep px-5 text-[15px] font-medium text-on-iris transition-colors hover:bg-iris-hover';

type Query = { q: string; kind: '' | 'pass' | 'discount'; state: '' | 'active' | 'ended'; cursor: string };

/**
 * Campaigns (plan/71, spec 77 A1): every promo code belongs to one. Searched and filtered on the server, 25 a page,
 * newest first; the address keeps the search, the filters and the page.
 */
export default async function Campaigns({ searchParams }: { searchParams: Promise<{ q?: string; kind?: string; state?: string; cursor?: string }> }) {
  const [{ lang, d }, sp] = await Promise.all([getI18n(), searchParams]);
  const t = d.campaigns;
  const q: Query = {
    q: (sp.q ?? '').trim().slice(0, 100),
    kind: sp.kind === 'pass' || sp.kind === 'discount' ? sp.kind : '',
    state: sp.state === 'active' || sp.state === 'ended' ? sp.state : '',
    cursor: /^[\w.:=-]{1,200}$/.test(sp.cursor ?? '') ? sp.cursor! : '',
  };
  const filtered = Boolean(q.q || q.kind || q.state);
  return (
    <>
      <PageHeader title={t.title} lead={t.lead}>
        <Link href="/campaigns/new" className={PRIMARY}>
          <Plus aria-hidden="true" size={18} />
          {t.create}
        </Link>
      </PageHeader>
      <FilterForm
        label={t.search}
        results={
          <Suspense key={JSON.stringify(q)} fallback={<Loading label={d.common.loading}><TableSkeleton rows={5} /></Loading>}>
            <Rows q={q} lang={lang} d={d} />
          </Suspense>
        }>
        <label className="grid min-w-56 flex-1 gap-1.5 text-sm text-muted">
          {t.search}
          <input type="search" name="q" defaultValue={q.q} maxLength={100} autoComplete="off" className={FIELD} />
        </label>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.kind}
          <select name="kind" defaultValue={q.kind} className={`${FIELD} cursor-pointer`}>
            <option value="">{t.all}</option>
            <option value="pass">{t.kinds.pass}</option>
            <option value="discount">{t.kinds.discount}</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.state}
          <select name="state" defaultValue={q.state} className={`${FIELD} cursor-pointer`}>
            <option value="">{t.all}</option>
            <option value="active">{t.stateFilter.active}</option>
            <option value="ended">{t.stateFilter.ended}</option>
          </select>
        </label>
        <noscript>
          <button type="submit" className="min-h-11 rounded-xl px-5 font-medium shadow-[inset_0_0_0_1px_var(--color-edge)]">
            {d.common.show}
          </button>
        </noscript>
        {filtered ? (
          <Link href="/campaigns" className={`inline-flex min-h-11 items-center ${LINK}`}>
            {d.common.clear}
          </Link>
        ) : null}
      </FilterForm>
    </>
  );
}

const HIDE_NARROW = 'max-md:hidden';
const HIDE_PHONE = 'max-[560px]:hidden';

async function Rows({ q, lang, d }: { q: Query; lang: Lang; d: Dict }) {
  const t = d.campaigns;
  const { data } = await load('promo.manage', (token) => read.campaigns(token, { q: q.q, kind: q.kind, state: q.state, cursor: q.cursor }));
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const filtered = Boolean(q.q || q.kind || q.state);
  const page = (cursor: string | null) => {
    const p = new URLSearchParams();
    if (q.q) p.set('q', q.q);
    if (q.kind) p.set('kind', q.kind);
    if (q.state) p.set('state', q.state);
    if (cursor) p.set('cursor', cursor);
    return `/campaigns${p.size ? `?${p}` : ''}`;
  };
  const heads: [string, string][] = [
    [t.cols.campaign, ''],
    [t.cols.kind, ''],
    [t.cols.dates, HIDE_NARROW],
    [t.cols.used, HIDE_PHONE],
    [t.cols.paid, HIDE_NARROW],
    [t.cols.state, ''],
  ];
  return (
    <div className="grid gap-4">
      {data.paywallEnabled ? null : <Notice>{d.ops.promos.paywallOff}</Notice>}
      {data.campaigns.length ? (
        <div className="panel">
          <table aria-label={t.title} className="w-full border-collapse text-left text-[15px]">
            <thead>
              <tr className="border-b border-hairline bg-wash text-[13px] text-faint">
                {heads.map(([h, cls]) => (
                  <th key={h} scope="col" className={`px-4 py-2.5 font-medium whitespace-nowrap ${cls}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&>tr]:border-b [&>tr]:border-hairline [&>tr:last-child]:border-0 [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle">
              {data.campaigns.map((c) => (
                <Row key={c.id} c={c} lang={lang} t={t} />
              ))}
            </tbody>
          </table>
        </div>
      ) : filtered || q.cursor ? (
        <div className="panel grid justify-items-center gap-2 px-4 py-8 text-center">
          <p className="text-muted">{t.noMatch}</p>
          <Link href="/campaigns" className={`inline-flex min-h-11 items-center ${LINK}`}>
            {t.clearSearch}
          </Link>
        </div>
      ) : (
        <Empty>
          <span className="grid justify-items-center gap-4">
            {t.none}
            <Link href="/campaigns/new" className={PRIMARY}>
              {t.create}
            </Link>
          </span>
        </Empty>
      )}
      {q.cursor || data.nextCursor ? (
        <nav className="flex flex-wrap gap-4" aria-label={t.title}>
          {q.cursor ? (
            <Link href={page(null)} className={`inline-flex min-h-11 items-center ${LINK}`}>
              {t.firstPage}
            </Link>
          ) : null}
          {data.nextCursor ? (
            <Link href={page(data.nextCursor)} className={`inline-flex min-h-11 items-center ${LINK}`}>
              {t.nextPage}
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

/** The whole row opens the campaign: the name is the link, stretched over the row. */
function Row({ c, lang, t }: { c: CampaignRow; lang: Lang; t: Dict['campaigns'] }) {
  return (
    <tr className="relative transition-colors hover:bg-wash-hover has-focus-visible:bg-wash-hover">
      <td className="max-w-80">
        <Link href={`/campaigns/${c.id}`} className="block truncate font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-iris">
          {c.name}
        </Link>
        {c.partner ? <p className="truncate text-sm text-muted">{c.partner}</p> : null}
      </td>
      <td>
        <Badge tone={c.kind === 'discount' ? 'iris' : 'neutral'}>{t.kinds[c.kind]}</Badge>
      </td>
      <td className={`whitespace-nowrap text-muted ${HIDE_NARROW}`}>{datesText(lang, t, c.startsAt, c.endsAt)}</td>
      <td className={`min-w-32 ${HIDE_PHONE}`}>
        <Used uses={c.uses} maxUses={c.maxUses} lang={lang} t={t} />
      </td>
      <td className={`whitespace-nowrap ${HIDE_NARROW}`}>
        {c.kind === 'discount' && c.paidOrders !== null ? (
          <>
            <p className="num text-sm">{fill(t.paidOrders, { n: formatCount(lang, c.paidOrders) })}</p>
            <p className="num text-sm text-muted">{formatGel(lang, Math.round((c.revenueGel ?? 0) * 100))}</p>
          </>
        ) : (
          <span className="text-faint">—</span>
        )}
      </td>
      <td>
        <StateMark state={rowState(c)} t={t} />
      </td>
    </tr>
  );
}
