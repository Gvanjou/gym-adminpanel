import 'server-only';

import { visitorIpHeaders } from './visitorIp';

/**
 * The only way the panel talks to our `api` function (plan/44 D2): from the panel's server, never the
 * browser. The session token goes in the Authorization header and is never logged or returned.
 */
export type ApiFailure = {
  ok: false;
  status: number;
  /** 'network': the api didn't answer in time; 'bad_response': it answered something we can't read. */
  code: string;
  details?: Record<string, unknown>;
  retryAfterSec?: number;
};
export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

const TIMEOUT_MS = 15_000;

/**
 * The database's region. With this header the api function runs next to the database instead of in the
 * region nearest the panel's server, which makes a call about 3 times faster (measured 24 Nov 2026: 3 s
 * against 1 s). The app sends the same (frontend/src/lib/api/http.ts); a move to another region changes both.
 */
export const EDGE_REGION = 'ap-southeast-2';

/** API_URL is the panel's one setting: the api function's base URL (not a secret). */
export function apiBase(): string {
  const base = process.env.API_URL;
  if (!base) throw new Error('API_URL is not set (admin/.env.local)');
  return base.replace(/\/+$/, '');
}

export async function callApi<T>(
  path: `/v1/admin/${string}`,
  init: {
    method?: 'GET' | 'POST';
    body?: unknown;
    token?: string | null;
    /** A sign-in call: send the visitor's signed IP (visitorIp.ts). */
    visitor?: boolean;
  } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { Accept: 'application/json', 'x-region': EDGE_REGION };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  if (init.visitor) Object.assign(headers, await visitorIpHeaders());
  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { ok: false, status: 503, code: 'network' };
  }
  const json: unknown = await res.json().catch(() => undefined);
  if (res.ok) {
    return json === undefined ? { ok: false, status: 502, code: 'bad_response' } : { ok: true, data: json as T };
  }
  const error = (json as { error?: { code?: string; details?: Record<string, unknown> } } | undefined)?.error;
  const retryAfter = Number(res.headers.get('Retry-After'));
  return {
    ok: false,
    status: res.status,
    code: error?.code ?? 'bad_response',
    details: error?.details,
    retryAfterSec: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
  };
}
