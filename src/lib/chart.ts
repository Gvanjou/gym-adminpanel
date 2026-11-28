/*
 * The arithmetic behind the panel's charts and stat tiles, kept apart from the drawing so it can be
 * tested: round axis steps, a change against the period before, and sums over the last days.
 */

/**
 * Round axis values from 0 up to at least `max`, in about `steps` steps of 1, 2, 2.5 or 5 times a power
 * of ten: 37 → [0, 10, 20, 30, 40]. Counts never get a fractional step. An empty chart still has an axis.
 */
export function niceTicks(max: number, steps = 4, whole = true): number[] {
  if (!(max > 0)) return whole ? [0, 1, 2, 3, 4] : [0, 0.25, 0.5, 0.75, 1];
  const rough = max / steps;
  const power = 10 ** Math.floor(Math.log10(rough));
  let step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough - 1e-9) ?? 10 * power;
  if (whole) step = Math.max(1, Math.ceil(step - 1e-9));
  const ticks: number[] = [];
  for (let v = 0; v < max + step - 1e-9; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

/** A count for an axis: 1 200 → "1.2K", 3 400 000 → "3.4M"; small numbers as they are. */
export function compact(n: number): string {
  const short = (v: number, unit: string) => `${Math.round(v * 10) / 10}${unit}`;
  if (Math.abs(n) >= 1e6) return short(n / 1e6, 'M');
  if (Math.abs(n) >= 1e3) return short(n / 1e3, 'K');
  return String(Math.round(n * 100) / 100);
}

export interface Change {
  direction: 'up' | 'down' | 'flat';
  /** Whole percent against the period before; null when that period was empty (nothing to compare with). */
  percent: number | null;
}

/** How a number moved against the same span before it. */
export function change(now: number, before: number): Change {
  if (now === before) return { direction: 'flat', percent: before === 0 ? null : 0 };
  const direction = now > before ? 'up' : 'down';
  return { direction, percent: before === 0 ? null : Math.round((Math.abs(now - before) / before) * 100) };
}

/** The sum of one count over `days` days of a daily list (oldest first), ending `skip` days before its end. */
export function sumDays<K extends string>(rows: readonly Record<K, number>[], key: K, days: number, skip = 0): number {
  const end = rows.length - skip;
  return rows.slice(Math.max(0, end - days), Math.max(0, end)).reduce((n, r) => n + r[key], 0);
}

/** A part of a whole as a whole percent; 0 when the whole is empty. */
export const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
