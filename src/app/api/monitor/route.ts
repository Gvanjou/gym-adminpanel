import type { NextRequest } from 'next/server';

import { requestOrigin } from '@/lib/http/origin';
import { apiBase, EDGE_REGION } from '@/server/api';
import { tunnel } from '@/server/monitorTunnel';

/** The browser SDK's `tunnel`: error reports reach Sentry only through our api (Legal 39 §1.2). */
export function POST(req: NextRequest) {
  return tunnel(req, {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    origin: requestOrigin(req.headers, req.nextUrl.origin),
    target: () => `${apiBase()}/v1/monitor`,
    region: EDGE_REGION,
    fetch,
  });
}
