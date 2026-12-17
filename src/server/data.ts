import 'server-only';

import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import type {
  AdminContentItem,
  CampaignCodesResponse,
  CampaignFiguresResponse,
  CampaignPeriodResponse,
  CampaignListResponse,
  CampaignResponse,
  CampaignUsesResponse,
  AdminContentResponse,
  AdminDashboard,
  AdminExercise,
  AdminExercisesResponse,
  AdminExerciseTraining,
  AdminFinance,
  AdminSettingsResponse,
  CoachInstructionsResponse,
  LeaderboardsResponse,
  PushLogResponse,
  SystemResponse,
  AdminLogGroup,
  AdminLogsResponse,
  AdminLogSummary,
  AdminMe,
  AuditListResponse,
  ContentKind,
  Customer,
  CustomersResponse,
  ExerciseListFilter,
  ExerciseNamesResponse,
  IncomeResponse,
  OrdersResponse,
  Permission,
  StaffListResponse,
  SubscriptionsResponse,
} from '@/lib/api/types';

import { callApi, type ApiFailure, type ApiResult } from './api';
import { STAFF_NOTICE_VERSION } from '@/features/staffNotice';
import { STAFF_UNDERTAKING_VERSION } from '@/features/staffUndertaking';

import { NOTICE_STEP, readSession, SECOND_STEP, UNDERTAKING_STEP } from './session';

/*
 * How a screen reads (plan/44). The api runs next to the database in Sydney, so every call costs a
 * long round trip, and the rules here are about not adding more of them:
 *   - a screen's data is asked at the same time as "who is signed in" (`load`), never after it;
 *   - every section of a page reads on its own and streams in on its own (a Suspense boundary each),
 *     so the frame and the fast parts show while a slow part is still coming;
 *   - an answer carries what the screen shows and no more (a page of the list, names only, never the
 *     whole catalog).
 */

export type Signed = { token: string; me: AdminMe };

/** The session token of this request, or sign-in. Read once per request. */
const sessionToken = cache(async (): Promise<string> => {
  const token = await readSession();
  if (!token) redirect('/sign-in');
  return token;
});

/**
 * The signed-in member: one api call per request (React cache), however many sections ask. An ended
 * session goes to sign-in, one still owing the authenticator code to that step; any other failure is
 * thrown for the panel's error screen ("try again").
 */
export const requireMe = cache(async (): Promise<Signed> => {
  const token = await sessionToken();
  const r = await callApi<AdminMe>('/v1/admin/me', { token });
  if (r.ok && r.data.mfa !== 'ok') redirect(SECOND_STEP);
  // Once per version of the staff privacy notice, before anything else (Legal 49 §3); an older api leaves it out.
  if (r.ok && r.data.noticeSeen !== undefined && r.data.noticeSeen !== STAFF_NOTICE_VERSION) redirect(NOTICE_STEP);
  // Then the confidentiality undertaking, accepted before any member's data is shown (Legal 62 Part A).
  if (r.ok && r.data.undertakingAccepted !== undefined && r.data.undertakingAccepted !== STAFF_UNDERTAKING_VERSION) redirect(UNDERTAKING_STEP);
  if (r.ok) return { token, me: r.data };
  if (r.status === 401) redirect('/sign-in?ended=1');
  throw failure(r);
});

export const can = (me: AdminMe, permission: Permission) => me.permissions.includes(permission);

/** For the panel's error screen (app/(panel)/error.tsx); the code is for the server log only. */
function failure(f: ApiFailure): Error {
  return new Error(`admin api ${f.status} ${f.code}`);
}

/**
 * A section's data and the member, read at the same time. `data` is null when the member's role
 * doesn't open this screen (the section says so instead). An unknown id is the page's 404, an ended
 * session goes to sign-in, anything else is the error screen.
 */
export async function load<T>(permission: Permission, read: (token: string) => Promise<ApiResult<T>>): Promise<Signed & { data: T | null }> {
  const token = await sessionToken();
  const [signed, r] = await Promise.all([requireMe(), read(token)]);
  if (!can(signed.me, permission)) return { ...signed, data: null };
  if (r.ok) return { ...signed, data: r.data };
  if (r.status === 401) redirect('/sign-in?ended=1');
  if (r.code === 'mfa_required') redirect(SECOND_STEP);
  if (r.status === 404 || r.status === 400) notFound();
  throw failure(r);
}

/** Several reads as one result: the first failure, or every answer in order. */
export async function all<T extends unknown[]>(...reads: { [K in keyof T]: Promise<ApiResult<T[K]>> }): Promise<ApiResult<T>> {
  const results = await Promise.all(reads);
  const failed = results.find((r) => !r.ok);
  return failed && !failed.ok ? failed : { ok: true, data: results.map((r) => (r as { data: unknown }).data) as T };
}

/** The request's time, for pages that compare dates: read outside the component, which must stay pure. */
export async function requestNow(): Promise<number> {
  return Date.now();
}

const query = (params: Record<string, string | number | undefined | null | false>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== false && v !== '') q.set(k, String(v));
  return q.size ? `?${q}` : '';
};

/** The panel's reads, one per api route; `load` gives each its token. */
export const read = {
  dashboard: (token: string) => callApi<AdminDashboard>('/v1/admin/dashboard', { token }),
  settings: (token: string) => callApi<AdminSettingsResponse>('/v1/admin/settings', { token }),
  coachInstructions: (token: string) => callApi<CoachInstructionsResponse>('/v1/admin/coach/instructions', { token }),
  campaigns: (token: string, q: { q?: string; kind?: string; state?: string; cursor?: string }) =>
    callApi<CampaignListResponse>(`/v1/admin/campaigns${query({ q: q.q, kind: q.kind, state: q.state, cursor: q.cursor })}`, { token }),
  campaign: (token: string, id: string) => callApi<CampaignResponse>(`/v1/admin/campaigns/one${query({ id })}`, { token }),
  campaignFigures: (token: string, id: string) => callApi<CampaignFiguresResponse>(`/v1/admin/campaigns/figures${query({ id })}`, { token }),
  campaignPeriod: (token: string, id: string, from: string, to: string) => callApi<CampaignPeriodResponse>(`/v1/admin/campaigns/period${query({ id, from, to })}`, { token }),
  campaignCodes: (token: string, id: string) => callApi<CampaignCodesResponse>(`/v1/admin/campaigns/codes${query({ id })}`, { token }),
  campaignUses: (token: string, id: string, cursor?: string) => callApi<CampaignUsesResponse>(`/v1/admin/campaigns/uses${query({ id, cursor })}`, { token }),
  leaderboards: (token: string) => callApi<LeaderboardsResponse>('/v1/admin/leaderboards', { token }),
  push: (token: string) => callApi<PushLogResponse>('/v1/admin/push?days=30', { token }),
  system: (token: string) => callApi<SystemResponse>('/v1/admin/system', { token }),
  finance: (token: string, from: string, to: string) => callApi<AdminFinance>(`/v1/admin/finance${query({ from, to })}`, { token }),
  staff: (token: string) => callApi<StaffListResponse>('/v1/admin/staff', { token }),
  audit: (token: string, q: { before?: string; staffId?: string; action?: string }) =>
    callApi<AuditListResponse>(`/v1/admin/audit${query({ limit: 50, before: q.before, staffId: q.staffId, action: q.action })}`, { token }),
  exercises: (token: string, q: { q?: string; filter?: ExerciseListFilter; pattern?: string; level?: number; page?: number }) =>
    callApi<AdminExercisesResponse>(`/v1/admin/exercises${query({ q: q.q, filter: q.filter === 'all' ? undefined : q.filter, pattern: q.pattern, level: q.level, page: q.page === 1 ? undefined : q.page })}`, { token }),
  exerciseNames: (token: string) => callApi<ExerciseNamesResponse>('/v1/admin/exercises/names', { token }),
  exercise: (token: string, id: string) => callApi<AdminExercise>(`/v1/admin/exercise${query({ id })}`, { token }),
  /** An exercise the server keeps no training data for answers null, not the page's 404. */
  exerciseTraining: async (token: string, id: string): Promise<ApiResult<AdminExerciseTraining | null>> => {
    const r = await callApi<AdminExerciseTraining>(`/v1/admin/exercise/training${query({ id })}`, { token });
    return !r.ok && r.status === 404 ? { ok: true, data: null } : r;
  },
  customers: (token: string, q: { query: string; filter: string; page: number }) =>
    callApi<CustomersResponse>(`/v1/admin/customers${query({ q: q.query, filter: q.filter, page: q.page })}`, { token }),
  customer: (token: string, id: string) => callApi<Customer>(`/v1/admin/customer${query({ id })}`, { token }),
  orders: (token: string, q: { status?: string; test: boolean; before?: string; month?: string }) =>
    callApi<OrdersResponse>(`/v1/admin/orders${query({ test: String(q.test), status: q.status, before: q.before, month: q.month })}`, { token }),
  income: (token: string) => callApi<IncomeResponse>('/v1/admin/income', { token }),
  subscriptions: (token: string, filter: string, test: boolean) => callApi<SubscriptionsResponse>(`/v1/admin/subscriptions${query({ filter, test: String(test) })}`, { token }),
  logs: (token: string, q: { source?: string; level?: string; state?: string; q?: string; page: number }) =>
    callApi<AdminLogsResponse>(`/v1/admin/logs${query({ source: q.source, level: q.level, state: q.state, q: q.q, page: q.page > 1 && q.page })}`, { token }),
  logGroup: (token: string, id: string) => callApi<AdminLogGroup>(`/v1/admin/logs/group${query({ id })}`, { token }),
  logSummary: (token: string) => callApi<AdminLogSummary>('/v1/admin/logs/summary', { token }),
  content: (token: string, kind: ContentKind) => callApi<AdminContentResponse>(`/v1/admin/content${query({ kind })}`, { token }),
  contentItem: (token: string, kind: ContentKind, id: string) => callApi<AdminContentItem>(`/v1/admin/content/item${query({ kind, id })}`, { token }),
};
