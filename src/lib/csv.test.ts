import { describe, expect, it } from 'vitest';

import type { AdminOrder } from './api/types';
import { csvCell, ordersCsv } from './csv';

const ORDER: AdminOrder = { id: 'o-1', userId: 'u', email: 'ana@example.ge', plan: 'monthly', kind: 'initial', amountMinor: 2999, reversedMinor: 999, status: 'reversed', test: false, createdAt: '2026-11-01T10:00:00.000Z', approvedAt: '2026-11-30T21:30:00.000Z' };

describe('payments CSV', () => {
  it('writes lari with two decimals, Tbilisi time, and what was kept', () => {
    const lines = ordersCsv([ORDER, { ...ORDER, id: 'o-2', email: null, reversedMinor: 0, status: 'approved' }]).replace('﻿', '').trimEnd().split('\r\n');
    expect(lines[0]).toBe('paid_at,order_id,customer,plan,kind,paid_gel,refunded_gel,kept_gel,status');
    // 21:30 UTC on 30 Nov is 01:30 on 1 Dec in Tbilisi.
    expect(lines[1]).toBe('2026-12-01 01:30,o-1,ana@example.ge,monthly,initial,29.99,9.99,20.00,reversed');
    expect(lines[2]).toBe('2026-12-01 01:30,o-2,,monthly,initial,29.99,0.00,29.99,approved');
  });

  it('never lets a cell start a spreadsheet formula, and quotes what needs quoting', () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(csvCell('+995555')).toBe("'+995555");
    expect(csvCell('@handle')).toBe("'@handle");
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('plain@example.ge')).toBe('plain@example.ge');
  });
});
