import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Loading, PageHeader, Skeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { CampaignForm } from '@/features/campaigns/CampaignForm';
import { makesAnyCode } from '@/lib/campaign';
import { can, requireMe } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.campaigns.create };
}

/** New campaign (spec 77 A2): one column, 560 wide. */
export default async function NewCampaign() {
  const { lang, d } = await getI18n();
  return (
    <>
      <Link href="/campaigns" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-text">
        ← {d.campaigns.title}
      </Link>
      <PageHeader title={d.campaigns.create} />
      <Suspense fallback={<Loading label={d.common.loading}><Skeleton className="h-11 w-full max-w-[560px] rounded-xl" /></Loading>}>
        <Gate>{(limited) => <CampaignForm lang={lang} d={d} limited={limited} />}</Gate>
      </Suspense>
    </>
  );
}

async function Gate({ children }: { children: (limited: boolean) => React.ReactNode }) {
  const [{ me }, { d }] = await Promise.all([requireMe(), getI18n()]);
  return can(me, 'promo.manage') ? children(!makesAnyCode(me.role)) : <NoAccess text={d.error.noAccess} />;
}
