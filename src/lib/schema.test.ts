import { describe, expect, it } from 'vitest';

import { activeSchema, appCodeSchema, check, codeSchema, deleteCustomerSchema, inviteSchema, secondCodeSchema } from './schema';

describe('admin form schemas', () => {
  it('normalises an email and names every wrong field in one pass', () => {
    expect(check(inviteSchema, { email: ' Ana@Example.GE ', name: ' Ana ', role: 'content' })).toEqual({ ok: true, data: { email: 'ana@example.ge', name: 'Ana', role: 'content' } });
    expect(check(inviteSchema, { email: 'ana', name: '', role: 'god' })).toEqual({ ok: false, wrong: ['email', 'name', 'role'] });
  });

  it('takes a 6-digit code only, and a real true or false', () => {
    expect(check(codeSchema, { email: 'a@b.ge', code: '12345' })).toEqual({ ok: false, wrong: ['code'] });
    expect(check(codeSchema, { email: 'a@b.ge', code: ' 123456 ' }).ok).toBe(true);
    const id = '0b7e4f8a-2d3c-4e5f-8a9b-1c2d3e4f5a6b';
    expect(check(activeSchema, { staffId: id, active: 'false' })).toEqual({ ok: true, data: { staffId: id, active: false } });
    expect(check(activeSchema, { staffId: id, active: 'yes' })).toEqual({ ok: false, wrong: ['active'] });
  });

  it('wants a reason of 3 to 300 characters before a customer is deleted (plan/44 D11)', () => {
    const userId = '0b7e4f8a-2d3c-4e5f-8a9b-1c2d3e4f5a6b';
    expect(check(deleteCustomerSchema, { userId, confirmEmail: 'a@b.ge', note: ' ok ' })).toEqual({ ok: false, wrong: ['note'] });
    expect(check(deleteCustomerSchema, { userId, confirmEmail: 'a@b.ge', note: 'x'.repeat(301) })).toEqual({ ok: false, wrong: ['note'] });
    expect(check(deleteCustomerSchema, { userId, confirmEmail: 'a@b.ge', note: 'Asked by email' }).ok).toBe(true);
  });
});

describe('second-step codes', () => {
  it('takes the app’s 6 digits or a recovery code typed any way', () => {
    for (const code of ['012345', 'ABCDE-12345', 'abcde12345', ' 7KM2P-QX9RT ']) expect(check(secondCodeSchema, { code }).ok, code).toBe(true);
    for (const code of ['12345', '1234567', 'ABCD-12345', 'ABCDE_12345', '']) expect(check(secondCodeSchema, { code }).ok, code).toBe(false);
    expect(check(appCodeSchema, { code: 'ABCDE-12345' }).ok).toBe(false);
  });
});
