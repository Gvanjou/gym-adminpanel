import Image from 'next/image';

import { Notice } from '@/components/ui';
import { fill } from '@/i18n';
import type { Dict } from '@/i18n';
import type { SignInNotice } from '@/server/oauth';

/** The official marks (plan/54 D6), each its owner's file, unaltered: Google's "G" and Apple's logo. */
const MARK = { google: '/brand/google-g.svg', apple: '/brand/apple-logo.svg' } as const;
/**
 * Apple's logo-only file pads its mark inside a 56 white square, so it is drawn at 64 and pulled in to sit as large as
 * the 20 pt G (as on the website); the button clips the square, which showed past its edge on the dark panel.
 */
const SIZE = { google: { size: 20, pull: '' }, apple: { size: 64, pull: '-mx-[22px] -my-[22px]' } } as const;
/** The title in one run (spec 22 §1.1): the platform font at Medium, mixed case, never BPG or the page's tracking. */
const TITLE = { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', fontWeight: 500, letterSpacing: 'normal' } as const;
/** Google's light button (#747775 stroke); Apple's white with an outline, so it stays a button on the light theme. */
const EDGE = { google: 'border-[#747775]', apple: 'border-black' } as const;

export type Providers = { google: boolean; apple: boolean };

function ProviderButton({ provider, label }: { provider: keyof Providers; label: string }) {
  return (
    <button
      type="submit"
      name="provider"
      value={provider}
      className={`inline-flex min-h-12 w-full items-center overflow-hidden justify-center gap-[10px] rounded-full border bg-white px-6 text-[15px] text-[#1f1f1f] transition-[background-color,scale] duration-150 active:scale-[0.97] active:bg-[#e8e8e8] ${EDGE[provider]}`}
      style={TITLE}>
      <Image src={MARK[provider]} alt="" width={SIZE[provider].size} height={SIZE[provider].size} className={SIZE[provider].pull} unoptimized />
      <span>{label}</span>
    </button>
  );
}

/**
 * The panel's Google sign-in (spec 22 §5.1, §5.2): a form GET to /sign-in/start, so it works before any script
 * loads, and what the return said. The authenticator code follows a session, as before.
 */
export function GoogleSignIn({ d, providers, notice, notInvited }: { d: Dict; providers: Providers; notice: SignInNotice | null; notInvited: { email: string; relay: boolean } | null }) {
  return (
    <div className="grid gap-4">
      {notice === 'cancelled' ? (
        <p role="status" className="sr-only">
          {d.signIn.cancelled}
        </p>
      ) : null}
      {notice === 'expired' ? <Notice>{d.signIn.expired}</Notice> : null}
      {notice === 'failed' ? <Notice>{d.signIn.failed}</Notice> : null}
      {notice === 'not_invited' && notInvited ? (
        <Notice>
          {fill(d.signIn.notInvited, { email: notInvited.email })}
          {notInvited.relay ? ` ${d.signIn.notInvitedRelay}` : ''}
        </Notice>
      ) : null}
      {/* Google first, then Apple, 12 pt apart (spec 22 §1.2); the Apple note always shows under its button (§5.1). */}
      <form method="get" action="/sign-in/start" className="grid gap-3">
        {providers.google ? <ProviderButton provider="google" label={d.signIn.google} /> : null}
        {providers.apple ? (
          <>
            <ProviderButton provider="apple" label={d.signIn.apple} />
            <p className="text-sm text-muted">{d.signIn.appleNote}</p>
          </>
        ) : null}
      </form>
    </div>
  );
}
