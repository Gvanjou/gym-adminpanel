import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Badge, Empty, Loading, PageHeader, Pager, Table, TableSkeleton } from '@/components/layout';
import { Status } from '@/components/people';
import { NoAccess } from '@/components/NoAccess';
import { FilterForm } from '@/features/FilterForm';
import { Cover } from '@/features/Cover';
import { EditButton, EditName, EditorProvider } from '@/features/EditDialog';
import { fill, type Dict, type Lang } from '@/i18n';
import { CONTENT_KINDS, EXERCISE_LIST_FILTERS, type AdminContentRow, type ContentKind, type ExerciseListFilter } from '@/lib/api/types';
import { contentRussianComplete } from '@/lib/contentForm';
import type { EditKind } from '@/lib/editor';
import { load, read } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.exercises.title };
}

type Search = { tab?: string; q?: string; show?: string; type?: string; level?: string; page?: string; edit?: string };
const TABS: readonly EditKind[] = ['exercise', ...CONTENT_KINDS];
type Query = { q: string; filter: ExerciseListFilter; pattern: string; level: number; page: number };

/** Only values this page offers reach the api; anything else in the address is ignored. */
function parse(sp: Search): Query {
  return {
    q: (sp.q ?? '').trim().slice(0, 100),
    filter: (EXERCISE_LIST_FILTERS as readonly string[]).includes(sp.show ?? '') ? (sp.show as ExerciseListFilter) : 'all',
    pattern: /^[a-z_]{1,40}$/.test(sp.type ?? '') ? sp.type! : '',
    level: /^[1-4]$/.test(sp.level ?? '') ? Number(sp.level) : 0,
    page: /^[1-9]\d{0,3}$/.test(sp.page ?? '') ? Number(sp.page) : 1,
  };
}

function href(q: Query, page: number): string {
  const p = new URLSearchParams();
  if (q.q) p.set('q', q.q);
  if (q.filter !== 'all') p.set('show', q.filter);
  if (q.pattern) p.set('type', q.pattern);
  if (q.level) p.set('level', String(q.level));
  if (page > 1) p.set('page', String(page));
  return `/exercises${p.size ? `?${p}` : ''}`;
}

const FILTER_LABEL: Record<ExerciseListFilter, keyof Dict['exercises']> = { all: 'all', draft: 'withDraft', edited: 'edited', ru: 'missingRu', novideo: 'noVideo', off: 'off' };
const SELECT = 'min-h-11 cursor-pointer rounded-xl border border-edge bg-surface px-3 text-text';

/**
 * Every exercise, a page at a time: the server searches and filters and sends one page of names, never
 * the exercises' whole text. The filters apply as you choose them; a row opens the exercise's editor.
 */
export default async function Exercises({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ lang, d }, sp] = await Promise.all([getI18n(), searchParams]);
  const t = d.exercises;
  const tab = TABS.find((k) => k === sp.tab) ?? 'exercise';
  const q = parse(sp);
  return (
    <EditorProvider d={d}>
      <PageHeader title={t.title} lead={t.lead} />
      <nav aria-label={d.content.kinds} className="-mt-2 flex gap-1 overflow-x-auto border-b border-hairline">
        {TABS.map((k) => (
          <Link
            key={k}
            href={k === 'exercise' ? '/exercises' : `/exercises?tab=${k}`}
            aria-current={k === tab ? 'page' : undefined}
            className="min-h-11 shrink-0 border-b-2 border-transparent px-3 pt-2.5 text-muted transition-colors hover:text-text aria-[current=page]:border-iris aria-[current=page]:text-text">
            {k === 'exercise' ? t.tabExercises : d.content.kind[k]}
          </Link>
        ))}
      </nav>
      {tab === 'exercise' ? <ExerciseTab q={q} lang={lang} d={d} /> : (
        <Suspense key={tab} fallback={<Loading label={d.common.loading}><TableSkeleton rows={8} /></Loading>}>
          <ContentRows kind={tab} lang={lang} d={d} />
        </Suspense>
      )}
    </EditorProvider>
  );
}

function ExerciseTab({ q, lang, d }: { q: Query; lang: Lang; d: Dict }) {
  const t = d.exercises;
  return (
      <FilterForm
        label={t.search}
        results={
          <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={10} /></Loading>}>
            <Rows q={q} lang={lang} d={d} />
          </Suspense>
        }>
        <label className="grid min-w-56 flex-1 gap-1.5 text-sm text-muted">
          {t.search}
          <input type="search" name="q" defaultValue={q.q} placeholder={t.searchHint} maxLength={100} autoComplete="off" className="min-h-11 rounded-xl border border-edge bg-surface px-3.5 text-base text-text placeholder:text-faint" />
        </label>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.filterStatus}
          <select name="show" defaultValue={q.filter} className={SELECT}>
            {EXERCISE_LIST_FILTERS.map((f) => (
              <option key={f} value={f === 'all' ? '' : f}>
                {t[FILTER_LABEL[f]] as string}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.type}
          <select name="type" defaultValue={q.pattern} className={SELECT}>
            <option value="">{t.allTypes}</option>
            {Object.entries(t.pattern).map(([p, name]) => (
              <option key={p} value={p}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm text-muted">
          {t.level}
          <select name="level" defaultValue={q.level ? String(q.level) : ''} className={SELECT}>
            <option value="">{t.allLevels}</option>
            {[1, 2, 3, 4].map((l) => (
              <option key={l} value={l}>
                {l}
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
  );
}

async function Rows({ q, lang, d }: { q: Query; lang: Lang; d: Dict }) {
  const t = d.exercises;
  const { data } = await load('content.view', (token) => read.exercises(token, q));
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const other = lang === 'ka' ? 'en' : 'ka';
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-faint" role="status">
          {fill(t.shown, { n: data.total, total: data.counts.all })}
          {q.filter !== 'all' ? ` · ${t[FILTER_LABEL[q.filter]] as string}` : ''}
        </p>
      </div>
      {data.exercises.length ? (
        <Table label={t.table} head={[t.colName, t.type, t.level, t.colStatus, '']}>
          {data.exercises.map((r) => (
            <tr key={r.id}>
              <td>
                <EditName kind="exercise" id={r.id}>
                  <Cover base={data.mediaBaseUrl} path={r.poster} />
                  <span className="min-w-0">
                    <span className="block truncate hover:text-iris">{r.name[lang]}</span>
                    <span className="block truncate text-sm text-faint">{r.name[other]}</span>
                  </span>
                </EditName>
              </td>
              <td className="text-muted">{(t.pattern as Record<string, string>)[r.pattern] ?? r.pattern}</td>
              <td>
                <span className="inline-flex items-center gap-1" aria-label={`${t.level} ${r.level}`}>
                  {[1, 2, 3, 4].map((l) => (
                    <span key={l} aria-hidden="true" className={`h-3.5 w-1.5 rounded-full ${l <= r.level ? 'bg-chart-1' : 'bg-elevated'}`} />
                  ))}
                </span>
              </td>
              <td>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
                  {r.draft ? <Badge tone="iris">{fill(t.badgeDraft, { name: r.draft.by })}</Badge> : null}
                  {r.edited ? <Badge>{t.badgeEdited}</Badge> : null}
                  {r.russian ? null : <Status tone="warn">{t.badgeRu}</Status>}
                  {r.active && r.media === 0 ? <Status tone="warn">{t.badgeNoVideo}</Status> : null}
                  {r.active ? null : <Badge tone="warn">{t.badgeOff}</Badge>}
                </span>
              </td>
              <td className="text-right">
                <EditButton kind="exercise" id={r.id} label={d.edit.button} />
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>{t.none}</Empty>
      )}
      <Pager page={data.page} pages={pages} href={(p) => href(q, p)} d={d.common} />
    </>
  );
}

/** What an item is, from the facts the catalog holds about it: "Warm-up · 60 s", a category, a body side. */
function about(t: Dict['content'], perSide: string, kind: ContentKind, meta: AdminContentRow['meta']): string {
  const word = (map: Record<string, string>, v: unknown) => (typeof v === 'string' ? (map[v] ?? v.replaceAll('_', ' ')) : '');
  if (kind === 'mobility') return [word(t.type, meta.type), typeof meta.seconds === 'number' ? fill(t.seconds, { n: meta.seconds }) : '', meta.perSide === true ? perSide : ''].filter(Boolean).join(' · ');
  if (kind === 'equipment') return word(t.category, meta.category);
  if (kind === 'muscle') return word(t.region, meta.region);
  return '';
}

/** Warm-ups and stretches, equipment, muscles or muscle groups: one kind's items, each with its Edit button. */
async function ContentRows({ kind, lang, d }: { kind: ContentKind; lang: Lang; d: Dict }) {
  const t = d.content;
  const { data } = await load('content.view', (token) => read.content(token, kind));
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const other = lang === 'ka' ? 'en' : 'ka';
  const described = kind !== 'muscle_group';
  const pictured = kind === 'mobility' || kind === 'equipment';
  return data.items.length ? (
    <Table label={t.kind[kind]} head={described ? [t.colName, t.colAbout, t.colStatus, ''] : [t.colName, t.colStatus, '']}>
      {data.items.map((item) => (
        <tr key={item.id}>
          <td>
            <EditName kind={kind} id={item.id}>
              {pictured ? <Cover base={data.mediaBaseUrl} path={item.cover} /> : null}
              <span className="min-w-0">
                <span className="block truncate hover:text-iris">{item.text.name[lang]}</span>
                <span className="block truncate text-sm text-faint">{item.text.name[other]}</span>
              </span>
            </EditName>
          </td>
          {described ? <td className="text-muted">{about(t, d.editor.perSide, kind, item.meta)}</td> : null}
          <td>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
              {item.edited ? <Badge>{d.exercises.badgeEdited}</Badge> : null}
              {contentRussianComplete(item.text) ? null : <Status tone="warn">{d.exercises.badgeRu}</Status>}
              {pictured && item.active && item.media === 0 ? <Status tone="warn">{d.exercises.badgeNoVideo}</Status> : null}
              {item.active ? null : <Badge tone="warn">{d.exercises.badgeOff}</Badge>}
            </span>
          </td>
          <td className="text-right">
            <EditButton kind={kind} id={item.id} label={d.edit.button} />
          </td>
        </tr>
      ))}
    </Table>
  ) : (
    <Empty>{d.exercises.none}</Empty>
  );
}

