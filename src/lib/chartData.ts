import { fill, formatCount, formatGel, type Dict, type Lang } from '@/i18n';

import type { AdminDashboard, DashboardDay, IncomeResponse } from './api/types';
import { compact, niceTicks } from './chart';
import type { ChartPoint, ChartTick } from '@/components/charts';

/*
 * The dashboard's and the payments page's numbers as chart points: every label and number is worded
 * here, on the server, in the member's language, so the charts in the browser only place them.
 */

const TAG: Record<Lang, string> = { ka: 'ka-GE', en: 'en-GB' };
// A day or a month from the server is a calendar date in Tbilisi already: read it as UTC so it never shifts.
const date = (lang: Lang, options: Intl.DateTimeFormatOptions, iso: string) => new Intl.DateTimeFormat(TAG[lang], { ...options, timeZone: 'UTC' }).format(new Date(iso));

export const dayLabel = (lang: Lang, day: string) => date(lang, { weekday: 'short', day: 'numeric', month: 'short' }, `${day}T00:00:00Z`);
export const dayShort = (lang: Lang, day: string) => date(lang, { day: 'numeric', month: 'short' }, `${day}T00:00:00Z`);
export const monthLabel = (lang: Lang, month: string) => date(lang, { month: 'long', year: 'numeric' }, `${month}-01T00:00:00Z`);
export const monthShort = (lang: Lang, month: string) => date(lang, { month: 'short' }, `${month}-01T00:00:00Z`);

export interface Chart {
  points: ChartPoint[];
  ticks: ChartTick[];
}

/** One daily count as a line chart's points and axis. */
export function dayChart(lang: Lang, days: DashboardDay[], key: Exclude<keyof DashboardDay, 'day'>, name: string): Chart {
  const ticks = niceTicks(Math.max(0, ...days.map((d) => d[key])));
  return {
    points: days.map((d) => ({ label: dayLabel(lang, d.day), short: dayShort(lang, d.day), value: d[key], rows: [{ text: formatCount(lang, d[key]), name }] })),
    ticks: ticks.map((value) => ({ value, text: compact(value) })),
  };
}

type Month = NonNullable<AdminDashboard['money']>['income']['months'][number] | IncomeResponse['months'][number];

/** Income by month (paid minus refunded) as columns, oldest first; the tooltip also says what was refunded and how many payments. */
export function incomeChart(lang: Lang, months: Month[], d: Dict['dashboard']): Chart {
  const sorted = [...months].sort((a, b) => a.month.localeCompare(b.month));
  const net = (m: Month) => Math.max(0, m.paidMinor - m.refundedMinor) / 100;
  const ticks = niceTicks(Math.max(0, ...sorted.map(net)));
  return {
    points: sorted.map((m) => ({
      label: monthLabel(lang, m.month),
      short: monthShort(lang, m.month),
      value: net(m),
      rows: [
        { text: formatGel(lang, m.paidMinor - m.refundedMinor), name: d.incomeName },
        ...(m.refundedMinor ? [{ text: formatGel(lang, m.refundedMinor), name: d.refundedName }] : []),
        { text: formatCount(lang, m.payments), name: d.paymentsName },
      ],
    })),
    ticks: ticks.map((value) => ({ value, text: compact(value) })),
  };
}

/** "12 months: 4 279,70 ₾" for the income chart's heading. */
export const incomeTotal = (lang: Lang, months: Month[], d: Dict['dashboard']) => fill(d.incomeAside, { amount: formatGel(lang, months.reduce((n, m) => n + m.paidMinor - m.refundedMinor, 0)) });
