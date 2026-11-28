import { ArrowLeft, Clock, Hash, History } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { Loading, Section, Skeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { LogMark, ResolveButton, SourceChip } from '@/features/logs';
import { fill, formatCount, formatDateTime, formatRelative, type Dict, type Lang } from '@/i18n';
import type { AdminLogGroup } from '@/lib/api/types';
import { load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.logs.title };
}

/** One problem: what and where, how often, and its latest occurrences with their stacks. */
export default async function LogProblem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9]{1,15}$/.test(id)) notFound();
  const { lang, d } = await getI18n();
  return (
    <>
      <Link href="/logs" className="inline-flex min-h-9 items-center gap-2 justify-self-start text-sm text-muted hover:text-text">
        <ArrowLeft aria-hidden="true" size={16} />
        {d.logs.back}
      </Link>
      <Suspense
        fallback={
          <Loading label={d.common.loading}>
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </Loading>
        }>
        <Body id={id} lang={lang} d={d} />
      </Suspense>
    </>
  );
}

async function Body({ id, lang, d }: { id: string; lang: Lang; d: Dict }) {
  const t = d.logs;
  const { data: g } = await load('system.view', (token) => read.logGroup(token, id));
  if (!g) return <NoAccess text={d.error.noAccess} />;
  const now = await requestNow();
  const fixed = g.resolvedAt !== null;
  return (
    <>
      <header className="panel relative grid gap-5 overflow-hidden p-5 sm:p-6">
        {/* A wash of the problem's colour along the top edge: orange while an error is open. */}
        <span aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 h-px ${fixed ? 'bg-iris/50' : g.level === 'error' ? 'bg-danger/70' : 'bg-muted/40'}`} />
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 gap-4">
            <LogMark level={g.level} fixed={fixed} />
            <div className="grid min-w-0 gap-2">
              <h1 className="font-mono text-xl font-medium break-all sm:text-2xl">{g.code}</h1>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <SourceChip source={g.source} label={t.sources[g.source]} />
                <span className="rounded-full bg-elevated px-2.5 py-0.5 text-xs text-muted">{t.levels[g.level]}</span>
                <span className="font-mono text-xs break-all text-faint">{g.place}</span>
              </p>
            </div>
          </div>
          <ResolveButton id={g.id} fixed={fixed} labels={t} />
        </div>
        {g.message ? <p className="max-w-[90ch] rounded-xl bg-ground/60 p-4 font-mono text-sm break-words text-muted">{g.message}</p> : null}
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Fact icon={Hash} term={t.count} value={formatCount(lang, g.count)} />
          <Fact icon={History} term={t.firstSeen} value={formatRelative(lang, g.firstAt, now)} title={formatDateTime(lang, g.firstAt)} />
          <Fact icon={Clock} term={t.lastSeen} value={formatRelative(lang, g.lastAt, now)} title={formatDateTime(lang, g.lastAt)} />
        </dl>
        {fixed && g.resolvedAt ? <p className="text-sm text-iris">{fill(t.fixedBy, { name: g.resolvedBy ?? '—', date: formatDateTime(lang, g.resolvedAt) })}</p> : null}
      </header>

      <Section title={t.occurrences} aside={fill(t.occurrencesNote, { n: 20 })}>
        <ol className="stagger relative grid gap-3 border-l border-hairline pl-5">
          {g.events.map((e, i) => (
            <Occurrence key={i} e={e} lang={lang} t={t} now={now} />
          ))}
        </ol>
      </Section>
    </>
  );
}

function Fact({ icon: Icon, term, value, title }: { icon: typeof Hash; term: string; value: string; title?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-elevated/60 px-4 py-3">
      <Icon aria-hidden="true" size={18} className="shrink-0 text-faint" />
      <div className="min-w-0">
        <dt className="text-xs text-faint">{term}</dt>
        <dd className="num truncate text-lg" title={title}>
          {value}
        </dd>
      </div>
    </div>
  );
}

const DETAIL_KEYS = ['appVersion', 'platform', 'status', 'fatal'] as const;

function Occurrence({ e, lang, t, now }: { e: AdminLogGroup['events'][number]; lang: Lang; t: Dict['logs']; now: number }) {
  const stack = typeof e.detail.stack === 'string' ? e.detail.stack : null;
  const facts = DETAIL_KEYS.filter((k) => e.detail[k] !== undefined && e.detail[k] !== null && e.detail[k] !== false);
  return (
    <li className="relative min-w-0">
      <span aria-hidden="true" className="absolute top-4 -left-[25px] size-2 rounded-full bg-edge ring-4 ring-ground" />
      <div className="panel grid min-w-0 gap-3 p-4">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-medium">{formatRelative(lang, e.at, now)}</span>
          <span className="text-faint">{formatDateTime(lang, e.at)}</span>
          {facts.map((k) => (
            <span key={k} className={`rounded-full px-2.5 py-0.5 text-xs ${k === 'fatal' ? 'bg-danger/15 text-danger' : 'bg-elevated text-muted'}`}>
              {k === 'fatal' ? t.fatal : `${t.detail[k]}: ${String(e.detail[k])}`}
            </span>
          ))}
        </p>
        {stack ? (
          <details className="group min-w-0" open={false}>
            <summary className="cursor-pointer text-sm text-muted select-none hover:text-text">{t.stack}</summary>
            <pre className="mt-2 max-h-80 overflow-auto rounded-xl bg-ground p-4 font-mono text-xs leading-relaxed text-muted">{stack}</pre>
          </details>
        ) : null}
      </div>
    </li>
  );
}
