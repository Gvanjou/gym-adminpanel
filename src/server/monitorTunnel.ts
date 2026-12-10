import 'server-only';

/*
 * The browser's error reports go to this site's own route, which passes them to the api's tunnel
 * (POST /v1/monitor; handoff/fs2-2026-12-10-sentry-tunnel-design.md, Legal 39 §1.2). The api checks the envelope,
 * re-scrubs it and forwards it to Sentry without the member's IP; this route only keeps it same-origin, small and
 * free of the browser's headers. It never parses, logs or stores the body.
 *
 * The same file is in web/src/server/monitorTunnel.ts and admin/src/server/monitorTunnel.ts.
 */

export const MAX_BYTES = 64 * 1024;
const TIMEOUT_MS = 3_000;

export interface TunnelDeps {
  /** The site's DSN setting; unset means reporting is off and nothing is read or sent. */
  dsn: string | undefined;
  /** The origin the browser used to reach this site (requestOrigin). */
  origin: string;
  /** `${apiBase()}/v1/monitor`. */
  target: () => string;
  region: string;
  fetch: typeof fetch;
}

const empty = (status: number, headers?: Record<string, string>) => new Response(null, { status, headers });

/** The body, or null once it passes the cap: a stream is read only as far as the cap. */
async function readCapped(body: ReadableStream<Uint8Array> | null): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!body) return new Uint8Array(new ArrayBuffer(0));
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(new ArrayBuffer(size));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}

export async function tunnel(req: Request, deps: TunnelDeps): Promise<Response> {
  if (!deps.dsn) return empty(204);
  if (req.headers.get('origin') !== deps.origin) return empty(403);
  const encoding = (req.headers.get('content-encoding') ?? 'identity').trim().toLowerCase();
  if (encoding !== 'identity' && encoding !== 'gzip') return empty(415);
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES) return empty(413);
  const body = await readCapped(req.body);
  if (!body) return empty(413);
  if (!body.byteLength) return empty(400);

  const headers: Record<string, string> = { 'content-type': 'application/x-sentry-envelope', 'x-region': deps.region };
  if (encoding === 'gzip') headers['content-encoding'] = 'gzip';
  let res: Response;
  try {
    res = await deps.fetch(deps.target(), { method: 'POST', headers, body, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    // An unreachable or slow api answers 200: the SDK would otherwise retry a report in a loop.
    return empty(200);
  }
  await res.body?.cancel();
  if (res.status === 429) {
    const wait = res.headers.get('retry-after');
    return empty(429, wait && /^\d{1,5}$/.test(wait) ? { 'retry-after': wait } : undefined);
  }
  return [200, 204, 400, 413].includes(res.status) ? empty(res.status) : empty(200);
}
