import { callApi } from '@/server/api';
import { readSession } from '@/server/session';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Everything we hold about one account, as a file (a data request). The api checks the role
 * (customers.admin) and logs the download; this route only passes the answer on as an attachment.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const token = await readSession();
  if (!token || !UUID.test(id)) return new Response(null, { status: 404 });
  const r = await callApi<Record<string, unknown>>(`/v1/admin/customer/export?id=${id}`, { token });
  if (!r.ok) return new Response(null, { status: r.status === 401 || r.status === 403 ? 403 : r.status === 404 ? 404 : 502 });
  return new Response(JSON.stringify(r.data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="customer-${id}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
