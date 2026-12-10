import { routeTemplate, scrubEvent, type ScrubbedEvent } from './scrubEvent';

/*
 * The panel's one error seam (plan/55; handoff/fs1-2026-12-10-sentry-design.md §1), for the server
 * (instrumentation.ts) and the browser (the error pages). Each error is scrubbed (scrubEvent.ts) and handed to the
 * error service's adapter once there is one; until then there is no sink and nothing is sent anywhere.
 */

export type Sink = (event: ScrubbedEvent) => void;
type Source = 'web' | 'admin';

const SOURCE: Source = 'admin';
/** The panel's payments and campaign pages: an error there alerts at once (plan/55 §4). */
const PAYMENT = /^\/(payments|campaigns)(\/|$)/;
const STACK_FRAMES = 40;

let sink: Sink | null = null;

/**
 * The one way out: the error service's adapter, once there is one (null stops all sending). It is where the transport
 * is chosen, so pointing it at our own tunnel instead of Sentry (Legal 39 §1.2) changes nothing else.
 */
export function setMonitorSink(next: Sink | null) {
  sink = next;
}

/** V8's "at fn (file:line:col)" and Safari's or Firefox's "fn@file:line:col" lines as frames, innermost last. */
export function parseStack(stack: string | undefined) {
  if (!stack) return [];
  const frames = stack.split('\n').flatMap((line) => {
    const m = /^\s*(?:at\s+)?(?:(.*?)\s*[@(])?((?:[a-z-]+:\/\/|\/)[^\s)]*?):(\d+):(\d+)\)?\s*$/i.exec(line);
    if (!m) return [];
    return [{ function: m[1] || undefined, filename: m[2], lineno: Number(m[3]), colno: Number(m[4]) }];
  });
  return frames.slice(0, STACK_FRAMES).reverse();
}

/** The event the error service would get, before scrubbing: Sentry's shape, so its adapter can pass it as it is. */
export function buildEvent(error: unknown, ctx: { place: string; side: 'server' | 'browser' }) {
  const e = error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Non-error thrown');
  const place = routeTemplate(ctx.place);
  return {
    level: 'error',
    environment: process.env.NODE_ENV === 'production' ? 'production' : 'development',
    platform: ctx.side === 'server' ? 'node' : 'javascript',
    exception: { values: [{ type: e.name || 'Error', value: e.message, stacktrace: { frames: parseStack(e.stack) } }] },
    tags: { place, source: SOURCE, ...(PAYMENT.test(place) ? { area: 'payment' } : null) },
    contexts: {},
    breadcrumbs: [],
  };
}

/** One caught error, on the server or in the browser. `place` is the route (its pattern or the path, never a query). */
export function captureError(error: unknown, ctx: { place: string; side: 'server' | 'browser' }) {
  if (!sink) return;
  const event = scrubEvent(buildEvent(error, ctx));
  if (event) sink(event);
}
