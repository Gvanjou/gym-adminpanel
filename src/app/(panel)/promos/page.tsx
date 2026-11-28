import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Meter } from '@/components/figures';
import { Badge, Empty, Loading, PageHeader, Section, Table, TableSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Status } from '@/components/people';
import { Notice } from '@/components/ui';
import { PromoCreate, PromoSwitch, PromoUses } from '@/features/Promos';
import { fill, formatDate, formatRelative, type Dict, type Lang } from '@/i18n';
import type { PromoCode } from '@/lib/api/types';
import { load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.ops.promos.title };
}

function state(p: PromoCode, now: number): 'active' | 'inactive' | 'expired' | 'full' {
  if (!p.active) return 'inactive';
  if (p.until && Date.parse(p.until) < now) return 'expired';
  if (p.uses >= p.maxUses) return 'full';
  return 'active';
}

/** Promo codes: make one (shown once), switch it off, see who used it. */
export default async function Promos() {
  const { lang, d } = await getI18n();
  return (
    <>
      <PageHeader title={d.ops.promos.title} lead={d.ops.promos.lead} />
      <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={5} /></Loading>}>
        <Body lang={lang} d={d} />
      </Suspense>
    </>
  );
}

async function Body({ lang, d }: { lang: Lang; d: Dict }) {
  const t = d.ops.promos;
  const { data } = await load('promo.manage', read.promos);
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const now = await requestNow();
  const platformName = { ios: 'iPhone', android: 'Android' };
  return (
    <>
      {data.paywallEnabled ? null : <Notice>{t.paywallOff}</Notice>}
      <Section title={t.create}>
        <PromoCreate d={t} />
      </Section>
      <Section title={t.table}>
        {data.promos.length ? (
          <Table label={t.table} head={[t.colCode, t.colPro, t.colUses, t.colUntil, t.colStatus, '']}>
            {data.promos.map((p) => {
              const s = state(p, now);
              return (
                <tr key={p.id}>
                  <td>
                    <p className={p.label ? '' : 'text-muted'}>{p.label ?? t.noLabel}</p>
                    <p className="text-sm text-faint">{formatRelative(lang, p.createdAt, now)}</p>
                    <PromoUses id={p.id} d={t} platformName={platformName} />
                  </td>
                  <td className="whitespace-nowrap">{p.days === null ? t.lifetime : fill(t.days, { n: p.days })}</td>
                  <td className="min-w-32">
                    <p className="num text-sm">
                      {p.uses} / {p.maxUses}
                    </p>
                    <div className="pt-1.5">
                      <Meter value={p.uses / p.maxUses} label={t.colUses} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap text-muted">{p.until ? formatDate(lang, p.until) : '—'}</td>
                  <td>{s === 'active' ? <Status tone="iris">{t.active}</Status> : s === 'inactive' ? <Status>{t.inactive}</Status> : <Badge tone="warn">{s === 'expired' ? t.expired : t.full}</Badge>}</td>
                  <td className="text-right">
                    <PromoSwitch id={p.id} active={p.active} d={t} />
                  </td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <Empty>{t.none}</Empty>
        )}
      </Section>
    </>
  );
}
