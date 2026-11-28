import { describe, expect, it } from 'vitest';

import type { AdminFinance, FinanceSettings, FinanceSums } from './api/types';
import { breakdown, byPlatform, monthlyRecurring, months, spanDays } from './finance';

const PRICES: AdminFinance['webPrices'] = [
  { plan: 'monthly', months: 1, priceMinor: 2999 },
  { plan: 'half_year', months: 6, priceMinor: 12000 },
  { plan: 'yearly', months: 12, priceMinor: 15000 },
];
const SETTINGS: FinanceSettings = { taxRegime: 'none', vatRegistered: false, flittFeePct: 2.5, appleCommissionPct: 15, applePrices: { monthly: null, yearly: null, lifetime: null } };
const SUMS: FinanceSums = {
  web: {
    byMonth: [
      { month: '2026-10', paidMinor: 15000, refundedMinor: 0, payments: 1 },
      { month: '2026-11', paidMinor: 100000, refundedMinor: 10000, payments: 20 },
    ],
    byPlan: [],
    byKind: [],
    byPlatform: [
      { platform: 'android', payers: 15, paidMinor: 90000, refundedMinor: 10000, payments: 16 },
      { platform: 'ios', payers: 3, paidMinor: 25000, refundedMinor: 0, payments: 5 },
    ],
    payers: 18,
  },
  apple: { byMonth: [{ month: '2026-11', purchases: 4 }], byPlan: [{ plan: 'monthly', purchases: 4 }] },
  active: { web: { monthly: 10, yearly: 2 }, apple: { monthly: 4 } },
};

describe('analytics money', () => {
  it('counts income, refunds and fees; no tax until a status is chosen', () => {
    const b = breakdown(SUMS, SETTINGS, PRICES);
    expect([b.web.gross, b.refunds, b.web.fee]).toEqual([115000, 10000, 2875]);
    // App Store: 4 monthly at the website's price (none set), Apple keeps 15 %.
    expect([b.apple.gross, b.apple.commission]).toEqual([11996, 1799]);
    expect([b.gross, b.turnover, b.fees, b.tax, b.net]).toEqual([126996, 116996, 4674, 0, 112322]);
  });

  it('estimates tax by status, and VAT when registered', () => {
    const small = breakdown(SUMS, { ...SETTINGS, taxRegime: 'small_business' }, PRICES);
    expect([small.taxBase, small.tax]).toEqual([116996, 1170]);
    const ie = breakdown(SUMS, { ...SETTINGS, taxRegime: 'entrepreneur' }, PRICES);
    expect([ie.taxBase, ie.tax]).toEqual([112322, 22464]);
    const company = breakdown(SUMS, { ...SETTINGS, taxRegime: 'company', vatRegistered: true }, PRICES);
    expect(company.vat).toBe(17847);
    expect([company.taxBase, company.tax, company.net]).toEqual([94475, 14171, 80304]);
  });

  it('uses the App Store price when set, and says when a plan has none', () => {
    const b = breakdown({ ...SUMS, apple: { byMonth: [], byPlan: [{ plan: 'monthly', purchases: 2 }, { plan: 'lifetime', purchases: 1 }] } }, { ...SETTINGS, applePrices: { monthly: 3499, yearly: null, lifetime: null } }, PRICES);
    expect([b.apple.gross, b.apple.unpriced]).toEqual([6998, 1]);
  });

  it('spreads subscriptions over their months for the monthly recurring income', () => {
    // 10 × 29.99 + 2 × 150 / 12 + 4 × 29.99 (App Store at the website price).
    expect(monthlyRecurring(SUMS, SETTINGS, PRICES)).toBe(29990 + 2500 + 11996);
  });

  it('fills every month of the span and spreads App Store income by its purchases', () => {
    const b = breakdown(SUMS, SETTINGS, PRICES);
    expect(months(SUMS, b, '2026-09-15', '2026-12-01')).toEqual([
      { month: '2026-09', web: 0, apple: 0 },
      { month: '2026-10', web: 15000, apple: 0 },
      { month: '2026-11', web: 90000, apple: 11996 },
    ]);
  });

  it('splits income by the phone that paid', () => {
    const rows = byPlatform(SUMS, breakdown(SUMS, SETTINGS, PRICES));
    expect(rows.map((r) => [r.platform, r.payers, r.income])).toEqual([['android', 15, 80000], ['ios', 3, 25000], ['app_store', 4, 11996], ['none', 0, 0]]);
  });

  it('turns a span name into days', () => {
    expect(spanDays('month', '2026-11-25')).toEqual({ from: '2026-11-01', to: '2026-11-26' });
    expect(spanDays('last_month', '2026-01-10')).toEqual({ from: '2025-12-01', to: '2026-01-01' });
    expect(spanDays('days30', '2026-11-25')).toEqual({ from: '2026-10-27', to: '2026-11-26' });
    expect(spanDays('months12', '2026-11-25')).toEqual({ from: '2025-12-01', to: '2026-11-26' });
    expect(spanDays('year', '2026-11-25')).toEqual({ from: '2026-01-01', to: '2026-11-26' });
  });
});
