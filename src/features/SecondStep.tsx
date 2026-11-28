'use client';

import { Check, Copy, Download, KeyRound, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useState } from 'react';

import { Button, Notice, SubmitButton, TextField } from '@/components/ui';
import { fill, type Dict } from '@/i18n';
import { IDLE, type FormState } from '@/lib/form';
import { enableMfa, signOut, startMfaSetup, verifyMfa } from '@/server/actions';

/** Copies `text`, saying so in place for two seconds. */
function CopyButton({ text, d }: { text: string; d: Dict['mfa'] }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      kind="secondary"
      small
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        });
      }}>
      {done ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
      <span aria-live="polite">{done ? d.copied : d.copy}</span>
    </Button>
  );
}

function Heading({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="grid gap-2">
      <h1 className="text-2xl font-medium">{title}</h1>
      <p className="text-muted">{lead}</p>
    </div>
  );
}

function SignOutLink({ d }: { d: Dict }) {
  return (
    <form action={signOut}>
      <Button type="submit" kind="quiet" small>
        {d.nav.signOut}
      </Button>
    </form>
  );
}

/**
 * Setting the app up: the QR code (asked for by a button, so reloading the page never replaces a
 * secret the phone already holds), the first code, then the recovery codes, shown once.
 */
export function SetUpApp({ d, email }: { d: Dict; email: string }) {
  const t = d.mfa;
  const [setup, startAction] = useActionState(startMfaSetup, { status: 'idle' });
  const [enabled, enableAction] = useActionState(enableMfa, IDLE as FormState & { recoveryCodes?: string[] });
  const [saved, setSaved] = useState(false);

  if (enabled.recoveryCodes) {
    const codes = enabled.recoveryCodes;
    const file = `${fill(t.fileTitle, { email })}\n\n${codes.join('\n')}\n`;
    return (
      <div className="stagger grid gap-5">
        <Heading title={t.recoveryTitle} lead={t.recoveryLead} />
        <ol className="panel num grid grid-cols-2 gap-x-6 gap-y-2 p-5 font-mono text-[15px] tracking-wide">
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={codes.join('\n')} d={t} />
          <a
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-edge px-3 text-[15px] transition-colors hover:bg-surface"
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(file)}`}
            download="gymside-admin-recovery-codes.txt">
            <Download aria-hidden="true" size={16} />
            {t.download}
          </a>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-[var(--color-chart-1)]" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          {t.saved}
        </label>
        {saved ? (
          <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-iris-deep px-5 text-[15px] font-medium text-white transition-colors hover:bg-iris-hover">
            {t.open}
          </Link>
        ) : (
          <Button type="button" disabled>
            {t.open}
          </Button>
        )}
      </div>
    );
  }

  if (setup.status !== 'ok' || !setup.qr || !setup.secret) {
    return (
      <div className="grid gap-5">
        <form action={startAction} className="grid gap-5">
          <Heading title={t.setupTitle} lead={t.setupLead} />
          <p className="panel flex gap-3 p-4 text-muted">
            <Smartphone aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-iris" />
            {t.install}
          </p>
          {setup.message ? <Notice tone="error">{setup.message}</Notice> : null}
          <SubmitButton>{t.start}</SubmitButton>
        </form>
        <SignOutLink d={d} />
      </div>
    );
  }

  const wrong = enabled.wrong?.includes('code');
  return (
    <div className="stagger grid gap-5">
      <Heading title={t.setupTitle} lead={t.scan} />
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URL drawn on our server; nothing to optimise */}
      <img src={setup.qr} alt={t.qrAlt} width={220} height={220} className="mx-auto size-[220px] rounded-2xl bg-white p-2" />
      <div className="grid gap-2">
        <p className="text-sm text-muted">{t.manual}</p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="num panel min-w-0 flex-1 break-words px-3 py-2 font-mono text-[15px] tracking-wider">{setup.secret.match(/.{1,4}/g)!.join(' ')}</code>
          <CopyButton text={setup.secret} d={t} />
        </div>
      </div>
      <form action={enableAction} className="grid gap-4" noValidate>
        <TextField
          name="code"
          label={t.appCode}
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          defaultValue={enabled.values?.code ?? ''}
          error={wrong ? t.digits : null}
          autoFocus
        />
        {enabled.message ? <Notice tone="error">{enabled.message}</Notice> : null}
        <SubmitButton>{t.turnOn}</SubmitButton>
      </form>
    </div>
  );
}

/** The app's code, or a recovery code when the phone is not at hand. */
export function AppCodeForm({ d }: { d: Dict }) {
  const t = d.mfa;
  const [state, action] = useActionState(verifyMfa, IDLE);
  const [recovery, setRecovery] = useState(false);
  return (
    <div className="grid gap-5">
      <form action={action} className="grid gap-5" noValidate>
        <Heading title={t.codeTitle} lead={recovery ? t.lost : t.codeLead} />
        <TextField
          key={recovery ? 'recovery' : 'app'}
          name="code"
          label={recovery ? t.recoveryCode : t.appCode}
          autoComplete={recovery ? 'off' : 'one-time-code'}
          inputMode={recovery ? 'text' : 'numeric'}
          autoCapitalize={recovery ? 'characters' : undefined}
          spellCheck={false}
          maxLength={recovery ? 11 : 6}
          defaultValue={state.values?.code ?? ''}
          error={state.wrong?.includes('code') ? t.invalid : null}
          autoFocus
        />
        {state.message ? <Notice tone="error">{state.message}</Notice> : null}
        <SubmitButton>{t.submit}</SubmitButton>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" kind="quiet" small onClick={() => setRecovery(!recovery)}>
          <KeyRound aria-hidden="true" size={16} />
          {recovery ? t.useApp : t.useRecovery}
        </Button>
        <SignOutLink d={d} />
      </div>
    </div>
  );
}
