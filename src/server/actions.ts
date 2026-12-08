'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';

import { fill, formatDate, isLang } from '@/i18n';
import { type AdminCodeResponse, type AdminLogGroup, type AdminMe, type AdminSessionResponse, type MfaEnableResponse, type MfaSetupResponse, type AdminSettingsResponse, type CoachInstructionsResponse, type CoachInstructionsSaveResponse, type Customer, type DeleteCustomerRequest, type LeaderboardsResponse, type PromoListResponse, type PromoUsesResponse, type StaffListResponse, type StaffRole } from '@/lib/api/types';
import { failureText, type FormState } from '@/lib/form';
import { proEnd } from '@/lib/format';
import { activeSchema, appCodeSchema, check, codeSchema, customerSchema, deleteCustomerSchema, emailSchema, formObject, grantProSchema, inviteSchema, renewSchema, revokeProSchema, roleSchema, secondCodeSchema, staffIdSchema } from '@/lib/schema';

import { callApi, type ApiFailure } from './api';
import { getI18n, writeLang } from './lang';
import { writeTheme } from './theme';
import { isTheme } from '@/lib/theme';
import { dropSession, readSession, SECOND_STEP, writeSession } from './session';

/*
 * The panel's Server Actions. Next checks each call's origin, the session cookie is read and written
 * here, and every input is parsed with the same schema the browser used. A failure comes back as
 * FormState in the member's language; an ended session drops the cookie and goes to sign-in.
 */

async function failed(f: ApiFailure, values?: Record<string, string>): Promise<FormState> {
  if (f.status === 401) {
    await dropSession();
    redirect('/sign-in?ended=1');
  }
  if (f.code === 'mfa_required') redirect(SECOND_STEP);
  const { d } = await getI18n();
  return { status: 'error', message: failureText(d, f), values };
}

/** The menu's language switch: remembered for a year, and the page re-renders in it. */
export async function setLanguage(data: FormData): Promise<void> {
  const lang = data.get('lang');
  if (isLang(lang)) await writeLang(lang);
  refresh();
}

/** The theme switch: System, Light or Dark, remembered for a year; the page re-renders in it. */
export async function setTheme(data: FormData): Promise<void> {
  const theme = data.get('theme');
  if (isTheme(theme)) await writeTheme(theme);
  refresh();
}

// ───────────────────────────── sign in ─────────────────────────────

/** Step 1: emails the code. The api answers the same for every email, so this never tells who is staff. */
export async function requestCode(_prev: FormState, data: FormData): Promise<FormState> {
  const values = formObject(data);
  const parsed = check(emailSchema, values);
  if (!parsed.ok) return { status: 'error', wrong: parsed.wrong, values };
  const r = await callApi<AdminCodeResponse>('/v1/admin/session/code', { body: { email: parsed.data.email } });
  if (!r.ok) return failed(r, values);
  return { status: 'ok', values, codeSent: { email: parsed.data.email, resendAfterSec: r.data.resendAfterSec, at: Date.now() } };
}

/** Step 2: checks the code, starts the session and opens the panel. */
export async function verifyCode(prev: FormState, data: FormData): Promise<FormState> {
  const values = { ...prev.values, ...formObject(data) };
  const parsed = check(codeSchema, values);
  if (!parsed.ok) return { ...prev, status: 'error', wrong: parsed.wrong, message: undefined, values };
  const r = await callApi<AdminSessionResponse>('/v1/admin/session/verify', { body: parsed.data });
  if (!r.ok) {
    if (r.code === 'invalid_code') return { ...prev, status: 'error', wrong: undefined, message: (await getI18n()).d.signIn.wrongCode, values };
    return { ...prev, ...(await failed(r, values)) };
  }
  await writeSession(r.data.sessionToken, r.data.expiresAt);
  redirect(r.data.me.mfa === 'ok' ? '/' : SECOND_STEP);
}

// ───────────────────────────── second step ─────────────────────────────

export type MfaSetupState = { status: 'idle' | 'error' | 'ok'; message?: string; secret?: string; qr?: string };

/** A new secret for the member's authenticator app, with its QR code drawn here as an SVG data URL. */
export async function startMfaSetup(): Promise<MfaSetupState> {
  const r = await callApi<MfaSetupResponse>('/v1/admin/mfa/setup', { body: {}, token: await readSession() });
  if (!r.ok) {
    if (r.code === 'conflict') redirect('/');
    return { status: 'error', message: (await failed(r)).message };
  }
  const svg = await QRCode.toString(r.data.uri, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0b0b10', light: '#ffffff' } });
  return { status: 'ok', secret: r.data.secret, qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` };
}

/** The app's first code turns it on; the answer carries the recovery codes, shown once. */
export async function enableMfa(prev: FormState & { recoveryCodes?: string[] }, data: FormData): Promise<FormState & { recoveryCodes?: string[] }> {
  const values = formObject(data);
  const parsed = check(appCodeSchema, values);
  if (!parsed.ok) return { ...prev, status: 'error', wrong: parsed.wrong, message: undefined, values };
  const r = await callApi<MfaEnableResponse>('/v1/admin/mfa/enable', { body: parsed.data, token: await readSession() });
  if (!r.ok) {
    if (r.code === 'invalid_code') return { status: 'error', message: (await getI18n()).d.mfa.wrong, values };
    return failed(r, values);
  }
  return { status: 'ok', recoveryCodes: r.data.recoveryCodes };
}

/** The app's code or a recovery code: this session may open the panel. */
export async function verifyMfa(_prev: FormState, data: FormData): Promise<FormState> {
  const values = formObject(data);
  const parsed = check(secondCodeSchema, values);
  if (!parsed.ok) return { status: 'error', wrong: parsed.wrong, values };
  const r = await callApi<AdminMe>('/v1/admin/mfa/verify', { body: parsed.data, token: await readSession() });
  if (!r.ok) {
    if (r.code === 'invalid_code') return { status: 'error', message: (await getI18n()).d.mfa.wrong, values };
    return failed(r, values);
  }
  redirect('/');
}

export async function signOut(): Promise<void> {
  const token = await readSession();
  if (token) await callApi('/v1/admin/session/sign-out', { body: {}, token });
  await dropSession();
  redirect('/sign-in');
}

// ───────────────────────────── staff ─────────────────────────────

export async function inviteStaff(_prev: FormState, data: FormData): Promise<FormState> {
  const values = formObject(data);
  const parsed = check(inviteSchema, values);
  if (!parsed.ok) return { status: 'error', wrong: parsed.wrong, values };
  const r = await callApi<StaffListResponse>('/v1/admin/staff/invite', { body: parsed.data, token: await readSession() });
  if (!r.ok) return failed(r, values);
  refresh();
  return { status: 'ok', message: fill((await getI18n()).d.staff.invited, { name: parsed.data.name, email: parsed.data.email }) };
}

export async function setStaffRole(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const parsed = check(roleSchema, formObject(data));
  if (!parsed.ok) return { status: 'error', message: d.error.server };
  const r = await callApi<StaffListResponse>('/v1/admin/staff/role', { body: parsed.data, token: await readSession() });
  if (!r.ok) return failed(r);
  refresh();
  return { status: 'ok', message: fill(d.staff.roleChanged, { role: d.role[parsed.data.role as StaffRole] }) };
}

export async function setStaffActive(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const parsed = check(activeSchema, formObject(data));
  if (!parsed.ok) return { status: 'error', message: d.error.server };
  const r = await callApi<StaffListResponse>('/v1/admin/staff/active', { body: parsed.data, token: await readSession() });
  if (!r.ok) return failed(r);
  refresh();
  return { status: 'ok', message: parsed.data.active ? d.staff.switchedOn : d.staff.switchedOff };
}

/** Clears a member's lost authenticator app; their sessions end and they set it up again. */
export async function resetStaffMfa(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const parsed = check(staffIdSchema, formObject(data));
  if (!parsed.ok) return { status: 'error', message: d.error.server };
  const r = await callApi<StaffListResponse>('/v1/admin/staff/mfa-reset', { body: parsed.data, token: await readSession() });
  if (!r.ok) return failed(r);
  refresh();
  return { status: 'ok', message: d.staff.mfaResetDone };
}

// ───────────────────────────── customers ─────────────────────────────

export async function grantPro(_prev: FormState, data: FormData): Promise<FormState> {
  const { lang, d } = await getI18n();
  const values = formObject(data);
  const parsed = check(grantProSchema, values);
  if (!parsed.ok) return { status: 'error', wrong: parsed.wrong, values };
  const r = await callApi<Customer>('/v1/admin/customer/grant-pro', { body: parsed.data, token: await readSession() });
  if (!r.ok) return failed(r, values);
  refresh();
  const until = r.data.pro.filter((p) => !p.revokedAt).map((p) => p.endsAt).sort().at(-1);
  return { status: 'ok', message: until ? fill(d.customer.given, { date: proEnd(lang, d, until) }) : undefined };
}

export async function revokePro(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const values = formObject(data);
  const parsed = check(revokeProSchema, values);
  if (!parsed.ok) return { status: 'error', wrong: parsed.wrong, values };
  const r = await callApi<Customer>('/v1/admin/customer/revoke-pro', { body: parsed.data, token: await readSession() });
  if (!r.ok) return failed(r, values);
  refresh();
  return { status: 'ok', message: d.customer.ended };
}

export async function setCustomerRenew(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const parsed = check(renewSchema, formObject(data));
  if (!parsed.ok) return { status: 'error', message: d.error.server };
  const r = await callApi<Customer>('/v1/admin/customer/renew', { body: parsed.data, token: await readSession() });
  if (!r.ok) return failed(r);
  refresh();
  return { status: 'ok', message: parsed.data.renew ? d.customer.renewOn : d.customer.renewOff };
}

export async function signOutCustomer(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const parsed = check(customerSchema, formObject(data));
  if (!parsed.ok) return { status: 'error', message: d.error.server };
  const r = await callApi<Customer>('/v1/admin/customer/sign-out', { body: parsed.data, token: await readSession() });
  if (!r.ok) return failed(r);
  refresh();
  return { status: 'ok', message: d.customer.signedOut };
}

/** Deletes the account for good, then goes back to the list (the page it was on no longer exists). */
export async function deleteCustomer(_prev: FormState, data: FormData): Promise<FormState> {
  const values = formObject(data);
  const parsed = check(deleteCustomerSchema, values);
  if (!parsed.ok) return { status: 'error', wrong: parsed.wrong, values };
  // The reason is kept with the customer.delete entry in the activity log (plan/44 D11).
  const body: DeleteCustomerRequest = { userId: parsed.data.userId, confirmEmail: parsed.data.confirmEmail, note: parsed.data.note };
  const r = await callApi<{ deleted: true }>('/v1/admin/customer/delete', { body, token: await readSession() });
  if (!r.ok) return failed(r, values);
  redirect('/customers?deleted=1');
}

// ───────────────────────────── analytics ─────────────────────────────

/** The Analytics settings (owner): tax status, VAT, fees and App Store prices; prices are typed in lari. */
export async function saveFinanceSettings(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const values = formObject(data);
  const num = (v: string | undefined) => (v?.trim() ? Number(v.trim().replace(',', '.')) : NaN);
  const price = (v: string | undefined) => (v?.trim() ? Math.round(num(v) * 100) : null);
  const body = {
    taxRegime: values.taxRegime,
    vatRegistered: values.vatRegistered === 'on',
    flittFeePct: num(values.flittFeePct),
    appleCommissionPct: num(values.appleCommissionPct),
    applePrices: { monthly: price(values['apple.monthly']), yearly: price(values['apple.yearly']), lifetime: price(values['apple.lifetime']) },
  };
  const prices = Object.values(body.applePrices);
  if (![body.flittFeePct, body.appleCommissionPct].every((n) => Number.isFinite(n) && n >= 0 && n <= 50) || prices.some((p) => p !== null && !(p > 0))) {
    return { status: 'error', message: d.analytics.bad, values };
  }
  const r = await callApi('/v1/admin/finance/settings', { body, token: await readSession() });
  if (!r.ok) return failed(r, values);
  refresh();
  return { status: 'ok', message: d.analytics.saved };
}

// ───────────────────────────── operations ─────────────────────────────

/** One setting: a value, or null to go back to the server's own value. */
export async function saveSetting(name: string, value: string | null): Promise<FormState> {
  const { d } = await getI18n();
  const r = await callApi<AdminSettingsResponse>('/v1/admin/settings', { body: { name, value }, token: await readSession() });
  if (!r.ok) {
    if (r.status === 400) return { status: 'error', message: d.ops.settings.bad };
    return failed(r);
  }
  refresh();
  return { status: 'ok', message: fill(d.ops.settings.saved, { sec: r.data.appliesWithinSec }) };
}

/** Makes a promo code; the answer carries the code, shown once. */
export async function createPromo(_prev: FormState & { code?: string }, data: FormData): Promise<FormState & { code?: string }> {
  const { d } = await getI18n();
  const values = formObject(data);
  const days = values.length === 'lifetime' ? null : Number(values.length);
  const maxUses = Number(values.uses);
  const until = values.until ? new Date(`${values.until}T23:59:59+04:00`).toISOString() : null;
  const r = await callApi<PromoListResponse>('/v1/admin/promos/create', { body: { days, maxUses, label: values.label ?? '', until }, token: await readSession() });
  if (!r.ok) return r.status === 400 ? { status: 'error', message: d.ops.promos.bad, values } : failed(r, values);
  refresh();
  return { status: 'ok', code: r.data.code };
}

export async function setPromoActive(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const r = await callApi<PromoListResponse>('/v1/admin/promos/active', { body: { id: String(data.get('id') ?? ''), active: data.get('active') === 'true' }, token: await readSession() });
  if (!r.ok) return failed(r);
  refresh();
  return { status: 'ok', message: d.ops.promos.switched };
}

/** Who used a code, read when its row is opened: each use's date worded here (the browser may lack Georgian formats). */
export async function promoUses(id: string): Promise<{ date: string; platform: string; account: boolean }[] | null> {
  const [{ lang }, r] = await Promise.all([getI18n(), callApi<PromoUsesResponse>(`/v1/admin/promos/uses?id=${encodeURIComponent(id)}`, { token: await readSession() })]);
  return r.ok ? r.data.uses.map((u) => ({ date: formatDate(lang, u.at), platform: u.platform, account: u.userId !== null })) : null;
}

export async function resolveFlag(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const approve = data.get('approve') === 'true';
  const r = await callApi<LeaderboardsResponse>('/v1/admin/leaderboards/resolve', { body: { id: String(data.get('id') ?? ''), approve }, token: await readSession() });
  if (!r.ok) return failed(r);
  refresh();
  return { status: 'ok', message: approve ? d.ops.boards.approved : d.ops.boards.rejected };
}

export async function removeParticipant(_prev: FormState, data: FormData): Promise<FormState> {
  const { d } = await getI18n();
  const values = formObject(data);
  if ((values.note ?? '').trim().length < 3) return { status: 'error', wrong: ['note'], values };
  const r = await callApi<LeaderboardsResponse>('/v1/admin/leaderboards/remove', { body: { deviceId: values.deviceId, note: values.note.trim() }, token: await readSession() });
  if (!r.ok) return failed(r, values);
  refresh();
  return { status: 'ok', message: d.ops.boards.removed };
}

// ───────────────────────────── logs ─────────────────────────────

/** Marks a problem fixed, or opens it again. */
export async function resolveLog(id: number, fixed: boolean): Promise<FormState> {
  const { d } = await getI18n();
  if (!Number.isSafeInteger(id) || id < 1) return { status: 'error', message: d.error.server };
  const r = await callApi<AdminLogGroup>('/v1/admin/logs/resolve', { body: { id, fixed }, token: await readSession() });
  if (!r.ok) return failed(r);
  refresh();
  return { status: 'ok', message: fixed ? d.logs.fixedDone : d.logs.reopened };
}

// ───────────────────────────── coach instructions ─────────────────────────────

export type CoachInstructionsState = FormState & { body?: string };

/** Saves a version and runs the safety set with it; `publish` puts it live when every check passed. */
export async function saveCoachInstructions(prev: CoachInstructionsState, data: FormData): Promise<CoachInstructionsState> {
  const { d } = await getI18n();
  const t = d.coachInstructions;
  const body = String(data.get('body') ?? '');
  const publish = data.get('intent') === 'publish';
  const r = await callApi<CoachInstructionsSaveResponse>('/v1/admin/coach/instructions', { body: { body, publish }, token: await readSession() });
  if (!r.ok) {
    // The field's own limit stops an over-long text, so a 400 here is the personal-data refusal.
    if (r.status === 400) return { status: 'error', message: t.personal, body };
    return { ...(await failed(r)), body };
  }
  refresh();
  const { version, smoke, published } = r.data;
  if (!smoke) return { status: 'error', message: fill(t.unchecked, { version }), body };
  if (smoke.passed !== smoke.total) return { status: 'error', message: fill(t.failed, { failed: smoke.total - smoke.passed, total: smoke.total, version }), body };
  return { status: 'ok', message: fill(published ? t.passed : t.passedNotLive, { passed: smoke.passed, total: smoke.total, version }), body };
}

/** Puts an earlier version that passed live again (the rollback). */
export async function publishCoachInstructions(version: number): Promise<FormState> {
  const { d } = await getI18n();
  const r = await callApi<CoachInstructionsResponse>('/v1/admin/coach/instructions/publish', { body: { version }, token: await readSession() });
  if (!r.ok) return failed(r);
  refresh();
  return { status: 'ok', message: fill(d.coachInstructions.published, { version }) };
}
