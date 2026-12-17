import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cache, Suspense, type ReactNode } from 'react';

import { ColumnChart } from '@/components/charts';
import { ChartCard, StatTile } from '@/components/figures';
import { Badge, Loading, PageHeader, Section, Skeleton, StatGrid, TableSkeleton, TilesSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Status } from '@/components/people';
import { Button, Notice, TextField } from '@/components/ui';
import { AddCode, CampaignSwitch, CodeSwitch, CreatedCode, EditCampaign, UsesList } from '@/features/campaigns/CampaignActions';
import { StateMark, Used } from '@/features/campaigns/marks';
import { formatCount, formatDate, formatGel, fill, type Dict, type Lang } from '@/i18n';
import type { Campaign, CampaignCode } from '@/lib/api/types';
import type { ApiResult } from '@/server/api';
import { campaignUsesPage } from '@/server/campaigns';
import { niceTicks, compact } from '@/lib/chart';
import { countedState, datesText, makesAnyCode, periodOf, ruleText, shownState } from '@/lib/campaign';
import { can, read, requireMe } from '@/server/data';
import { getI18n } from '@/server/lang';
import { SECOND_STEP } from '@/server/session';

const LINK = 'text-iris underline underline-offset-2';

/** The campaign itself, read once per request for the header, the notices and the arrangement. */
const campaignOf = cache(async (token: string, id: string) => read.campaign(token, id));

/**
 * A section's read: the member's permission, then the data or the section's own failure (never the page's). A 404 means
 * no such campaign, so the page's not-found, unless `own404`: then it is the section's failure only (a route an older
 * api doesn't have yet).
 */
async function section<T>(readIt: (token: string) => Promise<ApiResult<T>>, own404 = false): Promise<{ data: T } | { denied: true } | { failed: true }> {
  const { token, me } = await requireMe();
  if (!can(me, 'promo.manage')) return { denied: true };
  const r = await readIt(token);
  if (r.ok) return { data: r.data };
  if (r.status === 401) redirect('/sign-in?ended=1');
  if (r.code === 'mfa_required') redirect(SECOND_STEP);
  if (r.status === 404 && !own404) notFound();
  return { failed: true };
}

function Failed({ id, t, tryAgain }: { id: string; t: Dict['campaigns']; tryAgain: string }) {
  return (
    <div className="grid gap-2">
      <Notice tone="error">{t.readFailed}</Notice>
      <Link href={`/campaigns/${id}`} className={`inline-flex min-h-11 items-center justify-self-start ${LINK}`}>
        {tryAgain}
      </Link>
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const [{ d }, { id }, { token }] = await Promise.all([getI18n(), params, requireMe()]);
  const r = await campaignOf(token, id);
  return { title: r.ok ? r.data.campaign.name : d.campaigns.title };
}

/**
 * A campaign's page (spec 77 A3): the header with its state and actions, the new code on top right after it was
 * made, then the numbers, the arrangement, the codes and who used them, each read and shown on its own.
 */
export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const [{ lang, d }, { id }, asked] = await Promise.all([getI18n(), params, searchParams]);
  const period = periodOf(asked.from, asked.to);
  if (!/^[\w-]{1,64}$/.test(id)) notFound();
  const t = d.campaigns;
  return (
    <>
      <Link href="/campaigns" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-text">
        ← {t.title}
      </Link>
      <Suspense fallback={<Loading label={d.common.loading}><Skeleton className="h-10 w-72 rounded-lg" /></Loading>}>
        <Head id={id} lang={lang} d={d} />
      </Suspense>
      <CreatedCode id={id} d={d} />
      <Suspense fallback={<Loading label={d.common.loading}><TilesSkeleton count={4} /></Loading>}>
        <Numbers id={id} lang={lang} d={d} />
      </Suspense>
      <Section title={t.period.title}>
        <Suspense key={`${period.from}/${period.to}`} fallback={<Loading label={d.common.loading}><TilesSkeleton count={4} /></Loading>}>
          <Period id={id} period={period} lang={lang} d={d} />
        </Suspense>
      </Section>
      <Suspense fallback={<Loading label={d.common.loading}><Skeleton className="h-24 w-full rounded-2xl" /></Loading>}>
        <ArrangementSection id={id} lang={lang} d={d} />
      </Suspense>
      <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={3} /></Loading>}>
        <Codes id={id} lang={lang} d={d} />
      </Suspense>
      <Section title={t.whoUsed}>
        <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={4} /></Loading>}>
          <Uses id={id} d={d} />
        </Suspense>
      </Section>
    </>
  );
}

async function Head({ id, lang, d }: { id: string; lang: Lang; d: Dict }) {
  const t = d.campaigns;
  const r = await section((token) => campaignOf(token, id));
  if ('denied' in r) return <NoAccess text={d.error.noAccess} />;
  if ('failed' in r) return <Failed id={id} t={t} tryAgain={d.common.tryAgain} />;
  const c = r.data.campaign;
  return (
    <>
      <PageHeader title={c.name}>
        <div className="flex flex-wrap items-center gap-2">
          <EditCampaign campaign={c} label={t.edit} d={d} />
          <CampaignSwitch id={c.id} active={c.active} t={t} />
        </div>
      </PageHeader>
      <div className="-mt-2 flex flex-wrap items-center gap-2">
        <Badge tone={c.kind === 'discount' ? 'iris' : 'neutral'}>{t.kinds[c.kind]}</Badge>
        <HeadState id={id} campaign={c} t={t} />
      </div>
      {c.state === 'ended' && c.endsAt ? (
        <div className="grid gap-1">
          <Notice>{fill(t.endedNotice, { date: formatDate(lang, c.endsAt) })}</Notice>
          <EditCampaign campaign={c} label={t.changeDates} d={d} openWith="link" />
        </div>
      ) : null}
      {c.state === 'not_started' && c.startsAt ? <Notice>{fill(t.startsNotice, { date: formatDate(lang, c.startsAt) })}</Notice> : null}
    </>
  );
}

/** The header's state: "All used" needs the figures, so it waits for them without holding the header. */
async function HeadState({ id, campaign, t }: { id: string; campaign: Campaign; t: Dict['campaigns'] }) {
  if (campaign.state !== 'active') return <Status>{t.states[campaign.state]}</Status>;
  return (
    <Suspense fallback={<Status tone="iris">{t.states.active}</Status>}>
      <ActiveState id={id} t={t} />
    </Suspense>
  );
}

async function ActiveState({ id, t }: { id: string; t: Dict['campaigns'] }) {
  const r = await section((token) => read.campaignFigures(token, id));
  const state = 'data' in r ? shownState('active', r.data.uses, r.data.maxUses) : 'active';
  return <StateMark state={state} t={t} />;
}

/**
 * Under the numbers (spec 77 C2), so a code made a moment ago sits right under the header. The same cached read as the
 * header; if it failed, the header already says so.
 */
async function ArrangementSection({ id, lang, d }: { id: string; lang: Lang; d: Dict }) {
  const r = await section((token) => campaignOf(token, id));
  return 'data' in r ? <Arrangement campaign={r.data.campaign} lang={lang} d={d} /> : null;
}

function Arrangement({ campaign: c, lang, d }: { campaign: Campaign; lang: Lang; d: Dict }) {
  const t = d.campaigns;
  const rows: [string, ReactNode][] = [];
  if (c.partner) rows.push([t.partner, c.partner]);
  if (c.arrangement) rows.push([t.arrangement, <span key="a" className="whitespace-pre-line">{c.arrangement}</span>]);
  if (c.startsAt || c.endsAt) rows.push([t.cols.dates, datesText(lang, t, c.startsAt, c.endsAt)]);
  if (c.appleOffer) rows.push([t.appleOffer, c.appleOffer]);
  return (
    <section className="panel grid gap-3 p-4 sm:p-5" aria-label={t.arrangementTitle}>
      <h2 className="font-medium">{t.arrangementTitle}</h2>
      {rows.length ? (
        <dl className="grid gap-2.5 sm:grid-cols-[minmax(8rem,auto)_1fr] sm:gap-x-6">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-sm text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="grid gap-1">
          <p className="text-muted">{t.nothingNoted}</p>
          <EditCampaign campaign={c} label={t.addNote} d={d} openWith="link" />
        </div>
      )}
    </section>
  );
}

async function Numbers({ id, lang, d }: { id: string; lang: Lang; d: Dict }) {
  const t = d.campaigns;
  const r = await section((token) => read.campaignFigures(token, id));
  if ('denied' in r) return null;
  if ('failed' in r) return <Failed id={id} t={t} tryAgain={d.common.tryAgain} />;
  const f = r.data;
  const n = (v: number) => formatCount(lang, v);
  // Real numbers only: a figure the server can't give is left out, never shown as 0 (spec 77 A3).
  const discount = f.paidOrders !== undefined || f.revenueGel !== undefined;
  const tiles: ReactNode[] = [
    <StatTile key="used" label={t.tiles.used} value={f.maxUses === null ? n(f.uses) : fill(t.usedOf, { n: n(f.uses), max: n(f.maxUses) })} />,
    <StatTile key="codes" label={t.tiles.codes} value={n(f.codes)} />,
  ];
  if (f.laterPaid !== undefined)
    tiles.push(
      <StatTile key="later" label={t.tiles.laterPaid} value={n(f.laterPaid)}>
        <p className="text-sm text-faint">{t.laterPaidNote}</p>
      </StatTile>,
    );
  if (discount) {
    if (f.paidOrders !== undefined) tiles.push(<StatTile key="paid" label={t.tiles.paidOrders} value={n(f.paidOrders)} />);
    if (f.revenueGel !== undefined) tiles.push(<StatTile key="rev" label={t.tiles.revenue} value={formatGel(lang, Math.round(f.revenueGel * 100))} />);
    if (f.refunded) tiles.push(<StatTile key="ref" label={t.tiles.refunded} value={n(f.refunded)} />);
    if (f.counted !== undefined && f.refunded) tiles.push(<StatTile key="cnt" label={t.tiles.counted} value={n(f.counted)}><p className="text-sm text-faint">{t.countedNote}</p></StatTile>);
    if (f.freeUses) tiles.push(<StatTile key="free" label={t.tiles.freeUses} value={n(f.freeUses)} />);
    if (f.renewed !== undefined) tiles.push(<StatTile key="ren" label={t.tiles.renewed} value={n(f.renewed)} />);
  }
  const days = f.usesByDay;
  const max = Math.max(1, ...days.map((x) => x.uses));
  return (
    <div className="grid gap-4">
      <StatGrid>{tiles}</StatGrid>
      {days.length >= 2 ? (
        <ChartCard title={t.byDay} aside={n(f.uses)}>
          <ColumnChart
            name={t.byDay}
            points={days.map((x) => ({ label: formatDate(lang, `${x.day}T12:00:00+04:00`), short: new Intl.DateTimeFormat(lang === 'ka' ? 'ka-GE' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Tbilisi' }).format(new Date(`${x.day}T12:00:00+04:00`)), value: x.uses, rows: [{ text: n(x.uses), name: t.tiles.used }] }))}
            ticks={niceTicks(max).map((v) => ({ value: v, text: compact(v) }))}
          />
        </ChartCard>
      ) : null}
    </div>
  );
}

/**
 * The partner statement's totals for a period (Legal 73 P3, agreement v0.2 Schedule 2): last Tbilisi month unless other
 * days are asked. Totals only; the uses list below is for staff, never for the partner.
 */
async function Period({ id, period, lang, d }: { id: string; period: { from: string; to: string; wrong: boolean }; lang: Lang; d: Dict }) {
  const t = d.campaigns;
  const r = await section((token) => read.campaignPeriod(token, id, period.from, period.to), true);
  if ('denied' in r) return null;
  const n = (v: number) => formatCount(lang, v);
  const p = 'data' in r ? r.data : null;
  const tiles: ReactNode[] = p ? [<StatTile key="used" label={t.tiles.used} value={n(p.uses)} />] : [];
  if (p?.paidOrders !== undefined) tiles.push(<StatTile key="paid" label={t.tiles.paidOrders} value={n(p.paidOrders)} />);
  if (p?.refunded !== undefined) tiles.push(<StatTile key="ref" label={t.tiles.refunded} value={n(p.refunded)} />);
  if (p?.counted !== undefined) {
    const state = countedState(period.to);
    tiles.push(
      <StatTile key="cnt" label={t.tiles.counted} value={n(p.counted)}>
        <p className="text-sm text-faint">{t.countedNote}</p>
        <p className="text-sm text-muted">{state.final ? t.countedFinal : fill(t.countedProvisional, { date: formatDate(lang, `${state.until}T12:00:00+04:00`) })}</p>
      </StatTile>,
    );
  }
  if (p?.revenueGel !== undefined) tiles.push(<StatTile key="rev" label={t.tiles.revenue} value={formatGel(lang, Math.round(p.revenueGel * 100))} />);
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted">{t.period.note}</p>
      {/* A GET form: the period lives in the address, so a statement's page can be reopened as it was. */}
      <Form action={`/campaigns/${id}`} scroll={false} className="flex flex-wrap items-end gap-3">
        <TextField name="from" type="date" label={t.period.from} defaultValue={period.from} required className="w-44" />
        <TextField name="to" type="date" label={t.period.to} defaultValue={period.to} required className="w-44" />
        <Button type="submit" kind="secondary">{t.period.show}</Button>
      </Form>
      {period.wrong ? <Notice>{t.period.wrong}</Notice> : null}
      {'failed' in r ? <Failed id={id} t={t} tryAgain={d.common.tryAgain} /> : <StatGrid>{tiles}</StatGrid>}
    </div>
  );
}

async function Codes({ id, lang, d }: { id: string; lang: Lang; d: Dict }) {
  const t = d.campaigns;
  const [codes, camp, { me }] = await Promise.all([section((token) => read.campaignCodes(token, id)), section((token) => campaignOf(token, id)), requireMe()]);
  if ('denied' in codes || 'denied' in camp) return null;
  if ('failed' in codes || 'failed' in camp) return <Failed id={id} t={t} tryAgain={d.common.tryAgain} />;
  const campaign = camp.data.campaign;
  const stopped = campaign.state === 'ended' || campaign.state === 'not_started';
  return (
    <Section title={t.codes}>
      <div className="grid gap-4">
        {codes.data.codes.length ? (
          <div className="panel overflow-x-auto">
            <table aria-label={t.codes} className="w-full border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-hairline bg-wash text-[13px] text-faint">
                  {[t.colCode, t.colGives, t.cols.used, t.cols.state, ''].map((h, i) => (
                    <th key={i} scope="col" className={`px-4 py-2.5 font-medium whitespace-nowrap ${i === 1 ? 'max-md:hidden' : ''}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="[&>tr]:border-b [&>tr]:border-hairline [&>tr:last-child]:border-0 [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle">
                {codes.data.codes.map((c) => (
                  <CodeRow key={c.id} c={c} campaign={campaign} stopped={stopped} lang={lang} d={d} />
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <h3 className="font-medium">{t.addCode}</h3>
        <AddCode campaign={campaign} lang={lang} d={d} limited={!makesAnyCode(me.role)} />
      </div>
    </Section>
  );
}

function CodeRow({ c, campaign, stopped, lang, d }: { c: CampaignCode; campaign: Campaign; stopped: boolean; lang: Lang; d: Dict }) {
  const t = d.campaigns;
  const full = c.maxUses !== null && c.uses >= c.maxUses;
  const muted = !campaign.active;
  return (
    <tr className={muted ? 'text-muted' : ''}>
      <td>
        {c.word ? <span className="num tracking-wider">{c.word}</span> : <span className="text-muted">{t.randomCode}</span>}
        <p className="text-sm text-faint md:hidden">{ruleText(lang, d, c.rule)}</p>
      </td>
      <td className="max-md:hidden">{ruleText(lang, d, c.rule)}</td>
      <td className="min-w-32">
        <Used uses={c.uses} maxUses={c.maxUses} lang={lang} t={t} />
      </td>
      <td>{full ? <Badge tone="warn">{t.states.all_used}</Badge> : <Status tone={c.active && campaign.active && !stopped ? 'iris' : 'neutral'}>{c.active ? t.states.active : t.states.off}</Status>}</td>
      <td className="text-right">{full || stopped ? null : <CodeSwitch id={c.id} active={c.active} t={t} />}</td>
    </tr>
  );
}

async function Uses({ id, d }: { id: string; d: Dict }) {
  const t = d.campaigns;
  const [{ me }, first] = await Promise.all([requireMe(), campaignUsesPage(id)]);
  if (!can(me, 'promo.manage')) return null;
  if (!first) return <Failed id={id} t={t} tryAgain={d.common.tryAgain} />;
  return <UsesList id={id} first={first} t={t} />;
}
