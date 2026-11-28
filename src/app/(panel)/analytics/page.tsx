import { Banknote, Repeat, UserRound, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { StackedColumnChart } from '@/components/charts';
import { BarList, ChartCard, Delta, SplitBar, StatTile } from '@/components/figures';
import { ChartSkeleton, Loading, PageHeader, Section, StatGrid, Table, TilesSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Notice } from '@/components/ui';
import { FilterForm } from '@/features/FilterForm';
import { FinanceSettingsForm } from '@/features/FinanceSettingsForm';
import { dayKey, fill, formatCount, formatDateTime, formatGel, type Dict, type Lang } from '@/i18n';
import { change, compact, niceTicks, share } from '@/lib/chart';
import { monthLabel, monthShort } from '@/lib/chartData';
import { breakdown, byPlatform, monthlyRecurring, months, SPANS, spanDays, type SpanKey } from '@/lib/finance';
import { can, load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.analytics.title };
}

const SELECT = 'min-h-11 cursor-pointer rounded-xl border border-edge bg-surface px-3 text-text';
const WEB = 'var(--color-chart-1)';
const APPLE = 'var(--color-chart-2)';

/**
 * Money, for the owner and whoever may see it: what came in by channel, plan and phone, what the payment
 * providers kept, VAT and an estimate of tax, and what is left, for a period and against the one before.
 * One read for the period (the server sums, lib/finance.ts does the arithmetic); the period applies as
 * you choose it.
 */
export default async function Analytics({ searchParams }: { searchParams: Promise<{ span?: string }> }) {
  const [{ lang, d }, sp, now] = await Promise.all([getI18n(), searchParams, requestNow()]);
  const t = d.analytics;
  const span: SpanKey = SPANS.find((s) => s === sp.span) ?? 'months12';
  const { from, to } = spanDays(span, dayKey(new Date(now).toISOString()));
  return (
    <>
      <PageHeader title={t.title} lead={t.lead} />
      <FilterForm
        label={t.span}
        results={
          <Suspense
            fallback={
              <Loading label={d.common.loading}>
                <TilesSkeleton />
                <div className="grid gap-3 xl:grid-cols-3">
                  <ChartSkeleton className="xl:col-span-2" />
                  <ChartSkeleton />
                </div>
              </Loading>
            }>
            <Body from={from} to={to} lang={lang} d={d} />
          </Suspense>
        }>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.span}
          <select name="span" defaultValue={span} className={SELECT}>
            {SPANS.map((s) => (
              <option key={s} value={s}>
                {t.spans[s]}
              </option>
            ))}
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

async function Body({ from, to, lang, d }: { from: string; to: string; lang: Lang; d: Dict }) {
  const t = d.analytics;
  const { me, data } = await load('dashboard.money', (token) => read.finance(token, from, to));
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const now = breakdown(data.current, data.settings, data.webPrices);
  const before = breakdown(data.previous, data.settings, data.webPrices);
  const gel = (minor: number) => formatGel(lang, minor);
  const n = (v: number) => formatCount(lang, v);
  const appleOn = now.apple.purchases > 0 || Object.keys(data.current.active.apple).length > 0;

  const monthRows = months(data.current, now, from, to);
  const ticks = niceTicks(Math.max(0, ...monthRows.map((m) => (m.web + m.apple) / 100)), 4, false);
  const points = monthRows.map((m) => ({
    label: monthLabel(lang, m.month),
    short: monthShort(lang, m.month),
    value: (m.web + m.apple) / 100,
    parts: [m.web / 100, m.apple / 100],
    rows: [
      { text: gel(m.web + m.apple), name: t.income },
      { text: gel(m.web), name: t.website },
      ...(appleOn ? [{ text: gel(m.apple), name: `${t.appStore}, ${t.estimated}` }] : []),
    ],
  }));

  const flow = [
    { label: t.flowNet, value: Math.max(0, now.net), text: gel(now.net), color: 'chart-1' as const },
    { label: t.flowTax, value: now.tax, text: gel(now.tax), color: 'chart-deep' as const },
    { label: t.flowFees, value: now.fees, text: gel(now.fees), color: 'chart-pale' as const },
    ...(now.vat ? [{ label: t.flowVat, value: now.vat, text: gel(now.vat), color: 'chart-2' as const }] : []),
  ];
  const phones = byPlatform(data.current, now).filter((r) => r.platform !== 'app_store' || appleOn);
  const phoneTotal = phones.reduce((s, r) => s + r.income, 0);
  const plans = data.current.web.byPlan.map((p) => ({ plan: p.plan, income: p.paidMinor - p.refundedMinor, payments: p.payments }));
  const planTotal = plans.reduce((s, p) => s + p.income, 0);
  const PLAN_COLOR = { monthly: 'chart-deep', half_year: 'chart-1', yearly: 'chart-pale' } as const;

  return (
    <>
      <StatGrid>
        <StatTile label={t.income} value={gel(now.turnover)} icon={Banknote}>
          <Delta change={change(now.turnover, before.turnover)} text={t.vsBefore} />
          <p className="text-sm text-faint">{t.incomeNote}</p>
        </StatTile>
        <StatTile label={t.net} value={gel(now.net)} icon={Wallet}>
          <Delta change={change(now.net, before.net)} text={t.vsBefore} />
          <p className="text-sm text-faint">{t.netNote}</p>
        </StatTile>
        <StatTile label={t.payers} value={n(now.web.payers + now.apple.purchases)} icon={UserRound}>
          <Delta change={change(now.web.payers + now.apple.purchases, before.web.payers + before.apple.purchases)} text={t.vsBefore} />
          <p className="text-sm text-faint">{fill(t.payersNote, { n: n(now.web.payments + now.apple.purchases) })}</p>
        </StatTile>
        <StatTile label={t.recurring} value={gel(monthlyRecurring(data.current, data.settings, data.webPrices))} icon={Repeat}>
          <p className="text-sm text-faint">{t.recurringNote}</p>
        </StatTile>
      </StatGrid>

      <div className="grid gap-3 xl:grid-cols-3">
        <ChartCard title={t.byMonth} aside={gel(now.turnover)} className="xl:col-span-2">
          <StackedColumnChart
            name={t.byMonth}
            points={points}
            ticks={ticks.map((v) => ({ value: v, text: compact(v) }))}
            series={[{ label: t.website, color: WEB }, ...(appleOn ? [{ label: `${t.appStore} (${t.estimated})`, color: APPLE }] : [])]}
          />
        </ChartCard>
        <ChartCard title={t.flow} aside={gel(now.turnover)}>
          <SplitBar label={t.flow} parts={flow} />
          <dl className="grid gap-1.5 border-t border-hairline pt-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t.gross}</dt>
              <dd className="num">{gel(now.gross)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t.refunds}</dt>
              <dd className="num">−{gel(now.refunds)}</dd>
            </div>
          </dl>
        </ChartCard>
      </div>

      {appleOn ? null : <Notice>{t.appStoreOff}</Notice>}
      {now.apple.unpriced ? <Notice tone="error">{fill(t.unpriced, { n: now.apple.unpriced })}</Notice> : null}

      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard title={t.byPhone} aside={t.byPhoneAside}>
          <BarList rows={phones.map((r) => ({ label: t.platform[r.platform], value: r.income, text: gel(r.income), note: `${fill(t.payersCount, { n: r.payers })} · ${share(r.income, phoneTotal)}%` }))} />
        </ChartCard>
        <ChartCard title={t.byPlan} aside={gel(planTotal)}>
          {plans.length ? (
            <SplitBar label={t.byPlan} parts={plans.map((p) => ({ label: d.plan[p.plan as keyof Dict['plan']] ?? p.plan, value: Math.max(0, p.income), text: `${gel(p.income)} · ${n(p.payments)}`, color: PLAN_COLOR[p.plan as keyof typeof PLAN_COLOR] ?? 'chart-2' }))} />
          ) : (
            <p className="text-faint">{d.dashboard.none}</p>
          )}
        </ChartCard>
      </div>

      <Section title={t.byChannel}>
        <Table label={t.byChannel} head={[t.colChannel, t.colGross, t.refunds, t.colFee, t.colLeft]}>
          <tr>
            <td>{t.website}</td>
            <td className="num">{gel(now.web.gross)}</td>
            <td className="num text-muted">{gel(now.web.refunds)}</td>
            <td className="num text-muted">{gel(now.web.fee)}</td>
            <td className="num">{gel(now.web.gross - now.web.refunds - now.web.fee)}</td>
          </tr>
          <tr>
            <td>
              {t.appStore} <span className="text-sm text-faint">({t.estimated})</span>
            </td>
            <td className="num">{gel(now.apple.gross)}</td>
            <td className="num text-muted">{gel(0)}</td>
            <td className="num text-muted">{gel(now.apple.commission)}</td>
            <td className="num">{gel(now.apple.gross - now.apple.commission)}</td>
          </tr>
        </Table>
      </Section>

      <Section title={t.tax} aside={t.regime[data.settings.taxRegime]}>
        <div className="panel grid gap-4 p-4 sm:p-5">
          {data.settings.taxRegime === 'none' ? (
            <p className="text-muted">{t.taxNone}</p>
          ) : (
            <dl className="grid max-w-xl gap-2 text-[15px]">
              {[
                [t.taxLines.turnover, gel(now.turnover)],
                ...(now.vat ? [[t.taxLines.vat, `−${gel(now.vat)}`]] : []),
                ...(data.settings.taxRegime !== 'small_business' ? [[t.taxLines.fees, `−${gel(now.fees)}`]] : []),
                [t.taxLines.base, gel(now.taxBase)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-muted">{k}</dt>
                  <dd className="num">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 border-t border-hairline pt-2 font-medium">
                <dt>{fill(t.taxLines.tax, { rate: `${Math.round(now.taxRate * 100)} %` })}</dt>
                <dd className="num">{gel(now.tax)}</dd>
              </div>
            </dl>
          )}
          {data.settings.taxRegime === 'company' ? <p className="text-sm text-muted">{t.taxCompany}</p> : null}
          <p className="text-sm text-faint">{t.disclaimer}</p>
        </div>
      </Section>

      <Section title={t.settings} aside={t.settingsAside}>
        <FinanceSettingsForm settings={data.settings} canEdit={can(me, 'finance.manage')} d={t} />
        {data.settings.updatedBy && data.settings.updatedAt ? <p className="text-sm text-faint">{fill(t.settingsUpdated, { name: data.settings.updatedBy, date: formatDateTime(lang, data.settings.updatedAt) })}</p> : null}
      </Section>
    </>
  );
}
