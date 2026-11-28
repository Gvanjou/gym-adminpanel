import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { Notice } from '@/components/ui';
import { BRAND_NAME } from '@/config';
import { LanguageSwitch } from '@/features/LanguageSwitch';
import { SignInForm } from '@/features/SignInForm';
import { fill } from '@/i18n';
import { getI18n } from '@/server/lang';
import { readSession } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.signIn.title };
}

/** The panel's only public page. `ended`: a session ran out or was ended, and the visitor was sent here. */
export default async function SignIn({ searchParams }: { searchParams: Promise<{ ended?: string }> }) {
  const { ended } = await searchParams;
  // A visitor who still holds a session goes straight in; the panel checks it for real.
  if (!ended && (await readSession())) redirect('/');
  const { lang, d } = await getI18n();
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-sm content-center gap-6 px-4 py-12">
      <div className="flex items-center justify-between">
        <div className="text-sm text-faint">{fill(d.brand, { brand: BRAND_NAME })}</div>
        <LanguageSwitch lang={lang} label={d.nav.language} />
      </div>
      {ended ? <Notice>{d.signIn.ended}</Notice> : null}
      <SignInForm d={d} />
    </main>
  );
}
