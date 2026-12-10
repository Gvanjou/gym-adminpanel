import { describe, expect, it } from 'vitest';

import { dict } from '@/i18n';

import { adminOnly, codeInputFrom, createRequestFrom, dayOf, makesAnyCode, PASS_LENGTHS, rowState, ruleText, shortPass, summaryText, updateRequestFrom, wrongLine } from './campaign';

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
