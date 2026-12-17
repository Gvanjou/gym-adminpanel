import 'server-only';

import { NextResponse } from 'next/server';

import type { AdminSessionResponse } from '@/lib/api/types';
import type { Theme } from '@/lib/theme';

import { apiBase, callApi, EDGE_REGION } from './api';
import { SECOND_STEP, SESSION_COOKIE, sessionMaxAge } from './session';

/*
 * Google sign-in to the panel (plan/54 §8 D1, G4; spec 22 §5): the api runs the flow and returns here with a
 * one-time code; the panel swaps it for a staff session, and the authenticator step follows as before.
 */

/** Not on the staff list: whose email, for the notice (spec 22 §5.2), kept 10 minutes, never in the URL. */
export const NOT_INVITED_COOKIE = '__Host-gsa_not_invited';

export type SignInNotice = 'cancelled' | 'expired' | 'failed' | 'not_invited';
export const SIGN_IN_NOTICES: readonly SignInNotice[] = ['cancelled', 'expired', 'failed', 'not_invited'];
export const signInNotice = (v: unknown): SignInNotice | null => ((SIGN_IN_NOTICES as readonly unknown[]).includes(v) ? (v as SignInNotice) : null);

/** The browser can't send x-region, so the region rides in the address (9 Dec: the start ran in Frankfurt, 5 s and more). */
export const apiStart = (provider: 'google' | 'apple', another: boolean): string =>
  `${apiBase()}/v1/auth/oauth/start?provider=${provider}&client=admin${another ? '&another=1' : ''}&forceFunctionRegion=${EDGE_REGION}`;

export function parseNotInvited(raw: string | undefined): { email: string; relay: boolean } | null {
  try {
    const v = JSON.parse(raw ?? '') as Record<string, unknown>;
    return typeof v.email === 'string' && typeof v.relay === 'boolean' ? { email: v.email, relay: v.relay } : null;
  } catch {
    return null;
  }
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * "Signing you in…" (spec 22 §3.1), then on to `to`. A page, not a redirect: the session cookie is SameSite=strict,
 * and a redirect would still belong to the navigation that came from Google, so the browser wouldn't send it.
 * The refresh starts a new navigation from this page, which carries it.
 */
const DARK = 'background:#1e1e1d;color:#ffffff';
const LIGHT = 'background:#f2efe7;color:#161511';

export function onward(to: string, text: string, theme: Theme = 'system'): NextResponse {
  // The panel's own ground and text (globals.css), in the visitor's theme; System follows the device.
  const colours = theme === 'light' ? `body{${LIGHT}}` : `body{${DARK}}${theme === 'system' ? `@media (prefers-color-scheme:light){body{${LIGHT}}}` : ''}`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${escape(to)}"><title>${escape(text)}</title><style>body{margin:0;display:grid;place-items:center;min-height:100dvh;font:16px system-ui}${colours}</style></head><body><p>${escape(text)}</p></body></html>`;
  return new NextResponse(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

/** Swaps the return's code for a staff session: in, or back to sign-in with what to say. */
export async function finishStaffSignIn(origin: string, code: string, returning: string, theme: Theme = 'system'): Promise<NextResponse> {
  const r = await callApi<AdminSessionResponse>('/v1/admin/session/oauth', { body: { code }, visitor: true });
  const back = (notice: SignInNotice) => NextResponse.redirect(new URL(`/sign-in?auth=${notice}`, origin), 303);
  if (r.ok) {
    const res = onward(r.data.me.mfa === 'ok' ? '/' : SECOND_STEP, returning, theme);
    res.cookies.set(SESSION_COOKIE, r.data.sessionToken, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: sessionMaxAge(r.data.expiresAt, Date.now()) });
    res.cookies.set(NOT_INVITED_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 0 });
    return res;
  }
  if (r.code === 'not_invited' && typeof r.details?.email === 'string' && typeof r.details.relay === 'boolean') {
    const res = back('not_invited');
    res.cookies.set(NOT_INVITED_COOKIE, JSON.stringify({ email: r.details.email, relay: r.details.relay }), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 600 });
    return res;
  }
  return back(r.code === 'invalid_code' ? 'expired' : 'failed');
}
