import { afterEach, describe, expect, it, vi } from 'vitest';

const incoming = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock('next/headers', () => ({ headers: async () => incoming.headers }));

import { signVisitorIp, visitorIpFrom, visitorIpHeaders } from './visitorIp';

describe('the visitor IP signed for the api (M3)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('signs v1.<ip>.<seconds> exactly as the api checks it (the same vector as backend tests/shared.test.ts)', () => {
    expect(signVisitorIp('198.51.100.4', 'k1', 1_800_000_000_123)).toEqual({
      'x-gs-client-ip': '198.51.100.4',
      'x-gs-client-ts': '1800000000',
      'x-gs-client-sig': '83468c1b194a5f310082db9b0bf2b2393dd9fd0f2a42ed1a31473be8f2ceb565',
    });
  });

  it("takes Vercel's x-real-ip, then the first X-Forwarded-For entry, and nothing that isn't an address", () => {
    expect(visitorIpFrom(new Headers({ 'x-real-ip': '2001:db8::1', 'x-forwarded-for': '9.9.9.9' }))).toBe('2001:db8::1');
    expect(visitorIpFrom(new Headers({ 'x-forwarded-for': '198.51.100.4, 10.0.0.1' }))).toBe('198.51.100.4');
    expect(visitorIpFrom(new Headers({ 'x-real-ip': '<script>' }))).toBeNull();
    expect(visitorIpFrom(new Headers())).toBeNull();
  });

  it('sends nothing without CLIENT_IP_SIGNING_KEY, so the api keeps its shared caps', async () => {
    incoming.headers = new Headers({ 'x-real-ip': '198.51.100.4' });
    vi.stubEnv('CLIENT_IP_SIGNING_KEY', '');
    expect(await visitorIpHeaders()).toEqual({});
    vi.stubEnv('CLIENT_IP_SIGNING_KEY', 'k1');
    expect((await visitorIpHeaders())['x-gs-client-ip']).toBe('198.51.100.4');
  });
});
