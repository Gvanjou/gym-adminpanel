import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { BRAND_NAME } from '@/config';
import { LanguageSwitch } from '@/features/LanguageSwitch';
import { ThemeSwitch } from '@/features/ThemeSwitch';
import { readTheme } from '@/server/theme';
import { AppCodeForm, SetUpApp } from '@/features/SecondStep';
import { fill } from '@/i18n';
import type { AdminMe } from '@/lib/api/types';
import { callApi } from '@/server/api';
import { getI18n } from '@/server/lang';
import { readSession } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.mfa.codeTitle };
}

/** The sign-in's second step: the authenticator app's code, or setting the app up when the member has none. */
export default async function SecondStep() {
  const token = await readSession();
  if (!token) redirect('/sign-in');
  const r = await callApi<AdminMe>('/v1/admin/me', { token });
  if (!r.ok && r.status === 401) redirect('/sign-in?ended=1');
  if (!r.ok) throw new Error(`admin api ${r.status} ${r.code}`);
  const me = r.data;
  if (me.mfa === 'ok') redirect('/');
  const { lang, d } = await getI18n();
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-6 px-4 py-12">
      <div className="flex items-center justify-between">
        <p className="text-sm text-faint">{fill(d.brand, { brand: BRAND_NAME })}</p>
        <div className="flex items-center gap-2">
          <ThemeSwitch theme={await readTheme()} label={d.theme.label} names={d.theme} />
          <LanguageSwitch lang={lang} label={d.nav.language} />
        </div>
      </div>
      {me.mfa === 'code' ? <AppCodeForm d={d} /> : <SetUpApp d={d} email={me.email} />}
    </main>
  );
}
