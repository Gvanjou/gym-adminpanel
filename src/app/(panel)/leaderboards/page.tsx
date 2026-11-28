import { TrendingUp } from 'lucide-react';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Empty, Loading, PageHeader, Section, Table, TableSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Avatar } from '@/components/people';
import { Notice } from '@/components/ui';
import { FlagActions, RemoveParticipant } from '@/features/BoardActions';
import { fill, formatCount, formatRelative, type Dict, type Lang } from '@/i18n';
import { load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.ops.boards.title };
}

/** Leaderboard moderation: held results to approve or remove, and the participants (pseudonyms only). */
export default async function Leaderboards() {
  const { lang, d } = await getI18n();
  return (
    <>
      <PageHeader title={d.ops.boards.title} lead={d.ops.boards.lead} />
      <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={6} /></Loading>}>
        <Body lang={lang} d={d} />
      </Suspense>
    </>
  );
}

async function Body({ lang, d }: { lang: Lang; d: Dict }) {
  const t = d.ops.boards;
  const { data } = await load('community.manage', read.leaderboards);
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const now = await requestNow();
  const kg = (n: number) => new Intl.NumberFormat(lang === 'ka' ? 'ka-GE' : 'en-GB', { maximumFractionDigits: 2 }).format(n);
  const city = (c: string | null) => (c ? (t.cities[c as keyof typeof t.cities] ?? c) : '—');
  return (
    <>
      {data.enabled ? null : <Notice>{t.off}</Notice>}
      <Section title={`${t.held} · ${formatCount(lang, data.flags.length)}`}>
        {data.flags.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {data.flags.map((f) => {
              const jump = f.previousBest > 0 ? Math.round((f.weight / f.previousBest - 1) * 100) : null;
              return (
                <li key={f.id} className="panel grid gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={f.pseudonym.replace('_', ' ')} />
                    <div className="grid min-w-0 flex-1 gap-0.5">
                      <p className="truncate font-medium">{f.pseudonym}</p>
                      <p className="text-sm text-faint">
                        {city(f.city)} · {formatRelative(lang, f.achievedAt, now)}
                      </p>
                    </div>
                    {jump !== null ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-danger/10 px-2 py-0.5 text-sm text-danger">
                        <TrendingUp aria-hidden="true" size={14} />
                        {fill(t.jump, { n: jump })}
                      </span>
                    ) : null}
                  </div>
                  <div className="grid gap-0.5">
                    <p className="text-muted">{f.exerciseName?.[lang] ?? f.exerciseId.replaceAll('_', ' ')}</p>
                    <p className="text-2xl font-semibold tracking-tight [font-family:var(--font-number)]">{fill(t.result, { weight: kg(f.weight), reps: f.reps })}</p>
                    <p className="text-sm text-faint">{f.previousBest > 0 ? fill(t.before, { weight: kg(f.previousBest) }) : t.firstResult}</p>
                  </div>
                  <FlagActions id={f.id} d={t} />
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>{t.heldNone}</Empty>
        )}
      </Section>

      <Section title={`${t.people} · ${formatCount(lang, data.participants.length)}`}>
        {data.participants.length ? (
          <Table label={t.people} head={[t.colName, t.colCity, t.colResults, t.colHeld, t.colLast, '']}>
            {data.participants.map((p) => (
              <tr key={p.deviceId}>
                <td>
                  <span className="flex items-center gap-3">
                    <Avatar name={p.pseudonym.replace('_', ' ')} />
                    <span className="truncate">{p.pseudonym}</span>
                  </span>
                </td>
                <td className="text-muted">{city(p.city)}</td>
                <td className="num">{p.results}</td>
                <td className={`num ${p.held ? 'text-danger' : 'text-faint'}`}>{p.held}</td>
                <td className="whitespace-nowrap text-muted">{p.lastResultAt ? formatRelative(lang, p.lastResultAt, now) : '—'}</td>
                <td className="text-right">
                  <RemoveParticipant deviceId={p.deviceId} keep={d.staff.keep} d={t} />
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>{t.peopleNone}</Empty>
        )}
      </Section>
    </>
  );
}
