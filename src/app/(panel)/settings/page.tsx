import { Activity, Clock, PencilLine } from 'lucide-react';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Loading, PageHeader, Skeleton, TilesSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { SwitchCard, ValueRow } from '@/features/settings';
import { fill, formatDateTime, formatRelative, type Dict, type Lang } from '@/i18n';
import type { AdminSetting, SettingGroup } from '@/lib/api/types';
import { SETTING_ICONS } from '@/lib/settingIcons';
import { LATEST_FOR } from '@/lib/settingsGuard';
import { load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.ops.settings.title };
}

const VALUE_GROUPS: readonly Exclude<SettingGroup, 'switches'>[] = ['trial', 'coach', 'versions', 'links', 'payments'];

/** The app's switches and values (owner): each overrides the server's environment until reset. */
export default async function Settings() {
  const { lang, d } = await getI18n();
  return (
    <>
      <PageHeader title={d.ops.settings.title} />
      <Suspense
        fallback={
          <Loading label={d.common.loading}>
            <Skeleton className="h-36 w-full rounded-2xl" />
            <TilesSkeleton count={6} />
          </Loading>
        }>
        <Body lang={lang} d={d} />
      </Suspense>
    </>
  );
}

function GroupHeading({ title, hint, count }: { title: string; hint: string; count: number }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div className="grid gap-1">
        <h2 className="text-lg font-medium">{title}</h2>
        <p className="text-sm text-faint">{hint}</p>
      </div>
      <span className="num text-sm text-faint">{count}</span>
    </div>
  );
}

async function Body({ lang, d }: { lang: Lang; d: Dict }) {
  const t = d.ops.settings;
  const { data } = await load('settings.manage', read.settings);
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const now = await requestNow();
  const words = (s: AdminSetting) => t.names[s.name as keyof typeof t.names];
  const by = (s: AdminSetting) => (s.updatedBy && s.updatedAt ? fill(t.by, { name: s.updatedBy, date: formatDateTime(lang, s.updatedAt) }) : null);
  const latestFor = (name: string) => (name in LATEST_FOR ? (data.settings.find((s) => s.name === LATEST_FOR[name])?.effective || null) : null);
  const switches = data.settings.filter((s) => s.group === 'switches');
  const on = switches.filter((s) => s.effective === 'true');
  const here = data.settings.filter((s) => s.source === 'panel');
  const latest = here.filter((s) => s.updatedAt).sort((a, b) => Date.parse(b.updatedAt!) - Date.parse(a.updatedAt!))[0];

  return (
    <>
      <p className="-mt-4 max-w-[75ch] text-muted">{fill(t.lead, { sec: data.appliesWithinSec })}</p>

      {/* What is live: every switch as a lit or unlit mark, and what the panel has changed. */}
      <section aria-label={t.live} className="panel relative isolate grid gap-6 overflow-hidden p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <span aria-hidden="true" className="pointer-events-none absolute -top-32 right-0 -z-10 h-72 w-[60%] bg-[radial-gradient(ellipse_at_top,var(--color-iris-glow),transparent_70%)]" />
        <div className="grid min-w-0 gap-4">
          <p className="flex items-center gap-2 text-sm text-muted">
            <span aria-hidden="true" className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-iris/60 [animation-duration:2.2s] motion-reduce:hidden" />
              <span className="relative size-2 rounded-full bg-iris" />
            </span>
            {t.live}
          </p>
          <p className="text-2xl font-medium tracking-tight sm:text-3xl">{fill(t.switchesOn, { on: on.length, total: switches.length })}</p>
          <ul className="flex flex-wrap gap-2">
            {switches.map((s) => {
              const Icon = SETTING_ICONS[s.name] ?? Activity;
              const lit = s.effective === 'true';
              return (
                <li
                  key={s.name}
                  title={`${words(s)?.label ?? s.name}: ${lit ? t.on : t.off}`}
                  className={`inline-flex h-9 items-center gap-2 rounded-full pr-3.5 pl-2.5 text-sm ${lit ? 'bg-iris-soft text-text' : 'bg-elevated/60 text-faint'}`}>
                  <Icon aria-hidden="true" size={15} className={lit ? 'text-iris' : 'opacity-60'} />
                  {words(s)?.label ?? s.name}
                  <span className="sr-only">: {lit ? t.on : t.off}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <dl className="grid grid-cols-2 gap-3 lg:w-80 lg:grid-cols-1">
          <div className="flex items-center gap-3 rounded-xl bg-elevated/70 px-4 py-3">
            <PencilLine aria-hidden="true" size={18} className="shrink-0 text-faint" />
            <div className="min-w-0">
              <dt className="text-xs text-faint">{t.changedHere}</dt>
              <dd className="num text-xl">{here.length}</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-elevated/70 px-4 py-3">
            <Clock aria-hidden="true" size={18} className="shrink-0 text-faint" />
            <div className="min-w-0">
              <dt className="text-xs text-faint">{t.lastChange}</dt>
              <dd className="truncate text-sm" title={latest?.updatedAt ? formatDateTime(lang, latest.updatedAt) : undefined}>
                {latest?.updatedAt ? `${words(latest)?.label ?? latest.name} · ${formatRelative(lang, latest.updatedAt, now)}` : t.nothingChanged}
              </dd>
            </div>
          </div>
        </dl>
      </section>

      <section className="grid gap-4">
        <GroupHeading title={t.groups.switches} hint={t.groupHints.switches} count={switches.length} />
        <ul className="stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {switches.map((s) => (
            <SwitchCard key={`${s.name}:${s.effective}:${s.source}`} setting={s} label={words(s)?.label ?? s.name} hint={words(s)?.hint ?? ''} by={by(s)} keep={d.staff.keep} d={t} />
          ))}
        </ul>
      </section>

      {VALUE_GROUPS.map((group) => {
        const rows = data.settings.filter((s) => s.group === group);
        return rows.length ? (
          <section key={group} className="grid gap-4">
            <GroupHeading title={t.groups[group]} hint={t.groupHints[group]} count={rows.length} />
            <ul className="panel">
              {rows.map((s) => (
                // A saved or reset value starts the row afresh, so its box shows what is used now.
                <ValueRow
                  key={`${s.name}:${s.effective}:${s.source}`}
                  setting={s}
                  label={words(s)?.label ?? s.name}
                  hint={words(s)?.hint ?? ''}
                  by={by(s)}
                  keep={d.staff.keep}
                  latest={latestFor(s.name)}
                  d={t}
                />
              ))}
            </ul>
          </section>
        ) : null;
      })}
    </>
  );
}
