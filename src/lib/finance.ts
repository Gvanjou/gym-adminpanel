import type { AdminFinance, FinancePlatform, FinanceSettings, FinanceSums, TaxRegime } from './api/types';

/*
 * The Analytics section's arithmetic: what came in, what the payment providers kept, VAT, an estimate
 * of tax, and what is left, for a span of days. Money is in tetri. It is an estimate for planning, not a
 * tax return: rates are the settings', and App Store income is estimated from purchases and prices
 * (Apple's own statements are the record).
 */

/** The share of profit or turnover each status pays (Georgia): see TaxRegime. */
export const TAX_RATE: Record<TaxRegime, number> = { none: 0, small_business: 0.01, entrepreneur: 0.2, company: 0.15 };
/** VAT is 18 % and is inside the price: a payer's 118 holds 18 of VAT. */
export const VAT_SHARE = 18 / 118;
const APPLE_MONTHS: Record<string, number> = { monthly: 1, yearly: 12 };

export interface Breakdown {
  web: { gross: number; refunds: number; fee: number; payments: number; payers: number };
  apple: { gross: number; commission: number; purchases: number; /** a purchase whose price isn't known (lifetime without a price) */ unpriced: number };
  gross: number;
  refunds: number;
  /** gross − refunds: what customers paid and kept paid. */
  turnover: number;
  vat: number;
  fees: number;
  /** What the tax is a share of, for the chosen status. */
  taxBase: number;
  taxRate: number;
  tax: number;
  /** turnover − VAT − fees − tax: what the business keeps. */
  net: number;
}

const round = (n: number) => Math.round(n);

/** The App Store's price for a plan, in tetri: the settings' price, else the website's for the same plan; null when unknown. */
export function applePrice(plan: string, settings: FinanceSettings, webPrices: AdminFinance['webPrices']): number | null {
  const own = settings.applePrices[plan as keyof FinanceSettings['applePrices']];
  if (own) return own;
  return webPrices.find((p) => p.plan === plan)?.priceMinor ?? null;
}

export function breakdown(s: FinanceSums, settings: FinanceSettings, webPrices: AdminFinance['webPrices']): Breakdown {
  const webGross = s.web.byMonth.reduce((n, m) => n + m.paidMinor, 0);
  const refunds = s.web.byMonth.reduce((n, m) => n + m.refundedMinor, 0);
  const payments = s.web.byMonth.reduce((n, m) => n + m.payments, 0);
  let appleGross = 0;
  let unpriced = 0;
  for (const p of s.apple.byPlan) {
    const price = applePrice(p.plan, settings, webPrices);
    if (price === null) unpriced += p.purchases;
    else appleGross += price * p.purchases;
  }
  const purchases = s.apple.byPlan.reduce((n, p) => n + p.purchases, 0);
  // Flitt keeps its fee on every payment, refunded or not; Apple's commission is on what it sold.
  const fee = round((webGross * settings.flittFeePct) / 100);
  const commission = round((appleGross * settings.appleCommissionPct) / 100);
  const gross = webGross + appleGross;
  const turnover = gross - refunds;
  const vat = settings.vatRegistered ? round(turnover * VAT_SHARE) : 0;
  const fees = fee + commission;
  const taxRate = TAX_RATE[settings.taxRegime];
  // Small business: a share of turnover; an entrepreneur or a company: a share of profit (here, what is left after VAT and fees).
  const taxBase = settings.taxRegime === 'none' ? 0 : Math.max(0, settings.taxRegime === 'small_business' ? turnover - vat : turnover - vat - fees);
  const tax = round(taxBase * taxRate);
  return {
    web: { gross: webGross, refunds, fee, payments, payers: s.web.payers },
    apple: { gross: appleGross, commission, purchases, unpriced },
    gross,
    refunds,
    turnover,
    vat,
    fees,
    taxBase,
    taxRate,
    tax,
    net: turnover - vat - fees - tax,
  };
}

/** The monthly recurring income of the subscriptions running now: each one's price spread over its months. */
export function monthlyRecurring(s: FinanceSums, settings: FinanceSettings, webPrices: AdminFinance['webPrices']): number {
  let total = 0;
  for (const [plan, n] of Object.entries(s.active.web)) {
    const p = webPrices.find((x) => x.plan === plan);
    if (p) total += (p.priceMinor / p.months) * n;
  }
  for (const [plan, n] of Object.entries(s.active.apple)) {
    const price = applePrice(plan, settings, webPrices);
    const months = APPLE_MONTHS[plan];
    if (price !== null && months) total += (price / months) * n;
  }
  return round(total);
}

export interface MonthRow {
  month: string;
  web: number; // paid − refunded
  apple: number; // estimated
}

/** Income month by month for the chart, every month of the span present (zeros where nothing came in). */
export function months(s: FinanceSums, b: Breakdown, from: string, to: string): MonthRow[] {
  const perApple = b.apple.purchases ? b.apple.gross / b.apple.purchases : 0;
  const out: MonthRow[] = [];
  const end = new Date(`${to}T00:00:00Z`);
  for (let d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`); d < end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const month = d.toISOString().slice(0, 7);
    const w = s.web.byMonth.find((m) => m.month === month);
    const a = s.apple.byMonth.find((m) => m.month === month);
    out.push({ month, web: w ? w.paidMinor - w.refundedMinor : 0, apple: round((a?.purchases ?? 0) * perApple) });
  }
  return out;
}

export interface PlatformRow {
  platform: FinancePlatform | 'app_store';
  payers: number;
  income: number; // paid − refunded; App Store estimated
}

/** Income by the phone that paid: website payers by the phone they use, App Store purchases as iPhone. */
export function byPlatform(s: FinanceSums, b: Breakdown): PlatformRow[] {
  const row = (p: FinancePlatform): PlatformRow => {
    const r = s.web.byPlatform.find((x) => x.platform === p);
    return { platform: p, payers: r?.payers ?? 0, income: r ? r.paidMinor - r.refundedMinor : 0 };
  };
  return [row('android'), row('ios'), { platform: 'app_store', payers: b.apple.purchases, income: b.apple.gross }, row('none')];
}

/** Two periods side by side, for "up 12 % on the span before". */
export function bothPeriods(f: AdminFinance) {
  return { now: breakdown(f.current, f.settings, f.webPrices), before: breakdown(f.previous, f.settings, f.webPrices) };
}

/** The spans the section offers, as [from, to) days in Tbilisi time relative to `today` (YYYY-MM-DD). */
export type SpanKey = 'month' | 'last_month' | 'days30' | 'months3' | 'months12' | 'year';
export const SPANS: readonly SpanKey[] = ['month', 'last_month', 'days30', 'months3', 'months12', 'year'];

export function spanDays(key: SpanKey, today: string): { from: string; to: string } {
  const t = new Date(`${today}T00:00:00Z`);
  const y = t.getUTCFullYear();
  const m = t.getUTCMonth();
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const tomorrow = day(new Date(t.getTime() + 86_400_000));
  switch (key) {
    case 'month':
      return { from: day(new Date(Date.UTC(y, m, 1))), to: tomorrow };
    case 'last_month':
      return { from: day(new Date(Date.UTC(y, m - 1, 1))), to: day(new Date(Date.UTC(y, m, 1))) };
    case 'days30':
      return { from: day(new Date(t.getTime() - 29 * 86_400_000)), to: tomorrow };
    case 'months3':
      return { from: day(new Date(Date.UTC(y, m - 2, 1))), to: tomorrow };
    case 'months12':
      return { from: day(new Date(Date.UTC(y, m - 11, 1))), to: tomorrow };
    case 'year':
      return { from: day(new Date(Date.UTC(y, 0, 1))), to: tomorrow };
  }
}
