/*
 * The error-report scrubber (plan/55 §3; handoff/fs1-2026-12-10-sentry-design.md §2): an allowlist, so an event is
 * rebuilt from the fields named here and nothing else, and nothing about the person leaves the panel.
 *
 * A COPY of frontend/src/features/errors/scrubEvent.ts, byte for byte from `export type Level` down (scrubEvent.test.ts
 * fails if it differs). Change the frontend file first, then this copy, the other site's and the api's.
 */

export type Level = 'fatal' | 'error' | 'warning';

export interface Frame {
  filename?: string;
  function?: string;
  lineno?: number;
  colno?: number;
}

export interface Breadcrumb {
  category: 'navigation' | 'api';
  message: string;
  timestamp?: number;
}

/** What an event may carry once scrubbed: nothing outside this type survives. */
export interface ScrubbedEvent {
  level: Level;
  release?: string;
  environment?: string;
  platform?: string;
  exception: { values: { type: string; value: string; stacktrace?: { frames: Frame[] } }[] };
  tags: Partial<Record<TagKey, string>>;
  contexts: {
    os?: { name?: string; version?: string };
    device?: { family?: string; model?: string };
    app?: { app_version?: string; app_build?: string };
  };
  breadcrumbs: Breadcrumb[];
}

/**
 * Our own tags: the payment area that alerts at once (plan/55 §4), where it happened, whether it ended the app, the
 * answer's status, our error code (a snake_case word) and the source (api, job, app, web, admin).
 */
export const TAG_KEYS = ['area', 'place', 'fatal', 'status', 'code', 'source'] as const;
export type TagKey = (typeof TAG_KEYS)[number];

const MAX_TEXT = 300;
const MAX_FRAMES = 40;
const MAX_BREADCRUMBS = 30;
const MAX_TAG = 64;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw | undefined => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : undefined);
const str = (v: unknown, max = MAX_TEXT): string | undefined => (typeof v === 'string' && v ? v.slice(0, max) : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
/** A short machine word (an OS name, a version, a release): letters, digits and . , _ - + / @ only, else dropped. */
const word = (v: unknown, max = MAX_TAG): string | undefined => {
  const s = str(v, max);
  return s && /^[\w.,+\-/@ ]+$/.test(s) ? s : undefined;
};

/**
 * A message as it may leave: anything a person could have typed or that names them is replaced. Quoted values are
 * what code interpolates into messages, so they go whole; text in Georgian or Russian is the app's or the person's
 * words, never code; then emails, our tokens, JWTs, bearer keys, ids (uuids, long letter-and-digit tokens: orders,
 * transactions, chats), phone numbers, codes and long numbers (Legal 39 §1.3.3).
 */
export function scrubText(text: string, max = MAX_TEXT): string {
  return text
    .replace(/"[^"]*"|'[^']*'|`[^`]*`|«[^»]*»|„[^“”]*[“”]|“[^”]*”/g, '[text]')
    .replace(/[Ⴀ-ჿᲐ-ᲿЀ-ӿ][Ⴀ-ჿᲐ-ᲿЀ-ӿ\s.,!?:;-]*/g, '[text]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g, '[token]')
    .replace(/\bgb[adw]_[A-Za-z0-9_-]{8,}/g, '[token]')
    .replace(/\b(Bearer|apikey|token|key|secret|password)([\s:=]+)[^\s,;]+/gi, '$1$2[token]')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]')
    .replace(/\b(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{12,}\b/g, '[id]')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '#')
    .replace(/\b(?=[A-Z0-9-]*\d)(?=[A-Z0-9-]*[A-Z])[A-Z0-9-]{4,}\b/g, '[code]')
    .replace(/\d{4,}/g, '#')
    .slice(0, max);
}

/**
 * A path as a route: no query or fragment, and every id-like segment (digits, uuids, long mixed tokens) as `:id`,
 * so `/v1/exercises/8f2c…?q=pain` is `/v1/exercises/:id`. Anything that is not a plain path segment goes too.
 */
export function routeTemplate(path: string): string {
  let p = path;
  try {
    if (/^[a-z]+:\/\//i.test(p)) p = new URL(p).pathname;
  } catch {
    return '/';
  }
  p = p.split(/[?#]/)[0] ?? '';
  const segments = p.split('/').map((s) => {
    if (!s) return s;
    if (/^\[.+\]$/.test(s) || /^\(.+\)$/.test(s)) return s;
    if (/^v\d{1,2}$/.test(s)) return s;
    if (/\d/.test(s) || s.length > 24 || !/^[a-z_-]+$/i.test(s)) return ':id';
    return s;
  });
  return segments.join('/').slice(0, 120) || '/';
}

/** A file in a stack as a project path: never the phone's or the server's own directories. */
function fileName(v: unknown): string | undefined {
  const s = str(v, 400);
  if (!s) return undefined;
  const clean = s.split(/[?#]/)[0] ?? '';
  const at = clean.search(/\/(src|app|node_modules|_next|static|chunks)\//);
  return (at >= 0 ? clean.slice(at) : (clean.split('/').pop() ?? '')).slice(0, 160) || undefined;
}

function frames(v: unknown): Frame[] {
  const list = Array.isArray(v) ? v : [];
  return list.slice(-MAX_FRAMES).flatMap((f) => {
    const o = obj(f);
    if (!o) return [];
    const frame: Frame = {
      filename: fileName(o.filename ?? o.abs_path),
      function: word(o.function, 120),
      lineno: num(o.lineno),
      colno: num(o.colno),
    };
    return [frame];
  });
}

function exception(raw: Raw, quiet: boolean): ScrubbedEvent['exception'] {
  const values = (Array.isArray(obj(raw.exception)?.values) ? (obj(raw.exception)!.values as unknown[]) : []).slice(-3);
  const out = values.flatMap((v) => {
    const o = obj(v);
    if (!o) return [];
    const stack = obj(o.stacktrace);
    return [
      {
        type: word(o.type, 80) ?? 'Error',
        value: quiet ? '' : scrubText(str(o.value, 2000) ?? ''),
        ...(stack ? { stacktrace: { frames: frames(stack.frames) } } : null),
      },
    ];
  });
  // A message-only event (captureMessage) keeps its text, scrubbed, as the error's value.
  if (!out.length) out.push({ type: 'Error', value: quiet ? '' : scrubText(str(raw.message, 2000) ?? '') });
  return { values: out };
}

function breadcrumbs(v: unknown): Breadcrumb[] {
  const list = Array.isArray(v) ? v : [];
  return list.slice(-MAX_BREADCRUMBS).flatMap((b): Breadcrumb[] => {
    const o = obj(b);
    if (!o) return [];
    const data = obj(o.data) ?? {};
    const timestamp = num(o.timestamp);
    if (o.category === 'navigation') {
      const to = str(data.to, 400) ?? str(o.message, 400);
      return to ? [{ category: 'navigation', message: routeTemplate(to), timestamp }] : [];
    }
    if (o.category === 'api' || o.category === 'fetch' || o.category === 'xhr') {
      const method = word(data.method, 8)?.toUpperCase();
      const url = str(data.url, 400);
      const status = num(data.status_code);
      if (!method || !url) return [];
      return [{ category: 'api', message: `${method} ${routeTemplate(url)}${status !== undefined ? ` ${status}` : ''}`, timestamp }];
    }
    // Console lines, touches with their text, anything else: never sent.
    return [];
  });
}

/**
 * Each tag's only allowed values: a value that could be an identifier (an account, device, order, transaction or chat
 * id) has no way through (Legal 39 §1.3.3). Our error codes are lowercase words with no digits; place is a route.
 */
const TAG_VALUES: Record<Exclude<TagKey, 'place'>, RegExp> = {
  area: /^payment$/,
  fatal: /^(true|false)$/,
  status: /^\d{3}$/,
  code: /^[a-z]+(_[a-z]+)*$/,
  source: /^(api|job|app|web|admin)$/,
};

function tags(v: unknown): ScrubbedEvent['tags'] {
  const o = obj(v) ?? {};
  const out: ScrubbedEvent['tags'] = {};
  for (const k of TAG_KEYS) {
    const raw = o[k];
    const value = typeof raw === 'boolean' || typeof raw === 'number' ? String(raw) : str(raw, MAX_TAG);
    if (value === undefined) continue;
    if (k === 'place') out.place = routeTemplate(value).slice(0, MAX_TAG);
    else if (TAG_VALUES[k].test(value)) out[k] = value;
  }
  return out;
}

/**
 * Routes where an error's message could carry what a person wrote or their body's data: there only the error's type,
 * its frames and the route are kept, never its message (Legal 39 §1.3.4).
 */
const QUIET_ROUTES = /(^|\/)(coach|chat|food|meals?|workouts?|body|account)(\/|$)/;

function contexts(v: unknown): ScrubbedEvent['contexts'] {
  const o = obj(v) ?? {};
  const os = obj(o.os);
  const device = obj(o.device);
  const app = obj(o.app);
  const out: ScrubbedEvent['contexts'] = {};
  if (os) out.os = { name: word(os.name), version: word(os.version) };
  if (device) out.device = { family: word(device.family), model: word(device.model) };
  if (app) out.app = { app_version: word(app.app_version), app_build: word(app.app_build) };
  return out;
}

/**
 * Rebuilds an event from the allowlist. Transactions, replays, profiles, sessions, user feedback and anything else that
 * is not an error are dropped (null): they stay off (plan/55 §1; Legal 39 §1.3.5). Never a user, a request (URL, query, headers, cookies, body), an
 * answer, extra data, a server name or any context not named above.
 */
export function scrubEvent(event: unknown): ScrubbedEvent | null {
  const raw = obj(event);
  if (!raw) return null;
  if (raw.type !== undefined && raw.type !== 'event') return null;
  const level: Level = raw.level === 'fatal' ? 'fatal' : raw.level === 'warning' ? 'warning' : 'error';
  const kept = tags(raw.tags);
  return {
    level,
    release: word(raw.release, 80),
    environment: word(raw.environment, 32),
    platform: word(raw.platform, 32),
    exception: exception(raw, QUIET_ROUTES.test(kept.place ?? '')),
    tags: kept,
    contexts: contexts(raw.contexts),
    breadcrumbs: breadcrumbs(raw.breadcrumbs),
  };
}
