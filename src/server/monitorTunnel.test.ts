import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { MAX_BYTES, tunnel, type TunnelDeps } from './monitorTunnel';

const ORIGIN = 'https://gymup.ge';
const ENVELOPE = '{"dsn":"https://k@o1.ingest.de.sentry.io/2"}\n{"type":"event"}\n{"level":"error"}';

function deps(over: Partial<TunnelDeps> = {}) {
  const fetch = vi.fn(async () => new Response(null, { status: 200 }));
  return { dsn: 'https://k@o1.ingest.de.sentry.io/2', origin: ORIGIN, target: () => 'https://api.test/v1/monitor', region: 'ap-southeast-2', fetch, ...over } as TunnelDeps & { fetch: typeof fetch };
}

function post(body: BodyInit | null = ENVELOPE, headers: Record<string, string> = {}) {
  return new Request(`${ORIGIN}/api/monitor`, {
    method: 'POST',
    body,
    headers: { origin: ORIGIN, 'content-type': 'text/plain;charset=UTF-8', cookie: '__Host-gs_session=abc', 'x-forwarded-for': '85.114.10.20', 'user-agent': 'Mozilla/5.0', ...headers },
    // A stream body needs half duplex in Node's fetch.
    ...(body instanceof ReadableStream ? { duplex: 'half' } : null),
  } as RequestInit);
}

const calls = (d: { fetch: unknown }) => (d.fetch as ReturnType<typeof vi.fn>).mock.calls as unknown as [string, RequestInit][];

describe('the site tunnel to /v1/monitor', () => {
  it('is off without a DSN: 204, nothing read or sent', async () => {
    const d = deps({ dsn: undefined });
    expect((await tunnel(post(), d)).status).toBe(204);
    expect(d.fetch).not.toHaveBeenCalled();
  });

  it('refuses another origin and an unknown encoding', async () => {
    const d = deps();
    expect((await tunnel(post(ENVELOPE, { origin: 'https://evil.example' }), d)).status).toBe(403);
    expect((await tunnel(post(ENVELOPE, { 'content-encoding': 'br' }), d)).status).toBe(415);
    expect(d.fetch).not.toHaveBeenCalled();
  });

  it('stops at 64 KB, by the declared length and by the bytes actually read', async () => {
    const d = deps();
    expect((await tunnel(post('x'.repeat(MAX_BYTES + 1)), d)).status).toBe(413);
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(c) {
        sent += 16 * 1024;
        c.enqueue(new Uint8Array(16 * 1024));
      },
    });
    expect((await tunnel(post(endless), d)).status).toBe(413);
    expect(sent).toBeLessThanOrEqual(MAX_BYTES + 3 * 16 * 1024);
    expect(d.fetch).not.toHaveBeenCalled();
  });

  it('passes the bytes on unchanged with none of the browser headers: no cookie, IP or user agent', async () => {
    const d = deps();
    expect((await tunnel(post(), d)).status).toBe(200);
    const [url, init] = calls(d)[0]!;
    expect(url).toBe('https://api.test/v1/monitor');
    expect(new TextDecoder().decode(init.body as Uint8Array)).toBe(ENVELOPE);
    expect(init.headers).toEqual({ 'content-type': 'application/x-sentry-envelope', 'x-region': 'ap-southeast-2' });
  });

  it('keeps gzip marked as gzip', async () => {
    const d = deps();
    await tunnel(post(new Uint8Array([31, 139, 8, 0]), { 'content-encoding': 'gzip' }), d);
    expect(calls(d)[0]![1].headers).toEqual({ 'content-type': 'application/x-sentry-envelope', 'x-region': 'ap-southeast-2', 'content-encoding': 'gzip' });
  });

  it("answers with the api's status, and 429 keeps its Retry-After so the SDK backs off", async () => {
    for (const status of [200, 204, 400, 413]) {
      const d = deps({ fetch: vi.fn(async () => new Response(null, { status })) });
      expect((await tunnel(post(), d)).status).toBe(status);
    }
    const res = await tunnel(post(), deps({ fetch: vi.fn(async () => new Response(null, { status: 429, headers: { 'Retry-After': '120' } })) }));
    expect([res.status, res.headers.get('retry-after')]).toEqual([429, '120']);
  });

  it('answers 200 when the api is down, slow or failing, so a report is never retried in a loop', async () => {
    const down = deps({ fetch: vi.fn(async () => Promise.reject(new TypeError('fetch failed'))) });
    expect((await tunnel(post(), down)).status).toBe(200);
    const failing = deps({ fetch: vi.fn(async () => new Response(null, { status: 503 })) });
    expect((await tunnel(post(), failing)).status).toBe(200);
  });

  it('refuses an empty body', async () => {
    expect((await tunnel(post(''), deps())).status).toBe(400);
  });
});

// The website's files are the source; a checkout of the panel alone has no web/ beside it, so the check skips there.
const WEB = (p: string) => resolve(process.cwd(), '../web', p);
describe.skipIf(!existsSync(WEB('src/server/monitorTunnel.ts')))('the copies', () => {
  it("match the website's tunnel and origin files", () => {
    for (const p of ['src/server/monitorTunnel.ts', 'src/lib/http/origin.ts']) {
      expect(readFileSync(resolve(process.cwd(), p), 'utf8')).toBe(readFileSync(WEB(p), 'utf8'));
    }
  });
});
