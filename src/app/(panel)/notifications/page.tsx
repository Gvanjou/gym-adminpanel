import { BellRing, CircleAlert, Hourglass } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { StackedColumnChart } from '@/components/charts';
import { ChartCard, StatTile } from '@/components/figures';
import { ChartSkeleton, Empty, Loading, PageHeader, Section, StatGrid, Table, TilesSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Status } from '@/components/people';
import { Notice } from '@/components/ui';
import { dayKey, formatCount, formatDateTime, type Dict, type Lang } from '@/i18n';
import { compact, niceTicks } from '@/lib/chart';
import { dayLabel, dayShort } from '@/lib/chartData';
import { load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.ops.push.title };
}

const KINDS = ['comeback', 'new_program'] as const;

/** The pushes the server sent in the last 30 days: per kind, day by day, and the latest ones. */
export default async function Notifications() {
  const { lang, d } = await getI18n();
  return (
    <>
      <PageHeader title={d.ops.push.title} lead={d.ops.push.lead} />
      <Suspense
        fallback={
          <Loading label={d.common.loading}>
            <TilesSkeleton count={3} />
            <ChartSkeleton />
          </Loading>
        }>
        <Body lang={lang} d={d} />
      </Suspense>
    </>
  );
}

async function Body({ lang, d }: { lang: Lang; d: Dict }) {
  const t = d.ops.push;
  const { me, data } = await load('dashboard.usage', read.push);
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const now = await requestNow();
  const n = (v: number) => formatCount(lang, v);
  const total = (key: 'sent' | 'failed' | 'claimed') => Object.values(data.byKind).reduce((s, k) => s + k[key], 0);

  // Every one of the last 30 days, oldest first, with each kind's sent count.
  const days = Array.from({ length: 30 }, (_, i) => dayKey(new Date(now - (29 - i) * 86_400_000).toISOString()));
  const sentOn = (day: string, kind: string) => data.byDay.find((r) => r.day === day && r.kind === kind)?.sent ?? 0;
  const ticks = niceTicks(Math.max(0, ...days.map((day) => KINDS.reduce((s, k) => s + sentOn(day, k), 0))));
  const points = days.map((day) => {
    const parts = KINDS.map((k) => sentOn(day, k));
    return {
      label: dayLabel(lang, day),
      short: dayShort(lang, day),
      value: parts.reduce((a, b) => a + b, 0),
      parts,
      rows: KINDS.map((k, i) => ({ text: n(parts[i]), name: t.kinds[k] })),
    };
  });

  return (
    <>
      {data.enabled ? null : (
        <Notice>
          {t.off}{' '}
          {me.permissions.includes('settings.manage') ? (
            <Link href="/settings" className="text-iris underline underline-offset-2">
              {t.settingsLink}
            </Link>
          ) : null}
        </Notice>
      )}
      <StatGrid>
        <StatTile label={t.sent} value={n(total('sent'))} icon={BellRing}>
          <p className="text-sm text-faint">{KINDS.map((k) => `${t.kinds[k]} ${n(data.byKind[k]?.sent ?? 0)}`).join(' · ')}</p>
        </StatTile>
        <StatTile label={t.failed} value={n(total('failed'))} icon={CircleAlert} />
        <StatTile label={t.waiting} value={n(total('claimed'))} icon={Hourglass} />
      </StatGrid>
      <ChartCard title={t.chart}>
        <StackedColumnChart
          name={t.chart}
          points={points}
          ticks={ticks.map((v) => ({ value: v, text: compact(v) }))}
          series={[
            { label: t.kinds.comeback, color: 'var(--color-chart-1)' },
            { label: t.kinds.new_program, color: 'var(--color-chart-pale)' },
          ]}
        />
      </ChartCard>
      <Section title={t.latest}>
        {data.latest.length ? (
          <Table label={t.latest} head={[t.colWhen, t.colKind, t.colStatus, t.colPhone]}>
            {data.latest.map((r, i) => (
              <tr key={i}>
                <td className="whitespace-nowrap text-muted">{formatDateTime(lang, r.sentAt)}</td>
                <td>{t.kinds[r.kind as keyof typeof t.kinds] ?? r.kind}</td>
                <td>
                  <Status tone={r.status === 'sent' ? 'iris' : r.status === 'claimed' ? 'neutral' : 'warn'}>{t.status[r.status as keyof typeof t.status] ?? r.status}</Status>
                </td>
                <td className="text-muted">{r.platform === 'ios' ? 'iPhone' : r.platform === 'android' ? 'Android' : r.platform}</td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>{t.none}</Empty>
        )}
      </Section>
    </>
  );
}
