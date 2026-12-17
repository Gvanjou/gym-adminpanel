import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { Notice, SubmitButton } from '@/components/ui';
import { BRAND_NAME } from '@/config';
import { LanguageSwitch } from '@/features/LanguageSwitch';
import { STAFF_NOTICE_VERSION } from '@/features/staffNotice';
import { STAFF_UNDERTAKING_VERSION, staffUndertaking } from '@/features/staffUndertaking';
import { StaffUndertakingText } from '@/features/StaffUndertakingText';
import { ThemeSwitch } from '@/features/ThemeSwitch';
import { fill } from '@/i18n';
import type { AdminMe } from '@/lib/api/types';
import { acceptUndertaking } from '@/server/actions';
import { callApi } from '@/server/api';
import { getI18n } from '@/server/lang';
import { NOTICE_STEP, readSession, SECOND_STEP } from '@/server/session';
import { readTheme } from '@/server/theme';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.staffUndertaking.continue };
}

/**
 * The confidentiality undertaking once per version, after the privacy notice and before the panel (Legal 62 Part A).
 * Unlike the notice it is accepted, with a box the member ticks; the api records `staff.undertaking_accepted`.
 */
export default async function UndertakingStep({ searchParams }: { searchParams: Promise<{ failed?: string; unticked?: string }> }) {
  const token = await readSession();
  if (!token) redirect('/sign-in');
  const r = await callApi<AdminMe>('/v1/admin/me', { token });
  if (!r.ok && r.status === 401) redirect('/sign-in?ended=1');
  if (!r.ok) throw new Error(`admin api ${r.status} ${r.code}`);
  if (r.data.mfa !== 'ok') redirect(SECOND_STEP);
  if (r.data.noticeSeen !== undefined && r.data.noticeSeen !== STAFF_NOTICE_VERSION) redirect(NOTICE_STEP);
  if (r.data.undertakingAccepted === undefined || r.data.undertakingAccepted === STAFF_UNDERTAKING_VERSION) redirect('/');
  const { failed, unticked } = await searchParams;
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
      <p className="text-muted">{d.staffUndertaking.lead}</p>
      <StaffUndertakingText undertaking={staffUndertaking(lang, r.data.name || r.data.email, d.role[r.data.role])} />
      {failed ? <Notice tone="error">{d.staffUndertaking.failed}</Notice> : null}
      {unticked ? <Notice tone="error">{d.staffUndertaking.unticked}</Notice> : null}
      <form action={acceptUndertaking} className="grid gap-5">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" name="accept" required className="size-5 accent-[var(--color-chart-1)]" />
          {d.staffUndertaking.accept}
        </label>
        <SubmitButton>{d.staffUndertaking.continue}</SubmitButton>
      </form>
    </main>
  );
}
