import 'server-only';

import { cookies } from 'next/headers';

/**
 * The staff session (plan/44 D3): the api's `gba_` token in an httpOnly cookie that only the panel's
 * server reads. `__Host-` pins it to this origin, https and path `/`; `strict` keeps it off every
 * request that starts on another site.
 */
export const SESSION_COOKIE = '__Host-gsa_session';

/** Where a session goes until it has given the authenticator code (or set the app up). */
export const SECOND_STEP = '/sign-in/verify';
/** The staff privacy notice, shown once per version after the authenticator step (Legal 49 §3). */
export const NOTICE_STEP = '/sign-in/notice';
/** The confidentiality undertaking, accepted once per version after the notice (Legal 62 Part A). */
export const UNDERTAKING_STEP = '/sign-in/undertaking';

/** Max-Age in whole seconds until the api's expiry; 0 (clear) when it is already past or unreadable. */
export function sessionMaxAge(expiresAt: string, now: number): number {
  const ms = Date.parse(expiresAt) - now;
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
}

const base = { httpOnly: true, secure: true, sameSite: 'strict' as const, path: '/' };

export async function readSession(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value || null;
}

export async function writeSession(token: string, expiresAt: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, { ...base, maxAge: sessionMaxAge(expiresAt, Date.now()) });
}

export async function dropSession(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, '', { ...base, maxAge: 0 });
}
