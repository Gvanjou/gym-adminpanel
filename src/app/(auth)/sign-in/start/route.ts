import { NextResponse, type NextRequest } from 'next/server';

import { apiStart } from '@/server/oauth';

/** GET /sign-in/start?provider=google|apple[&another=1]: on to the api's sign-in for the panel (plan/54 D1). */
export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  return NextResponse.redirect(apiStart(q.get('provider') === 'apple' ? 'apple' : 'google', q.get('another') === '1'), 303);
}
