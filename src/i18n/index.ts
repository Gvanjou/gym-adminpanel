import { en, type Dict } from './en';
import { ka } from './ka';

export type { Dict };
export const LANGS = ['ka', 'en'] as const;
export type Lang = (typeof LANGS)[number];
/** Georgian is the panel's main language (founder, 24 Nov 2026). */
export const DEFAULT_LANG: Lang = 'ka';
export const LANG_NAME: Record<Lang, string> = { ka: 'ქართული', en: 'English' };

export const isLang = (v: unknown): v is Lang => (LANGS as readonly unknown[]).includes(v);
export const dict = (lang: Lang): Dict => (lang === 'ka' ? ka : en);

/** Fills {name} places in a sentence. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
}

/** The panel shows times in Georgia's time, wherever its server runs. */
const ZONE = 'Asia/Tbilisi';
const TAG: Record<Lang, string> = { ka: 'ka-GE', en: 'en-GB' };

export const formatDateTime = (lang: Lang, iso: string) =>
  new Intl.DateTimeFormat(TAG[lang], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: ZONE }).format(new Date(iso));
export const formatDate = (lang: Lang, iso: string) => new Intl.DateTimeFormat(TAG[lang], { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONE }).format(new Date(iso));
/** The time of day in Georgia: "14:05". */
export const formatTime = (lang: Lang, iso: string) => new Intl.DateTimeFormat(TAG[lang], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: ZONE }).format(new Date(iso));
export const formatCount = (lang: Lang, n: number) => new Intl.NumberFormat(TAG[lang]).format(n);

/** A file's size in megabytes, one decimal: 1572864 → "1.5". */
export const megabytes = (lang: Lang, bytes: number) => new Intl.NumberFormat(TAG[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(bytes / (1024 * 1024));
/** A length in seconds, one decimal: 7200 → "7.2". */
export const seconds = (lang: Lang, ms: number) => new Intl.NumberFormat(TAG[lang], { maximumFractionDigits: 1 }).format(ms / 1000);

/** Tetri as lari: 2999 → "29.99 ₾" (Georgian: "29,99 ₾"), 12000 → "120 ₾". */
export function formatGel(lang: Lang, minor: number): string {
  const whole = minor % 100 === 0;
  return `${new Intl.NumberFormat(TAG[lang], { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(minor / 100)} ₾`;
}

/** How long ago (or how soon) a moment is, in words: "3 days ago", "in 2 weeks"; "just now" under a minute. */
export function formatRelative(lang: Lang, iso: string, now: number): string {
  const seconds = (Date.parse(iso) - now) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  const rtf = new Intl.RelativeTimeFormat(TAG[lang], { numeric: 'auto' });
  for (const [unit, size] of units) if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  return rtf.format(0, 'minute');
}

/** A calendar day in Georgia's time, as the key that groups a list by day: "2026-11-25". */
export const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

/** A day's heading: "Today", "Yesterday", or "Monday, 24 November". */
export function formatDay(lang: Lang, iso: string, now: number, words: { today: string; yesterday: string }): string {
  const key = dayKey(iso);
  if (key === dayKey(new Date(now).toISOString())) return words.today;
  if (key === dayKey(new Date(now - 86400000).toISOString())) return words.yesterday;
  return new Intl.DateTimeFormat(TAG[lang], { weekday: 'long', day: 'numeric', month: 'long', timeZone: ZONE }).format(new Date(iso));
}
