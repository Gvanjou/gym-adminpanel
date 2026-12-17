import { describe, expect, it } from 'vitest';

import { dict } from '@/i18n';
import { BEFORE_CAMPAIGNS_ID } from '@/lib/api/types';

import { adminOnly, codeInputFrom, countedState, createRequestFrom, dayOf, makesAnyCode, PASS_LENGTHS, periodOf, rowState, ruleText, shortPass, summaryText, updateRequestFrom, wrongLine } from './campaign';

const en = dict('en');
const discount = { name: 'Gym X January', kind: 'discount', unit: 'percent', amount: '20', uses: '100', plan_monthly: 'on', plan_half_year: 'on', plan_yearly: 'on', codeChoice: 'random' };

describe('New campaign: what the server is sent', () => {
  it('a full pass is a random code for the days and phones chosen, never a word or an Apple note', () => {
    const r = createRequestFrom({ name: ' Gym X ', kind: 'pass', days: 'lifetime', phones: '5', codeChoice: 'word', word: 'GYMX', appleOffer: 'x' });
    expect(r).toEqual({ ok: true, request: { name: 'Gym X', kind: 'pass', code: { kind: 'pass', days: null, maxUses: 5 } } });
  });

  it('a discount sends percent or the GEL price, its plans, its limit and the word as people type it', () => {
    expect(createRequestFrom({ ...discount, codeChoice: 'word', word: 'gym-x 20' })).toMatchObject({ ok: true, request: { code: { kind: 'discount', percent: 20, plans: ['monthly', 'half_year', 'yearly'], maxUses: 100, word: 'GYMX20' } } });
    const gel = createRequestFrom({ ...discount, unit: 'gel', amount: '23,99', noLimit: 'on', plan_half_year: '' });
    expect(gel).toMatchObject({ ok: true, request: { code: { priceGel: 23.99, plans: ['monthly', 'yearly'], maxUses: null } } });
    expect(gel.ok && 'percent' in gel.request.code).toBe(false);
  });

  it('a 100 % or word code keeps its limit even with "No limit" ticked (security review L1)', () => {
    expect(createRequestFrom({ ...discount, amount: '100', noLimit: 'on' })).toMatchObject({ ok: true, request: { code: { maxUses: 100 } } });
    expect(createRequestFrom({ ...discount, codeChoice: 'word', word: 'GYMX', noLimit: 'on' })).toMatchObject({ ok: true, request: { code: { maxUses: 100 } } });
  });

  it('dates are whole Tbilisi days: the first from its start, the last to its end; empty means now and no end', () => {
    const r = createRequestFrom({ ...discount, startsAt: '2027-01-03', endsAt: '2027-01-31' });
    expect(r).toMatchObject({ ok: true, request: { startsAt: '2027-01-03T00:00:00+04:00', endsAt: '2027-01-31T23:59:59+04:00' } });
    expect(r.ok && r.request.partner).toBeUndefined();
    expect(dayOf('2027-01-31T23:59:59+04:00')).toBe('2027-01-31');
  });

  it('names every wrong field at once', () => {
    const r = createRequestFrom({ kind: 'discount', unit: 'percent', amount: '4', uses: '0', codeChoice: 'word', word: 'AB', startsAt: '2027-02-01', endsAt: '2027-01-31' });
    expect(r).toEqual({ ok: false, wrong: expect.arrayContaining(['name', 'amount', 'uses', 'plans', 'word', 'endsAt']) });
    expect(createRequestFrom({ name: 'x' })).toEqual({ ok: false, wrong: ['kind'] });
    expect(codeInputFrom('discount', { ...discount, amount: '101' })).toEqual({ ok: false, wrong: ['amount'] });
  });

  it('Edit sends empty notes so the server clears them, and never an Apple note for a pass', () => {
    expect(updateRequestFrom({ name: 'A', partner: '', appleOffer: 'x' }, 'pass')).toEqual({ ok: true, request: { name: 'A', partner: '', arrangement: '', startsAt: '', endsAt: '' } });
  });

  it('Edit on "Before campaigns" sends only the name and the note, whatever else the form holds', () => {
    expect(updateRequestFrom({ id: BEFORE_CAMPAIGNS_ID, name: 'Old codes', arrangement: 'x', partner: 'P', endsAt: '2027-01-01' }, 'pass')).toEqual({ ok: true, request: { name: 'Old codes', arrangement: 'x' } });
  });
});

describe('what the staff member reads', () => {
  it('the summary says what will exist', () => {
    expect(summaryText('en', en, { ...discount, codeChoice: 'word', word: 'gymx20' })).toBe('Discount: 20 % off the first payment, all plans, code GYMX20, 100 uses, no end date.');
    expect(summaryText('en', en, { ...discount, noLimit: 'on', plan_half_year: '', plan_yearly: '' })).toBe('Discount: 20 % off the first payment, Monthly, a random code, no limit on uses, no end date.');
    expect(summaryText('en', en, { kind: 'pass', days: '30', phones: '1' })).toBe('Full pass: 30 days of Pro, 1 phone, a random code, no end date.');
    expect(summaryText('en', en, { name: 'x' })).toBeNull();
  });

  it("a code's rule in words", () => {
    expect(ruleText('en', en, { kind: 'discount', percent: null, priceGel: 23.99, plans: ['monthly', 'yearly'], firstPaymentOnly: true })).toBe('First payment 23.99 ₾ · Monthly, Yearly');
    expect(ruleText('en', en, { kind: 'pass', days: 30 })).toBe('30 days of Pro');
  });

  it('an active campaign with every use taken reads "All used"; no limit never does', () => {
    expect(rowState({ state: 'active', uses: 100, maxUses: 100 })).toBe('all_used');
    expect(rowState({ state: 'active', uses: 500, maxUses: null })).toBe('active');
    expect(rowState({ state: 'ended', uses: 100, maxUses: 100 })).toBe('ended');
  });
});

describe('codes only an owner or administrator may make (the leader, 10 Dec)', () => {
  const t = dict('en').campaigns;
  const discount = { kind: 'discount', unit: 'percent', amount: '20', uses: '100', plan_monthly: 'on', codeChoice: 'random' };
  const reason = (kind: 'pass' | 'discount', v: Record<string, string>) => {
    const r = codeInputFrom(kind, v);
    return r.ok ? adminOnly(r.code) : 'invalid';
  };

  it("names the api's reason, the first that applies", () => {
    expect(reason('discount', { ...discount, amount: '100' })).toBe('full_discount');
    expect(reason('discount', { ...discount, amount: '100', noLimit: 'on' })).toBe('full_discount');
    expect(reason('discount', { ...discount, noLimit: 'on' })).toBe('unlimited_uses');
    expect(reason('discount', { ...discount, amount: '99' })).toBeNull();
    expect(reason('discount', { ...discount, unit: 'gel', amount: '9.99' })).toBeNull();
    expect(reason('pass', { days: '90', phones: '1' })).toBe('long_pass');
    expect(reason('pass', { days: 'lifetime', phones: '1' })).toBe('long_pass');
    expect(reason('pass', { days: '30', phones: '1' })).toBeNull();
    expect(PASS_LENGTHS.filter(shortPass)).toEqual(['7', '30']);
  });

  it('only owner and admin make any code', () => {
    expect(['owner', 'admin', 'support', 'content', 'viewer'].map((r) => makesAnyCode(r as 'owner'))).toEqual([true, true, false, false, false]);
  });

  it('refuses a limited role with the line under the field the reason is about', () => {
    for (const [v, field, line] of [
      [{ ...discount, amount: '100' }, 'amount', t.adminOnly.full_discount],
      [{ ...discount, noLimit: 'on' }, 'uses', t.adminOnly.unlimited_uses],
      [{ name: 'Gym X', kind: 'pass', days: 'lifetime', phones: '1' }, 'days', t.adminOnly.long_pass],
    ] as const) {
      const r = createRequestFrom({ name: 'Gym X', ...v }, true);
      expect(r).toEqual({ ok: false, wrong: [field] });
      expect(wrongLine(t, field, { name: 'Gym X', ...v }, true)).toBe(line);
    }
    expect(createRequestFrom({ name: 'Gym X', ...discount, amount: '100' }).ok).toBe(true);
  });

  it('keeps the ordinary line when the field is wrong for another reason', () => {
    expect(wrongLine(t, 'amount', { ...discount, amount: '3' }, true)).toBe(t.wrong.percent);
    expect(wrongLine(t, 'uses', { ...discount, uses: '0' }, true)).toBe(t.wrong.uses);
  });
});

describe('periodOf (Legal 73 statement)', () => {
  // 1 Jan 02:00 in Tbilisi is still 31 Dec in UTC: the month is Tbilisi's.
  const newYear = new Date('2026-12-31T22:00:00Z');

  it('keeps the asked days when they are real, in order and at most a year apart', () => {
    expect(periodOf('2026-11-01', '2026-11-30', newYear)).toEqual({ from: '2026-11-01', to: '2026-11-30', wrong: false });
    expect(periodOf('2026-12-05', '2026-12-05', newYear)).toEqual({ from: '2026-12-05', to: '2026-12-05', wrong: false });
  });

  it('falls back to last Tbilisi month, saying so only when days were asked', () => {
    expect(periodOf(undefined, undefined, newYear)).toEqual({ from: '2026-12-01', to: '2026-12-31', wrong: false });
    for (const [from, to] of [['2026-11-31', '2026-12-01'], ['2026-12-02', '2026-12-01'], ['2025-11-01', '2026-11-30'], ['2026-11-01', undefined]]) {
      expect(periodOf(from, to, newYear)).toEqual({ from: '2026-12-01', to: '2026-12-31', wrong: true });
    }
    expect(periodOf(undefined, undefined, new Date('2026-03-10T09:00:00Z'))).toMatchObject({ from: '2026-02-01', to: '2026-02-28' });
  });
});

describe('counted for partner pay: provisional, then final (agreement v0.3 §5.2)', () => {
  // November's statement: refunds within 14 days still come off through 15 December, Tbilisi time.
  it('is provisional through the 15th day after the period ends', () => {
    expect(countedState('2026-11-30', new Date('2026-12-15T23:59:00+04:00'))).toEqual({ final: false, until: '2026-12-15' });
    expect(countedState('2026-11-30', new Date('2026-12-01T10:00:00+04:00')).final).toBe(false);
  });

  it('is final from the next Tbilisi day on', () => {
    expect(countedState('2026-11-30', new Date('2026-12-16T00:00:00+04:00'))).toEqual({ final: true, until: '2026-12-15' });
    // 21:00 UTC on 15 Dec is already 16 Dec in Tbilisi.
    expect(countedState('2026-11-30', new Date('2026-12-15T21:00:00Z')).final).toBe(true);
  });

  it('crosses a year end', () => {
    expect(countedState('2026-12-31', new Date('2027-01-15T12:00:00+04:00'))).toEqual({ final: false, until: '2027-01-15' });
  });
});
