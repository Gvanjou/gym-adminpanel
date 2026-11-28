import type { AdminOrder } from './api/types';

/*
 * A month's payments as a CSV file for the accountant. Amounts are lari with two decimals and a dot;
 * times are Tbilisi time. The columns are English, the format accounting software reads.
 */

const HEAD = ['paid_at', 'order_id', 'customer', 'plan', 'kind', 'paid_gel', 'refunded_gel', 'kept_gel', 'status'];

/** One cell: quoted when it needs it, and never the start of a spreadsheet formula. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

const gel = (minor: number) => (minor / 100).toFixed(2);

const tbilisi = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tbilisi', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

export function ordersCsv(orders: AdminOrder[]): string {
  const rows = orders.map((o) =>
    [
      tbilisi.format(new Date(o.approvedAt ?? o.createdAt)),
      o.id,
      o.email ?? '',
      o.plan,
      o.kind,
      gel(o.amountMinor),
      gel(o.reversedMinor),
      gel(o.amountMinor - o.reversedMinor),
      o.status,
    ].map(csvCell),
  );
  // The byte-order mark makes Excel read the file as UTF-8.
  return `﻿${[HEAD, ...rows].map((r) => r.join(',')).join('\r\n')}\r\n`;
}
