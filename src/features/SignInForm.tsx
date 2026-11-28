'use client';

import { useActionState, useEffect, useState, type FormEvent, type ReactNode } from 'react';

import { Button, Notice, SubmitButton, TextField } from '@/components/ui';
import { fill, type Dict } from '@/i18n';
import { fieldText, IDLE, type FormState } from '@/lib/form';
import { check, codeSchema, emailSchema, formObject, type Field } from '@/lib/schema';
import { requestCode, verifyCode } from '@/server/actions';

/**
 * Staff sign-in: the email, then the emailed code. Both steps are Server Actions, so they work before
 * the page's scripts load; with scripts, the schema answers before any request. The first step says the
 * same thing for every email, so it never tells who is staff.
 */
/** `providers`: Google (and Apple) sign-in, drawn under the title and lead, above the email step (spec 22 §5.1). */
export function SignInForm({ d, providers }: { d: Dict; providers?: ReactNode }) {
  const [sent, sendAction] = useActionState(requestCode, IDLE);
  const [verified, verifyAction] = useActionState(verifyCode, IDLE);
  // The browser's own check, kept against the server answer it was made after: a newer answer wins.
  const [client, setClient] = useState<{ after: FormState; wrong: Field[] } | null>(null);
  const [backFrom, setBackFrom] = useState(0);

  function precheck(e: FormEvent<HTMLFormElement>, schema: typeof emailSchema | typeof codeSchema, after: FormState) {
    // "Send again" posts the email to step 1; there is no code to check yet.
    if ((e.nativeEvent as SubmitEvent).submitter?.hasAttribute('data-resend')) return;
    const r = check(schema, formObject(new FormData(e.currentTarget)));
    setClient(r.ok ? null : { after, wrong: r.wrong });
    if (!r.ok) e.preventDefault();
  }

  if (sent.codeSent && sent.codeSent.at > backFrom) {
    const wrong = (client?.after === verified ? client.wrong : verified.wrong) ?? [];
    return (
      <form className="grid gap-5" action={verifyAction} onSubmit={(e) => precheck(e, codeSchema, verified)} noValidate>
        <input type="hidden" name="email" value={sent.codeSent.email} />
        <div className="grid gap-2">
          <h1 className="text-2xl font-medium">{d.signIn.codeTitle}</h1>
          <p className="text-muted">{fill(d.signIn.codeLead, { email: sent.codeSent.email })}</p>
        </div>
        <TextField
          name="code"
          label={d.signIn.code}
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          defaultValue={verified.values?.code ?? ''}
          error={wrong.includes('code') ? fieldText(d, 'code') : null}
          autoFocus
        />
        {verified.message ? <Notice tone="error">{verified.message}</Notice> : null}
        <SubmitButton>{d.signIn.submit}</SubmitButton>
        <div className="flex flex-wrap gap-2">
          <Resend key={sent.codeSent.at} d={d} afterSec={sent.codeSent.resendAfterSec} action={sendAction} />
          <Button type="button" kind="quiet" small onClick={() => setBackFrom(sent.codeSent!.at)}>
            {d.signIn.otherEmail}
          </Button>
        </div>
      </form>
    );
  }

  const wrong = (client?.after === sent ? client.wrong : sent.wrong) ?? [];
  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <h1 className="text-2xl font-medium">{d.signIn.title}</h1>
        <p className="text-muted">{d.signIn.lead}</p>
      </div>
      {providers}
      <form className="grid gap-5" action={sendAction} onSubmit={(e) => precheck(e, emailSchema, sent)} noValidate>
        <TextField name="email" label={d.signIn.email} type="email" autoComplete="email" defaultValue={sent.values?.email} error={wrong.includes('email') ? fieldText(d, 'email') : null} autoFocus />
        {sent.message ? <Notice tone="error">{sent.message}</Notice> : null}
        <SubmitButton>{d.signIn.send}</SubmitButton>
      </form>
    </div>
  );
}

/** "Send again", counting down to when the api allows it; it posts the same email to step 1. */
function Resend({ d, afterSec, action }: { d: Dict; afterSec: number; action: (data: FormData) => void }) {
  const [receivedAt] = useState(() => Date.now());
  const [now, setNow] = useState(receivedAt);
  const until = receivedAt + afterSec * 1000;
  useEffect(() => {
    if (now >= until) return;
    const t = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(t);
  }, [now, until]);
  const waitSec = Math.max(0, Math.ceil((until - now) / 1000));
  return (
    <Button type="submit" data-resend="" kind="secondary" small formAction={action} formNoValidate disabled={waitSec > 0}>
      {waitSec > 0 ? fill(d.signIn.resendIn, { seconds: waitSec }) : d.signIn.resend}
    </Button>
  );
}
