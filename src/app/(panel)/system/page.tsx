import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Meter, StatTile } from '@/components/figures';
import { Empty, Loading, PageHeader, Section, StatGrid, Table, TableSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Status } from '@/components/people';
import { fill, formatCount, formatDateTime, formatRelative, type Dict, type Lang } from '@/i18n';
import { load, read } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.ops.system.title };
}

/** The server's background jobs, its switches as it reads them now, and payment notifications that failed. */
export default async function System() {
  const { lang, d } = await getI18n();
  return (
    <>
      <PageHeader title={d.ops.system.title} lead={d.ops.system.lead} />
      <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={8} /></Loading>}>
        <Body lang={lang} d={d} />
      </Suspense>
    </>
  );
}

const SCOPES = ['training', 'food', 'app', 'out_of_scope', 'unsafe', 'hard_stop'] as const;

/** AI spend is cents a day: two decimals, three below a cent. */
const usd = (lang: Lang, v: number) => `$${new Intl.NumberFormat(lang === 'ka' ? 'ka-GE' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: v > 0 && v < 0.01 ? 3 : 2 }).format(v)}`;

async function Body({ lang, d }: { lang: Lang; d: Dict }) {
  const t = d.ops.system;
  const { data } = await load('system.view', read.system);
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const now = Date.parse(data.serverNow);
  return (
    <>
      <Section title={t.switches}>
        <ul className="flex flex-wrap gap-2">
          {Object.entries(data.switches).map(([k, on]) => (
            <li key={k} className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-sm ${on ? 'bg-iris-soft text-text' : 'bg-elevated text-muted'}`}>
              <span aria-hidden="true" className={`size-1.5 rounded-full ${on ? 'bg-iris' : 'bg-faint'}`} />
              {t.switch[k as keyof typeof t.switch] ?? k}
              <span className="text-faint">· {on ? d.ops.settings.on : d.ops.settings.off}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t.ai.title} aside={t.ai.aside}>
        <StatGrid>
          <StatTile label={t.ai.today} value={usd(lang, data.ai.todayUsd)}>
            <Meter value={data.ai.dailyStopUsd > 0 ? data.ai.todayUsd / data.ai.dailyStopUsd : 1} label={fill(t.ai.ofStop, { stop: usd(lang, data.ai.dailyStopUsd) })} />
            <p className="text-sm text-faint">{fill(t.ai.ofStop, { stop: usd(lang, data.ai.dailyStopUsd) })}</p>
          </StatTile>
          <StatTile label={t.ai.month} value={usd(lang, data.ai.monthUsd)} />
          <StatTile label={t.ai.members} value={formatCount(lang, data.ai.members30d)} />
          <StatTile label={t.ai.strikes} value={formatCount(lang, data.ai.strikes7d)} />
        </StatGrid>
        <ul className="mt-4 flex flex-wrap gap-2">
          {SCOPES.map((scope) => (
            <li key={scope} className="inline-flex min-h-9 items-center gap-2 rounded-full bg-elevated px-3 text-sm text-muted">
              {t.ai.scope[scope]}
              <span className="num text-text">{formatCount(lang, data.ai.scopes30d[scope] ?? 0)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t.jobs}>
        <Table label={t.jobs} head={[t.colJob, t.colSchedule, t.colLast, t.colResult, t.colWeek]}>
          {data.jobs.map((j) => {
            const result = !j.active ? t.off : !j.lastStart ? t.never : j.lastStatus === 'succeeded' ? t.ok : j.lastStatus === 'failed' ? t.failed : t.running;
            const tone = !j.active || !j.lastStart ? 'neutral' : j.lastStatus === 'failed' ? 'warn' : 'iris';
            return (
              <tr key={j.name}>
                <td>
                  <p>{t.job[j.name as keyof typeof t.job] ?? j.name}</p>
                  <p className="font-mono text-xs text-faint">{j.name}</p>
                </td>
                <td className="font-mono text-sm whitespace-nowrap text-muted">{j.schedule}</td>
                <td className="whitespace-nowrap text-muted" title={j.lastStart ? formatDateTime(lang, j.lastStart) : undefined}>
                  {j.lastStart ? formatRelative(lang, j.lastStart, now) : '—'}
                </td>
                <td>
                  <Status tone={tone}>{result}</Status>
                  {j.lastStatus === 'failed' && j.lastMessage ? <p className="mt-1 max-w-[40ch] truncate text-xs text-faint" title={j.lastMessage}>{j.lastMessage}</p> : null}
                </td>
                <td className={`text-sm whitespace-nowrap ${j.failed7d ? 'text-danger' : 'text-muted'}`}>{fill(t.week, { runs: j.runs7d, failed: j.failed7d })}</td>
              </tr>
            );
          })}
        </Table>
      </Section>

      <Section title={t.webhooks}>
        {data.webhooks.length ? (
          <Table label={t.webhooks} head={[t.colProvider, t.colReceived, t.colAttempts, t.colError]}>
            {data.webhooks.map((w, i) => (
              <tr key={i}>
                <td>
                  {w.provider}
                  {w.type ? <span className="text-sm text-faint"> · {w.type}</span> : null}
                </td>
                <td className="whitespace-nowrap text-muted">{formatDateTime(lang, w.receivedAt)}</td>
                <td className="num">{w.attempts}</td>
                <td className="max-w-[40ch] truncate text-sm text-danger" title={w.error ?? undefined}>
                  {w.error ?? t.notProcessed}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>{fill(t.webhooksNone, { n: data.webhooks30d })}</Empty>
        )}
      </Section>
    </>
  );
}
