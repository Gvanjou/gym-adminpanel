import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Notice } from '@/components/ui';
import { BRAND_NAME } from '@/config';
import { LanguageSwitch } from '@/features/LanguageSwitch';
import { ThemeSwitch } from '@/features/ThemeSwitch';
import { readTheme } from '@/server/theme';
import { SignInForm } from '@/features/SignInForm';
import { fill } from '@/i18n';
import { getI18n } from '@/server/lang';
import { readSession } from '@/server/session';
import { NOT_INVITED_COOKIE, parseNotInvited, signInNotice } from '@/server/oauth';
import { GoogleSignIn } from '@/features/GoogleSignIn';
import { enabledSignIn } from '@/server/signIn';
import { cookies } from 'next/headers';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.signIn.title };
}

/** The panel's only public page. `ended`: a session ran out or was ended, and the visitor was sent here. */
export default async function SignIn({ searchParams }: { searchParams: Promise<{ ended?: string; auth?: string }> }) {
  const { ended, auth } = await searchParams;
  const notice = signInNotice(auth);
  const signIn = await enabledSignIn();
  const notInvited = notice === 'not_invited' ? parseNotInvited((await cookies()).get(NOT_INVITED_COOKIE)?.value) : null;
  // A visitor who still holds a session goes straight in; the panel checks it for real.
  if (!ended && (await readSession())) redirect('/');
  const { lang, d } = await getI18n();
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-sm content-center gap-6 px-4 py-12">
      <div className="flex items-center justify-between">
        <div className="text-sm text-faint">{fill(d.brand, { brand: BRAND_NAME })}</div>
        <div className="flex items-center gap-2">
          <ThemeSwitch theme={await readTheme()} label={d.theme.label} names={d.theme} />
          <LanguageSwitch lang={lang} label={d.nav.language} />
        </div>
      </div>
      {ended ? <Notice>{d.signIn.ended}</Notice> : null}
      {/* Google first (plan/54 G4); the email code stays until the Tester passes the new flow (§8 D4). */}
      <SignInForm d={d} providers={signIn.google || signIn.apple ? <GoogleSignIn d={d} providers={signIn} notice={notice} notInvited={notInvited} /> : null} />
      <Link href="/staff-privacy" className="justify-self-center text-sm text-faint underline underline-offset-4 transition-colors hover:text-text">
        {d.nav.staffPrivacy}
      </Link>
    </main>
  );
}
