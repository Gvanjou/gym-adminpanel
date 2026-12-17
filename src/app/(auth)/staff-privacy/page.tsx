import type { Metadata } from 'next';
import Link from 'next/link';

import { BRAND_NAME } from '@/config';
import { LanguageSwitch } from '@/features/LanguageSwitch';
import { staffNotice } from '@/features/staffNotice';
import { StaffNoticeText } from '@/features/StaffNoticeText';
import { ThemeSwitch } from '@/features/ThemeSwitch';
import { fill } from '@/i18n';
import { getI18n } from '@/server/lang';
import { readSession } from '@/server/session';
import { readTheme } from '@/server/theme';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.nav.staffPrivacy };
}

/** "Privacy for staff" (Legal 49 §3): open without a session, linked from sign-in and the account menu. */
export default async function StaffPrivacy() {
  const { lang, d } = await getI18n();
  const back = (await readSession()) ? '/' : '/sign-in';
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-2xl content-start gap-8 px-4 py-12">
      <div className="flex items-center justify-between">
        <Link href={back} className="text-sm text-faint transition-colors hover:text-text">
          {fill(d.brand, { brand: BRAND_NAME })}
        </Link>
        <div className="flex items-center gap-2">
          <ThemeSwitch theme={await readTheme()} label={d.theme.label} names={d.theme} />
          <LanguageSwitch lang={lang} label={d.nav.language} />
        </div>
      </div>
      <StaffNoticeText notice={staffNotice(lang)} />
      <Link href={back} className="justify-self-start text-[15px] text-muted underline underline-offset-4 transition-colors hover:text-text">
        {d.common.back}
      </Link>
    </main>
  );
}
