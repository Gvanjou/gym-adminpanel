import { Activity, Dumbbell, Smartphone, UserRound } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { ColumnChart, LineChart } from '@/components/charts';
import { BarList, ChartCard, Delta, Meter, Sparkline, SplitBar, StatTile } from '@/components/figures';
import { ChartSkeleton, Loading, PageHeader, Section, StatGrid, TilesSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Notice } from '@/components/ui';
import { fill, formatCount, formatGel, type Dict, type Lang } from '@/i18n';
import { change, share, sumDays } from '@/lib/chart';
import { dayChart, incomeChart, incomeTotal } from '@/lib/chartData';
import { can, load, read } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.dashboard.title };
}

const LINK = 'text-iris underline underline-offset-2';

/** The dashboard's shape while its one read is on the way. */
function DashboardSkeleton({ label }: { label: string }) {
  return (
    <Loading label={label}>
      <TilesSkeleton />
      <div className="grid gap-3 xl:grid-cols-3">
        <ChartSkeleton className="xl:col-span-2" />
        <ChartSkeleton />
      </div>
    </Loading>
  );
}

/**
 * The app at a glance: four numbers with how they moved, then the same things day by day, who the
 * phones are, and (for roles that may see money) Pro and income. Counts only; nothing here names a person.
 */
export default async function Dashboard() {
  const { lang, d } = await getI18n();
  return (
    <>
      <PageHeader title={d.dashboard.title} lead={d.dashboard.lead} />
      <Suspense fallback={<DashboardSkeleton label={d.common.loading} />}>
        <Body lang={lang} d={d} />
      </Suspense>
    </>
  );
}

async function Body({ lang, d }: { lang: Lang; d: Dict }) {
  const t = d.dashboard;
  const { me, data } = await load('dashboard.usage', read.dashboard);
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const { installs, activity, accounts, days, money } = data;
  const n = (v: number) => formatCount(lang, v);
  const week = (key: 'installs' | 'workouts' | 'accounts') => ({ now: sumDays(days, key, 7), before: sumDays(days, key, 7, 7) });
  const [newInstalls, workouts, newAccounts] = [week('installs'), week('workouts'), week('accounts')];
  const month = { installs: sumDays(days, 'installs', 30), onboarded: sumDays(days, 'onboarded', 30), accounts: sumDays(days, 'accounts', 30), workouts: sumDays(days, 'workouts', 30) };
  const platforms = installs.ios30d + installs.android30d;
  const percent = (part: number, whole: number) => `${share(part, whole)}%`;

  return (
    <>
      {/* What needs a person today, from the numbers themselves; nothing shown when all is well. */}
      {money?.subscriptions.failing ? (
        <Notice tone="error">
          {fill(t.failing, { n: n(money.subscriptions.failing) })}{' '}
          {can(me, 'payments.view') ? (
            <Link href="/payments?sub=failing" className="underline underline-offset-2">
              {t.allPayments}
            </Link>
          ) : null}
        </Notice>
      ) : null}

      <StatGrid>
        <StatTile label={t.activeToday} value={n(installs.active1d)} icon={Activity}>
          <p className="text-sm text-faint">{fill(t.installsAll, { n: n(installs.total) })}</p>
          <div className="pt-2.5">
            <Meter value={installs.total ? installs.active1d / installs.total : 0} label={t.activeToday} />
          </div>
        </StatTile>
        <StatTile label={t.new7} value={n(newInstalls.now)} icon={Smartphone}>
          <Delta change={change(newInstalls.now, newInstalls.before)} text={t.vsBefore} />
          <Sparkline values={days.map((x) => x.installs)} />
        </StatTile>
        <StatTile label={t.workouts7} value={n(workouts.now)} icon={Dumbbell}>
          <Delta change={change(workouts.now, workouts.before)} text={t.vsBefore} />
          <Sparkline values={days.map((x) => x.workouts)} />
        </StatTile>
        <StatTile label={t.accounts} value={n(accounts.total)} icon={UserRound}>
          <Delta change={change(newAccounts.now, newAccounts.before)} text={fill(t.accountsNew, { n: n(newAccounts.now) })} />
          <Sparkline values={days.map((x) => x.accounts)} />
        </StatTile>
      </StatGrid>

      <div className="grid gap-3 xl:grid-cols-3">
        <ChartCard title={t.workoutsChart} aside={fill(t.in30, { n: n(month.workouts) })} className="xl:col-span-2">
          <LineChart name={t.workoutsChart} {...dayChart(lang, days, 'workouts', t.workoutsName)} />
        </ChartCard>
        <ChartCard title={t.active} aside={t.activeAside}>
          <BarList
            max={Math.max(installs.total, 1)}
            rows={[
              { label: t.rowToday, value: installs.active1d, text: n(installs.active1d), note: percent(installs.active1d, installs.total) },
              { label: t.row7, value: installs.active7d, text: n(installs.active7d), note: percent(installs.active7d, installs.total) },
              { label: t.row30, value: installs.active30d, text: n(installs.active30d), note: percent(installs.active30d, installs.total) },
            ]}
          />
        </ChartCard>
      </div>

      <div className="grid gap-3 xl:grid-cols-3">
        <ChartCard title={t.funnel} aside={t.funnelAside}>
          <BarList
            max={Math.max(month.installs, month.onboarded, month.accounts, 1)}
            rows={[
              { label: t.funnelInstalls, value: month.installs, text: n(month.installs) },
              { label: t.funnelOnboarded, value: month.onboarded, text: n(month.onboarded), note: percent(month.onboarded, month.installs) },
              { label: t.funnelAccounts, value: month.accounts, text: n(month.accounts), note: percent(month.accounts, month.installs) },
            ]}
          />
          <p className="border-t border-hairline pt-3 text-sm text-faint">{fill(t.freeDays, { n: n(activity.inFreeDays) })}</p>
        </ChartCard>
        <ChartCard title={t.installsChart} aside={fill(t.in30, { n: n(month.installs) })} className="xl:col-span-2">
          <LineChart name={t.installsChart} {...dayChart(lang, days, 'installs', t.installsName)} />
        </ChartCard>
      </div>

      <Section title={t.phones} aside={t.phonesAside}>
        <div className="grid gap-3 md:grid-cols-2">
          <ChartCard title={t.platforms}>
            {platforms ? (
              <SplitBar
                label={t.platforms}
                parts={[
                  { label: 'iPhone', value: installs.ios30d, text: `${n(installs.ios30d)} · ${percent(installs.ios30d, platforms)}`, color: 'chart-1' },
                  { label: 'Android', value: installs.android30d, text: `${n(installs.android30d)} · ${percent(installs.android30d, platforms)}`, color: 'chart-2' },
                ]}
              />
            ) : (
              <p className="text-faint">{t.none}</p>
            )}
          </ChartCard>
          <ChartCard title={t.versions}>
            {installs.versions.length ? (
              <BarList rows={installs.versions.map((v) => ({ label: v.version === '?' ? d.common.unknown : v.version, value: v.installs, text: n(v.installs), note: percent(v.installs, platforms || installs.active30d) }))} />
            ) : (
              <p className="text-faint">{t.none}</p>
            )}
          </ChartCard>
        </div>
      </Section>

      {money ? (
        <Section title={t.money}>
          <div className="grid gap-3 xl:grid-cols-3">
            <div className="grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <StatTile label={t.income} value={formatGel(lang, money.income.monthMinor)}>
                <p className="text-sm text-faint">{fill(t.incomeNote, { n: n(money.income.monthOrders) })}</p>
              </StatTile>
              <StatTile label={t.renewing} value={n(money.subscriptions.renewing)}>
                <p className="text-sm text-faint">
                  {fill(t.due7, { n: n(money.subscriptions.due7d) })} · {t.canceled}: {n(money.subscriptions.canceled)}
                </p>
              </StatTile>
            </div>
            <ChartCard
              title={t.incomeChart}
              className="xl:col-span-2"
              aside={
                can(me, 'payments.view') ? (
                  <Link href="/payments" className={LINK}>
                    {incomeTotal(lang, money.income.months, t)}
                  </Link>
                ) : (
                  incomeTotal(lang, money.income.months, t)
                )
              }>
              <ColumnChart name={t.incomeChart} {...incomeChart(lang, money.income.months, t)} />
            </ChartCard>
          </div>
          <ChartCard title={t.proMembers} aside={[money.pro.given ? fill(t.proGiven, { n: n(money.pro.given) }) : '', money.pro.test ? fill(t.proTest, { n: n(money.pro.test) }) : ''].filter(Boolean).join(' · ') || undefined}>
            <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8">
              <p className="text-[40px] leading-none font-semibold tracking-tight [font-family:var(--font-number)]">{n(money.pro.members)}</p>
              <SplitBar
                label={t.proMembers}
                parts={[
                  { label: t.planMonthly, value: money.pro.monthly, text: n(money.pro.monthly), color: 'chart-deep' },
                  { label: t.planHalfYear, value: money.pro.halfYear, text: n(money.pro.halfYear), color: 'chart-1' },
                  { label: t.planYearly, value: money.pro.yearly, text: n(money.pro.yearly), color: 'chart-pale' },
                ]}
              />
            </div>
          </ChartCard>
          {money.income.testMonthMinor || money.subscriptions.test ? (
            <p className="text-sm text-faint">{fill(t.test, { amount: formatGel(lang, money.income.testMonthMinor), n: n(money.subscriptions.test) })}</p>
          ) : null}
        </Section>
      ) : null}

      {can(me, 'audit.view') ? (
        <p className="text-sm text-faint">
          {t.logHint}{' '}
          <Link href="/activity" className={LINK}>
            {t.logLink}
          </Link>
        </p>
      ) : null}
    </>
  );
}
