import { NextResponse, type NextRequest } from 'next/server';

import { apiStart } from '@/server/oauth';

/** GET /sign-in/start[?another=1]: on to the api's Google sign-in for the panel (plan/54 D1). */
export function GET(req: NextRequest) {
  return NextResponse.redirect(apiStart(req.nextUrl.searchParams.get('another') === '1'), 303);
}
