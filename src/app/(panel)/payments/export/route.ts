import type { OrdersResponse } from '@/lib/api/types';
import { ordersCsv } from '@/lib/csv';
import { callApi } from '@/server/api';
import { readSession } from '@/server/session';

/**
 * One month's real payments as a CSV file for the accountant (`?month=YYYY-MM`). The api checks the
 * role (payments.view); this route turns its answer into the file.
 */
export async function GET(req: Request): Promise<Response> {
  const month = new URL(req.url).searchParams.get('month') ?? '';
  const token = await readSession();
  if (!token || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) return new Response(null, { status: 404 });
  const r = await callApi<OrdersResponse>(`/v1/admin/orders?month=${month}&test=false`, { token });
  if (!r.ok) return new Response(null, { status: r.status === 401 || r.status === 403 ? 403 : 502 });
  return new Response(ordersCsv(r.data.orders), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="payments-${month}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
