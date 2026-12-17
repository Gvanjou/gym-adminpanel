import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { Notice, SubmitButton } from '@/components/ui';
import { BRAND_NAME } from '@/config';
import { LanguageSwitch } from '@/features/LanguageSwitch';
import { STAFF_NOTICE_VERSION, staffNotice } from '@/features/staffNotice';
import { StaffNoticeText } from '@/features/StaffNoticeText';
import { ThemeSwitch } from '@/features/ThemeSwitch';
import { fill } from '@/i18n';
import type { AdminMe } from '@/lib/api/types';
import { confirmNotice } from '@/server/actions';
import { callApi } from '@/server/api';
import { getI18n } from '@/server/lang';
import { readSession, SECOND_STEP } from '@/server/session';
import { readTheme } from '@/server/theme';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.nav.staffPrivacy };
}

/**
 * The staff privacy notice once per version, after the authenticator step and before the panel (Legal 49 §3).
 * Information, not consent: no tick, just "Continue", which the api records as `staff.notice_seen`.
 */
export default async function NoticeStep({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const token = await readSession();
  if (!token) redirect('/sign-in');
  const r = await callApi<AdminMe>('/v1/admin/me', { token });
  if (!r.ok && r.status === 401) redirect('/sign-in?ended=1');
  if (!r.ok) throw new Error(`admin api ${r.status} ${r.code}`);
  if (r.data.mfa !== 'ok') redirect(SECOND_STEP);
  if (r.data.noticeSeen === undefined || r.data.noticeSeen === STAFF_NOTICE_VERSION) redirect('/');
  const { failed } = await searchParams;
  const { lang, d } = await getI18n();
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-2xl content-start gap-8 px-4 py-12">
      <div className="flex items-center justify-between">
        <p className="text-sm text-faint">{fill(d.brand, { brand: BRAND_NAME })}</p>
        <div className="flex items-center gap-2">
          <ThemeSwitch theme={await readTheme()} label={d.theme.label} names={d.theme} />
          <LanguageSwitch lang={lang} label={d.nav.language} />
        </div>
      </div>
      <p className="text-muted">{d.staffNotice.lead}</p>
      <StaffNoticeText notice={staffNotice(lang)} />
      {failed ? <Notice tone="error">{d.staffNotice.failed}</Notice> : null}
      <form action={confirmNotice}>
        <SubmitButton>{d.staffNotice.continue}</SubmitButton>
      </form>
    </main>
  );
}
