import Image from 'next/image';

import { Notice } from '@/components/ui';
import { fill } from '@/i18n';
import type { Dict } from '@/i18n';
import type { SignInNotice } from '@/server/oauth';

/** Google's own mark (plan/54 D6), from its sign-in assets: the one exception to the colour rule, kept as one file. */
const GOOGLE_MARK = '/brand/google-g.svg';
/** Google's title in one run (spec 22 §1.1): the platform font at Medium, mixed case, never BPG or the page's tracking. */
const GOOGLE_TITLE = { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', fontWeight: 500, letterSpacing: 'normal' } as const;

/**
 * The panel's Google sign-in (spec 22 §5.1, §5.2): a form GET to /sign-in/start, so it works before any script
 * loads, and what the return said. The authenticator code follows a session, as before.
 */
export function GoogleSignIn({ d, notice, notInvited }: { d: Dict; notice: SignInNotice | null; notInvited: { email: string; relay: boolean } | null }) {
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
      <form method="get" action="/sign-in/start">
        <button
          type="submit"
          className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full border border-[#747775] bg-white px-6 text-[15px] font-medium text-[#1f1f1f] transition-[scale] duration-150 active:scale-[0.97]"
          style={GOOGLE_TITLE}>
          <Image src={GOOGLE_MARK} alt="" width={20} height={20} unoptimized />
              <span>{d.signIn.google}</span>
        </button>
      </form>
    </div>
  );
}
