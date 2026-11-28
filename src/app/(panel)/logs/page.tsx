import { Bug, CalendarDays, CircleAlert, Database, Smartphone } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { StackedColumnChart } from '@/components/charts';
import { ChartCard, Meter, StatTile } from '@/components/figures';
import { ChartSkeleton, Empty, Loading, PageHeader, Pager, Section, StatGrid, TableSkeleton, TilesSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { FilterForm } from '@/features/FilterForm';
import { LogMark, SourceChip } from '@/features/logs';
import { dayKey, fill, formatCount, formatDateTime, formatRelative, type Dict, type Lang } from '@/i18n';
import type { LogGroup, LogLevel, LogSource, LogState } from '@/lib/api/types';
import { compact, niceTicks, sumDays } from '@/lib/chart';
import { dayLabel, dayShort } from '@/lib/chartData';
import { all, load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.logs.title };
}

const FIELD = 'min-h-11 rounded-xl border border-edge bg-surface px-3.5 text-base text-text placeholder:text-faint focus:border-text';
const SOURCES: readonly LogSource[] = ['api', 'job', 'app'];
const LEVELS: readonly LogLevel[] = ['error', 'warning'];
const STATES: readonly LogState[] = ['open', 'fixed', 'all'];
const COLORS: Record<LogSource, string> = { api: 'var(--color-chart-1)', job: 'var(--color-chart-pale)', app: 'var(--color-chart-2)' };

type Query = { q: string; source?: LogSource; level?: LogLevel; state: LogState; page: number };

const pick = <T extends string>(v: string | undefined, allowed: readonly T[]) => (allowed as readonly string[]).includes(v ?? '') ? (v as T) : undefined;

function href(q: Query, page: number): string {
  const p = new URLSearchParams();
  if (q.q) p.set('q', q.q);
  if (q.source) p.set('source', q.source);
  if (q.level) p.set('level', q.level);
  if (q.state !== 'open') p.set('state', q.state);
  if (page > 1) p.set('page', String(page));
  return `/logs${p.size ? `?${p}` : ''}`;
}

/** Errors and warnings from every source, grouped; the summary and the list stream in apart. */
export default async function Logs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { lang, d } = await getI18n();
  const t = d.logs;
  const q: Query = {
    q: (sp.q ?? '').slice(0, 80),
    source: pick(sp.source, SOURCES),
    level: pick(sp.level, LEVELS),
    state: pick(sp.state, STATES) ?? 'open',
    page: Math.max(1, Number(sp.page) || 1),
  };
  return (
    <>
      <PageHeader title={t.title} lead={t.lead} />
      <Suspense
        fallback={
          <Loading label={d.common.loading}>
            <TilesSkeleton count={4} />
            <ChartSkeleton />
          </Loading>
        }>
        <Summary lang={lang} d={d} />
      </Suspense>
      <Section title={t.table}>
        <FilterForm
          label={t.search}
          results={
            <Suspense key={href(q, q.page)} fallback={<Loading label={d.common.loading}><TableSkeleton rows={8} /></Loading>}>
              <Rows q={q} lang={lang} d={d} />
            </Suspense>
          }>
          <label className="grid min-w-56 flex-1 gap-1.5 text-sm text-muted">
            {t.search}
            <input type="search" name="q" defaultValue={q.q} placeholder={t.searchHint} maxLength={80} autoComplete="off" className={FIELD} />
          </label>
          <label className="grid gap-1.5 text-sm text-muted">
            {t.source}
            <select name="source" defaultValue={q.source ?? ''} className={`${FIELD} cursor-pointer`}>
              <option value="">{t.any}</option>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {t.sources[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm text-muted">
            {t.level}
            <select name="level" defaultValue={q.level ?? ''} className={`${FIELD} cursor-pointer`}>
              <option value="">{t.any}</option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {t.levels[l]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm text-muted">
            {t.state}
            <select name="state" defaultValue={q.state === 'open' ? '' : q.state} className={`${FIELD} cursor-pointer`}>
              {STATES.map((s) => (
                <option key={s} value={s === 'open' ? '' : s}>
                  {t.states[s]}
                </option>
              ))}
            </select>
          </label>
        </FilterForm>
      </Section>
    </>
  );
}

async function Summary({ lang, d }: { lang: Lang; d: Dict }) {
  const t = d.logs;
  const { data } = await load('system.view', (token) => all(read.logSummary(token), read.logs(token, { state: 'open', page: 1 })));
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const [s, open] = data;
  const now = await requestNow();

  // 30 Tbilisi days, oldest first, each split by source.
  const days = Array.from({ length: 30 }, (_, i) => dayKey(new Date(now - (29 - i) * 86_400_000).toISOString()));
  const count = (day: string, source: LogSource) => s.days.filter((r) => r.day === day && r.source === source).reduce((n, r) => n + r.count, 0);
  const rows = days.map((day) => ({ day, api: count(day, 'api'), job: count(day, 'job'), app: count(day, 'app') }));
  const totals = rows.map((r) => ({ total: r.api + r.job + r.app, app: r.app }));
  const top = Math.max(1, ...totals.map((r) => r.total));
  const ticks = niceTicks(top);
  const points = rows.map((r) => ({
    label: dayLabel(lang, r.day),
    short: dayShort(lang, r.day),
    value: r.api + r.job + r.app,
    parts: [r.api, r.job, r.app],
    rows: SOURCES.map((src) => ({ text: formatCount(lang, r[src]), name: t.sources[src] })),
  }));
  const kb = s.bytes / 1024;
  const space = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(kb))} KB`;

  return (
    <>
      <StatGrid>
        <StatTile label={t.open} value={formatCount(lang, open.open)} icon={CircleAlert}>
          {open.groups[0] ? (
            <p className="truncate text-sm text-faint">
              {t.lastSeen}: {formatRelative(lang, open.groups[0].lastAt, now)}
            </p>
          ) : null}
        </StatTile>
        <StatTile label={t.today} value={formatCount(lang, totals.at(-1)?.total ?? 0)} icon={CalendarDays} />
        <StatTile label={t.appWeek} value={formatCount(lang, sumDays(totals, 'app', 7))} icon={Smartphone} />
        <StatTile label={t.space} value={space} icon={Database}>
          <Meter value={Math.min(1, s.groups / s.keep.maxGroups)} label={fill(t.spaceNote, { groups: formatCount(lang, s.groups), events: formatCount(lang, s.events) })} />
          <p className="text-sm text-faint">{fill(t.spaceNote, { groups: formatCount(lang, s.groups), events: formatCount(lang, s.events) })}</p>
        </StatTile>
      </StatGrid>
      <ChartCard title={t.chart}>
        <StackedColumnChart
          name={t.chart}
          points={points}
          ticks={ticks.map((v) => ({ value: v, text: compact(v) }))}
          series={SOURCES.map((src) => ({ label: t.sources[src], color: COLORS[src] }))}
        />
        <p className="mt-3 max-w-[80ch] text-sm text-faint">{fill(t.keep, s.keep)}</p>
      </ChartCard>
    </>
  );
}

async function Rows({ q, lang, d }: { q: Query; lang: Lang; d: Dict }) {
  const t = d.logs;
  const { data } = await load('system.view', (token) => read.logs(token, { source: q.source, level: q.level, state: q.state, q: q.q || undefined, page: q.page }));
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const now = await requestNow();
  if (!data.groups.length) {
    return (
      <Empty>
        <span className="inline-flex items-center gap-2">
          <Bug aria-hidden="true" size={18} className="text-faint" />
          {q.state === 'open' && !q.q && !q.source && !q.level ? (data.total || data.open ? t.noneOpen : t.none) : t.noneOpen}
        </span>
      </Empty>
    );
  }
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  return (
    <div className="grid gap-3">
      <p className="text-sm text-faint">{fill(t.found, { n: formatCount(lang, data.total) })}</p>
      <ul className="stagger grid gap-2">
        {data.groups.map((g) => (
          <Row key={g.id} g={g} lang={lang} t={t} now={now} />
        ))}
      </ul>
      <Pager page={data.page} pages={pages} href={(p) => href(q, p)} d={d.common} />
    </div>
  );
}

function Row({ g, lang, t, now }: { g: LogGroup; lang: Lang; t: Dict['logs']; now: number }) {
  return (
    <li>
      <Link
        href={`/logs/${g.id}`}
        className="panel group relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 overflow-hidden p-4 transition-colors hover:bg-elevated sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <LogMark level={g.level} fixed={g.resolvedAt !== null} />
        <div className="grid min-w-0 gap-1.5">
          <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate font-mono text-[15px] font-medium">{g.code}</span>
            <SourceChip source={g.source} label={t.sources[g.source]} />
            <span className="truncate font-mono text-xs text-faint">{g.place}</span>
          </p>
          {g.message ? <p className="line-clamp-2 text-sm break-words text-muted">{g.message}</p> : null}
        </div>
        <div className="col-start-2 flex flex-wrap items-baseline gap-x-3 text-sm text-faint sm:col-start-3 sm:row-start-1 sm:grid sm:justify-items-end sm:gap-0.5">
          <span className="num text-lg text-text">{fill(t.times, { n: compact(g.count) })}</span>
          <span title={formatDateTime(lang, g.lastAt)}>{formatRelative(lang, g.lastAt, now)}</span>
          {g.last24h ? <span className="text-xs text-iris">{fill(t.in24h, { n: g.last24h })}</span> : null}
        </div>
      </Link>
    </li>
  );
}
