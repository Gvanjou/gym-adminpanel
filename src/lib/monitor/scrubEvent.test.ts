import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { scrubEvent } from './scrubEvent';

/** What a person could leak through an error in the panel, each a value that must never be sent. */
const PERSONAL = {
  email: 'nika.beridze@example.ge',
  phone: '+995 555 12 34 56',
  name: 'Nika Beridze',
  token: 'gbw_9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c',
  jwt: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJl',
  signInCode: '482913',
  promoCode: 'SUMMER20',
  pain: 'sharp pain in my left knee',
  food: 'two khachapuri and a beer',
  coach: 'I feel dizzy after squats, should I stop?',
  georgian: 'მუხლი მტკივა',
  card: '4111 1111 1111 1111',
};

/** A raw event as Next's SDK would build it on the server: the request, its body and the answer included. */
function rawEvent() {
  return {
    level: 'error',
    environment: 'production',
    platform: 'node',
    message: `Checkout failed for ${PERSONAL.email}`,
    server_name: 'vercel-fra1-abc',
    user: { email: PERSONAL.email, username: PERSONAL.name, ip_address: '85.114.10.20' },
    request: {
      url: `https://gymup.ge/ka/account/pro?plan=yearly&promo=${PERSONAL.promoCode}&email=${PERSONAL.email}`,
      method: 'POST',
      headers: { cookie: `__Host-gs_session=${PERSONAL.token}; __Host-gs_promo=${PERSONAL.promoCode}`, authorization: `Bearer ${PERSONAL.jwt}` },
      data: { firstName: 'Nika', lastName: 'Beridze', phone: PERSONAL.phone, promo: PERSONAL.promoCode, card: PERSONAL.card },
    },
    extra: { answer: { body: `{"email":"${PERSONAL.email}","code":"${PERSONAL.signInCode}"}` }, coach: PERSONAL.coach, food: PERSONAL.food },
    contexts: { response: { status_code: 500, body: PERSONAL.pain }, runtime: { name: 'node' }, trace: { trace_id: 'abc' }, culture: { locale: 'ka-GE' } },
    tags: { area: 'payment', place: '/[lang]/account/pro', source: 'web', promo: PERSONAL.promoCode },
    exception: {
      values: [
        {
          type: 'Error',
          value: `Flitt refused "${PERSONAL.name}" ${PERSONAL.email} ${PERSONAL.phone} card ${PERSONAL.card} code ${PERSONAL.signInCode} promo ${PERSONAL.promoCode} token=${PERSONAL.token} ${PERSONAL.jwt} ${PERSONAL.georgian}`,
          stacktrace: { frames: [{ filename: '/var/task/.next/server/chunks/ssr/src/server/actions.ts', function: 'startCheckout', lineno: 88, colno: 3, vars: { email: PERSONAL.email } }] },
        },
      ],
    },
    breadcrumbs: [
      { category: 'console', message: `pain: ${PERSONAL.pain}` },
      { category: 'ui.input', message: PERSONAL.coach },
      { category: 'navigation', data: { from: '/ka', to: `/ka/account/pro?promo=${PERSONAL.promoCode}` } },
      { category: 'fetch', data: { method: 'POST', url: `https://api.gymup.ge/v1/web/checkout?email=${PERSONAL.email}`, status_code: 409, request_body: PERSONAL.card } },
    ],
  };
}

describe('scrubEvent in the panel', () => {
  it('lets none of the personal values through, wherever they were', () => {
    const out = JSON.stringify(scrubEvent(rawEvent()));
    for (const leak of Object.values(PERSONAL)) expect(out).not.toContain(leak);
    for (const part of ['nika', 'Nika', 'Beridze', 'knee', 'khachapuri', 'dizzy', '555', '1111', '482913', 'SUMMER', '85.114', 'vercel']) expect(out).not.toContain(part);
  });

  it('keeps the cause: the type, the frame as a project path, the tags and the steps as routes', () => {
    const out = scrubEvent(rawEvent())!;
    expect(out.exception.values[0]?.stacktrace?.frames).toEqual([{ filename: '/chunks/ssr/src/server/actions.ts', function: 'startCheckout', lineno: 88, colno: 3 }]);
    expect(out.tags).toEqual({ area: 'payment', place: '/[lang]/account/pro', source: 'web' });
    expect(out.breadcrumbs.map((b) => b.message)).toEqual(['/ka/account/pro', 'POST /v1/web/checkout 409']);
    expect(out.contexts).toEqual({});
  });
});

describe("Legal 39's conditions (handoff/legal-39-sentry.md §1.3)", () => {
  const ids = {
    account: '3f1c2b9a-7d4e-4f10-9a2b-6c5d4e3f2a1b',
    device: 'dev_8F2C1D9E7A6B5C4D',
    order: 'gymup_ord_20261210_77f3a9',
    flitt: '1458822931',
    apple: '2000000812345678',
    chat: 'chat_a9b8c7d6e5f4a3b2',
  };

  it('§1.3.3: no account, device, order, transaction or chat id survives, in a tag or the message', () => {
    const tagged = Object.fromEntries(['area', 'place', 'fatal', 'status', 'code', 'source'].map((k, i) => [k, Object.values(ids)[i]]));
    const out = JSON.stringify(scrubEvent({ ...rawEvent(), tags: tagged, exception: { values: [{ type: 'Error', value: `order ${ids.order} for ${ids.account} on ${ids.device}: Flitt ${ids.flitt}, Apple ${ids.apple}, ${ids.chat}` }] } }));
    for (const id of Object.values(ids)) expect(out).not.toContain(id);
  });

  it('§1.3.3: a tag keeps only its allowed values', () => {
    const out = scrubEvent({ tags: { area: 'payment', fatal: true, status: 503, code: 'flitt_create_failed', source: 'api' } })!;
    expect(out.tags).toEqual({ area: 'payment', fatal: 'true', status: '503', code: 'flitt_create_failed', source: 'api' });
    const bad = scrubEvent({ tags: { area: 'coach', fatal: 'yes', status: '5030', code: 'TypeError', source: 'nika' } })!;
    expect(bad.tags).toEqual({});
  });

  it('§1.3.4: a message is cut to 300 characters after scrubbing', () => {
    const out = scrubEvent({ exception: { values: [{ type: 'Error', value: 'x '.repeat(400) }] } })!;
    expect(out.exception.values[0]!.value.length).toBe(300);
  });

  it('§1.3.4: on a coach, food, workout, body or account route only the type, frames and route go', () => {
    for (const place of ['/(tabs)/coach', '/v1/coach/chat', '/food/[date]', '/v1/workouts/:id', '/body', '/[lang]/account/pro']) {
      const out = scrubEvent({ tags: { place }, exception: { values: [{ type: 'RangeError', value: 'Bad value: knee', stacktrace: { frames: [{ filename: '/var/x/src/a.ts', lineno: 1 }] } }] } })!;
      expect(out.exception.values[0]).toEqual({ type: 'RangeError', value: '', stacktrace: { frames: [{ filename: '/src/a.ts', lineno: 1 }] } });
    }
    expect(scrubEvent({ tags: { place: '/v1/plan' }, exception: { values: [{ type: 'Error', value: 'plan missing' }] } })!.exception.values[0]!.value).toBe('plan missing');
  });

  it('§1.3.5: replay, profiling, tracing, sessions and user feedback never pass', () => {
    for (const type of ['transaction', 'replay_event', 'replay_recording', 'profile', 'session', 'sessions', 'feedback', 'user_report', 'attachment']) {
      expect(scrubEvent({ ...rawEvent(), type })).toBeNull();
    }
  });

  it('§1.3.6: steps are route templates, never a deep link with its parameters', () => {
    const out = scrubEvent({ breadcrumbs: [{ category: 'navigation', data: { to: 'gymup://coach/chat/a9b8c7d6e5f4?text=my%20knee' } }] })!;
    expect(out.breadcrumbs.map((b) => b.message)).toEqual(['/chat/:id']);
  });
});

// The app's file is the source; a checkout of the panel alone has no frontend/ beside it, so the check skips there.
const SOURCE = resolve(process.cwd(), '../frontend/src/features/errors/scrubEvent.ts');
const body = (text: string) => text.slice(text.indexOf('\nexport type Level ='));

describe.skipIf(!existsSync(SOURCE))('this copy', () => {
  it("matches the app's scrubber byte for byte below its header", () => {
    expect(body(readFileSync(resolve(process.cwd(), 'src/lib/monitor/scrubEvent.ts'), 'utf8'))).toBe(body(readFileSync(SOURCE, 'utf8')));
  });
});
