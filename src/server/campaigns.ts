'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';

import { fill, formatDate, formatGel } from '@/i18n';
import type { CampaignCodesResponse, CampaignCreateResponse, CampaignResponse, CampaignUsesResponse, CodeNeedsAdmin, DiscountPlan, DiscountPreviewResponse } from '@/lib/api/types';
import { ADMIN_ONLY_FIELD, codeInputFrom, createRequestFrom, kindOf, makesAnyCode, updateRequestFrom, wrongLine, type CampaignField } from '@/lib/campaign';
import { failureText } from '@/lib/form';
import { formObject } from '@/lib/schema';

import { callApi, type ApiFailure } from './api';
import { requireMe } from './data';
import { getI18n } from './lang';
import { dropSession, readSession, SECOND_STEP } from './session';

/*
 * Campaigns' Server Actions (plan/71). The form's values are checked with the same rules as in the browser
 * (lib/campaign), the server checks them again, and its answers come back to the field they are about.
 */

export type CampaignFormState = {
  status: 'idle' | 'error' | 'ok';
  /** A line under each wrong field, in the member's language. */
  fields?: Partial<Record<CampaignField, string>>;
  message?: string;
  values?: Record<string, string>;
  /** A new code's text: a random one is shown this once. */
  code?: string;
  /** New campaign: where to go once the code is kept for the page. */
  id?: string;
};

async function ended(f: ApiFailure): Promise<void> {
  if (f.status === 401) {
    await dropSession();
    redirect('/sign-in?ended=1');
  }
  if (f.code === 'mfa_required') redirect(SECOND_STEP);
}

/** Field lines for what the browser's rules caught. */
async function wrongLines(wrong: CampaignField[], values: Record<string, string>, limited = false): Promise<Partial<Record<CampaignField, string>>> {
  const t = (await getI18n()).d.campaigns;
  return Object.fromEntries(wrong.map((f) => [f, wrongLine(t, f, values, limited)]));
}

/** The role can't make what only an owner or administrator may (lib/campaign's adminOnly); the api checks it too. */
const limitedRole = async () => !makesAnyCode((await requireMe()).me.role);

const NEEDS_ADMIN: readonly CodeNeedsAdmin[] = ['full_discount', 'unlimited_uses', 'long_pass'];

/** The server's answer put on its field where it is about one; anything else is the notice above the button. */
async function serverLines(f: ApiFailure, values: Record<string, string>): Promise<CampaignFormState> {
  await ended(f);
  const { lang, d } = await getI18n();
  const w = d.campaigns.wrong;
  if (f.code === 'conflict' && f.details?.reason === 'name_taken') return { status: 'error', fields: { name: w.nameTaken }, values };
  if (f.code === 'conflict' && f.details?.reason === 'word_taken') return { status: 'error', fields: { word: w.wordTaken }, values };
  // The role changed since the page was shown, or the form was sent around it: the api's reason under its field.
  const reason = NEEDS_ADMIN.find((r) => r === f.details?.reason);
  if (f.code === 'forbidden' && reason) return { status: 'error', fields: { [ADMIN_ONLY_FIELD[reason]]: d.campaigns.adminOnly[reason] }, values };
  if (f.code === 'invalid_request' && typeof f.details?.field === 'string') {
    const field = f.details.field;
    const min = typeof f.details.minimumGel === 'number' ? formatGel(lang, Math.round(f.details.minimumGel * 100)) : null;
    if (/price|percent|amount/i.test(field)) return { status: 'error', fields: { amount: min ? fill(w.belowMinimum, { min }) : values.unit === 'gel' ? w.gel : w.percent }, values };
    const known: [RegExp, CampaignField][] = [[/word/i, 'word'], [/plans/i, 'plans'], [/maxUses/i, values.kind === 'pass' ? 'phones' : 'uses'], [/days/i, 'days'], [/starts/i, 'startsAt'], [/ends/i, 'endsAt'], [/name/i, 'name'], [/partner/i, 'partner'], [/arrangement/i, 'arrangement'], [/apple/i, 'appleOffer']];
    const hit = known.find(([re]) => re.test(field));
    if (hit) return { status: 'error', fields: await wrongLines([hit[1]], values), values };
  }
  return { status: 'error', message: f.code === 'network' || f.status >= 500 ? w.saveFailed : failureText(d, f), values };
}

/** New campaign: the campaign and its first code in one step. */
export async function createCampaign(_prev: CampaignFormState, data: FormData): Promise<CampaignFormState> {
  const values = formObject(data);
  const limited = await limitedRole();
  const parsed = createRequestFrom(values, limited);
  if (!parsed.ok) return { status: 'error', fields: await wrongLines(parsed.wrong, values, limited), values };
  const r = await callApi<CampaignCreateResponse>('/v1/admin/campaigns/create', { body: parsed.request, token: await readSession() });
  if (!r.ok) return serverLines(r, values);
  return { status: 'ok', id: r.data.campaign.id, code: r.data.code };
}

/** Edit: name, partner, arrangement, dates and the Apple note; never the kind or a code. */
export async function updateCampaign(_prev: CampaignFormState, data: FormData): Promise<CampaignFormState> {
  const values = formObject(data);
  const kind = kindOf(values);
  if (!kind) return { status: 'error', message: (await getI18n()).d.error.server, values };
  const parsed = updateRequestFrom(values, kind);
  if (!parsed.ok) return { status: 'error', fields: await wrongLines(parsed.wrong, values), values };
  const r = await callApi<CampaignResponse>('/v1/admin/campaigns/update', { body: { id: values.id, ...parsed.request }, token: await readSession() });
  if (!r.ok) return serverLines(r, values);
  refresh();
  return { status: 'ok', message: (await getI18n()).d.campaigns.saved };
}

/** The campaign's switch. Switching back on can meet a name an active campaign took meanwhile. */
export async function setCampaignActive(_prev: CampaignFormState, data: FormData): Promise<CampaignFormState> {
  const r = await callApi<CampaignResponse>('/v1/admin/campaigns/active', { body: { id: String(data.get('id') ?? ''), active: data.get('active') === 'true' }, token: await readSession() });
  const { d } = await getI18n();
  if (!r.ok) {
    await ended(r);
    return { status: 'error', message: r.code === 'conflict' && r.details?.reason === 'name_taken' ? d.campaigns.wrong.nameTaken : failureText(d, r) };
  }
  refresh();
  return { status: 'ok', message: d.campaigns.saved };
}

/** "Add a code" on a campaign's page: the kind's block, the same rules. */
export async function addCode(_prev: CampaignFormState, data: FormData): Promise<CampaignFormState> {
  const values = formObject(data);
  const kind = kindOf(values);
  if (!kind) return { status: 'error', message: (await getI18n()).d.error.server, values };
  const limited = await limitedRole();
  const parsed = codeInputFrom(kind, kind === 'pass' ? { ...values, codeChoice: 'random' } : values, limited);
  if (!parsed.ok) return { status: 'error', fields: await wrongLines(parsed.wrong, values, limited), values };
  const r = await callApi<CampaignCodesResponse>('/v1/admin/campaigns/codes/create', { body: { campaignId: values.campaignId, code: parsed.code }, token: await readSession() });
  if (!r.ok) return serverLines(r, values);
  refresh();
  return { status: 'ok', code: r.data.code, values: kind === 'discount' ? { codeChoice: values.codeChoice ?? 'random' } : undefined };
}

export async function setCodeActive(_prev: CampaignFormState, data: FormData): Promise<CampaignFormState> {
  const r = await callApi<CampaignCodesResponse>('/v1/admin/campaigns/codes/active', { body: { id: String(data.get('id') ?? ''), active: data.get('active') === 'true' }, token: await readSession() });
  const { d } = await getI18n();
  if (!r.ok) {
    await ended(r);
    return { status: 'error', message: failureText(d, r) };
  }
  refresh();
  return { status: 'ok', message: d.campaigns.saved };
}

/** What each ticked plan costs with a discount, from the server's prices, before anything is made. Null on failure. */
export async function previewDiscount(input: { percent?: number; priceGel?: number; plans: DiscountPlan[] }): Promise<DiscountPreviewResponse | null> {
  const r = await callApi<DiscountPreviewResponse>('/v1/admin/campaigns/preview', { body: input, token: await readSession() });
  return r.ok ? r.data : null;
}

/** "Who used it": a page of uses, worded here (the browser may lack Georgian date formats). */
export async function campaignUsesPage(id: string, cursor?: string): Promise<{ lines: { text: string; refunded: boolean }[]; nextCursor: string | null } | null> {
  const [{ lang, d }, r] = await Promise.all([getI18n(), callApi<CampaignUsesResponse>(`/v1/admin/campaigns/uses?id=${encodeURIComponent(id)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, { token: await readSession() })]);
  if (!r.ok) return null;
  const t = d.campaigns;
  const platform: Record<string, string> = { ios: 'iPhone', android: 'Android', web: t.useWeb };
  return {
    nextCursor: r.data.nextCursor,
    lines: r.data.uses.map((u) =>
      u.kind === 'pass'
        ? { refunded: false, text: u.expiresAt ? fill(t.usePass, { date: formatDate(lang, u.at), platform: platform[u.platform] ?? u.platform, until: formatDate(lang, u.expiresAt) }) : fill(t.usePassLifetime, { date: formatDate(lang, u.at), platform: platform[u.platform] ?? u.platform }) }
        : { refunded: u.refunded, text: fill(t.useDiscount, { date: formatDate(lang, u.at), plan: t.planNames[u.plan], paid: formatGel(lang, Math.round(u.paidGel * 100)) }) },
    ),
  };
}
