import { NextResponse, type NextRequest } from 'next/server';

import { getI18n } from '@/server/lang';
import { finishStaffSignIn } from '@/server/oauth';
import { readTheme } from '@/server/theme';

/**
 * GET /sign-in/return?code=… | ?error=… (plan/54 D3: the api's fixed return for the panel): a staff session and on
 * to the authenticator, or back to sign-in with a notice (spec 22 §5.2, §3.2–§3.5).
 */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  if (code && /^[A-Za-z0-9_-]{43}$/.test(code)) return await finishStaffSignIn(req.nextUrl.origin, code, (await getI18n()).d.signIn.returning, await readTheme());
  const error = req.nextUrl.searchParams.get('error');
  const notice = error === 'cancelled' ? 'cancelled' : error === 'expired' ? 'expired' : 'failed';
  return NextResponse.redirect(new URL(`/sign-in?auth=${notice}`, req.nextUrl.origin), 303);
}
