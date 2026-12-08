import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Loading, PageHeader, Skeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { CoachInstructionsForm, CoachInstructionsVersionRow } from '@/features/CoachInstructionsForm';
import { formatDateTime, type Dict, type Lang } from '@/i18n';
import { load, read } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.coachInstructions.title };
}

/** The founder's coach instructions (owner only; plan/62 U4, Legal 16 §5): the live text, the editor and every version. */
export default async function CoachInstructions() {
  const { lang, d } = await getI18n();
  return (
    <>
      <PageHeader title={d.coachInstructions.title} />
      <Suspense
        fallback={
          <Loading label={d.common.loading}>
            <Skeleton className="h-72 w-full rounded-2xl" />
          </Loading>
        }>
        <Body lang={lang} d={d} />
      </Suspense>
    </>
  );
}

async function Body({ lang, d }: { lang: Lang; d: Dict }) {
  const { data } = await load('coach.instructions', read.coachInstructions);
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const t = d.coachInstructions;
  return (
    <div className="grid gap-6">
      <p className="max-w-3xl text-muted">{t.intro}</p>
      {data.live?.body ? null : <p className="text-sm text-faint">{t.none}</p>}
      <CoachInstructionsForm live={data.live?.body ?? ''} maxChars={data.maxChars} d={t} />
      {data.versions.length ? (
        <section className="panel p-4 sm:p-5">
          <h2 className="mb-1 text-lg font-semibold">{t.history}</h2>
          <ul className="divide-y divide-edge">
            {data.versions.map((v) => (
              <CoachInstructionsVersionRow key={v.version} v={v} isLive={data.live?.version === v.version} d={t} dateText={formatDateTime(lang, v.createdAt)} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
