import { describe, expect, it } from 'vitest';

import type { CustomerProPeriod } from './api/types';
import { deleteRisk } from './customerDelete';

const now = Date.parse('2026-11-26T12:00:00.000Z');
const period = (over: Partial<CustomerProPeriod>): CustomerProPeriod => ({
  id: 'p',
  source: 'web',
  plan: 'monthly',
  startsAt: '2026-11-01T00:00:00.000Z',
  endsAt: '2026-12-01T00:00:00.000Z',
  willRenew: false,
  revokedAt: null,
  note: null,
  ...over,
});

describe('deleteRisk', () => {
  it('finds the last paid end among live periods, website or App Store', () => {
    const later = period({ source: 'apple', startsAt: '2026-12-01T00:00:00.000Z', endsAt: '2027-01-01T00:00:00.000Z' });
    expect(deleteRisk([later, period({})], now)).toEqual({ paidUntil: later.endsAt, appleRenews: false });
  });

  it('leaves out Pro we gave, ended periods and revoked ones', () => {
    const given = period({ source: 'manual', endsAt: '2027-03-01T00:00:00.000Z' });
    const ended = period({ endsAt: '2026-11-20T00:00:00.000Z' });
    const revoked = period({ revokedAt: '2026-11-10T00:00:00.000Z' });
    expect(deleteRisk([given, ended, revoked], now)).toEqual({ paidUntil: null, appleRenews: false });
  });

  it('says when an App Store subscription renews', () => {
    expect(deleteRisk([period({ source: 'apple', willRenew: true })], now).appleRenews).toBe(true);
    expect(deleteRisk([period({ source: 'web', willRenew: true })], now).appleRenews).toBe(false);
  });
});
