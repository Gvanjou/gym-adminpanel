'use client';

import { useActionState, useState } from 'react';

import { Button, Notice, SubmitButton, TextField } from '@/components/ui';
import { fill, type Dict } from '@/i18n';
import { fieldText, IDLE } from '@/lib/form';
import type { Field } from '@/lib/schema';
import { deleteCustomer, grantPro, revokePro, setCustomerRenew, signOutCustomer } from '@/server/actions';

import { useResultToast } from './useResultToast';

/** Give Pro for a number of days, with the reason the activity log keeps. */
export function GiveProForm({ userId, d }: { userId: string; d: Dict }) {
  const [state, action] = useActionState(grantPro, IDLE);
  useResultToast(state, false);
  const err = (f: Field) => (state.wrong?.includes(f) ? fieldText(d, f) : null);
  const values = state.status === 'error' ? (state.values ?? {}) : {};
  const t = d.customer;
  return (
    <form action={action} className="grid gap-3 border-t border-hairline pt-4" noValidate>
      <input type="hidden" name="userId" value={userId} />
      <div className="grid gap-1">
        <p className="font-medium">{t.give}</p>
        <p className="text-sm text-muted">{t.giveLead}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-[8rem_1fr_auto] md:items-start">
        <TextField name="days" label={t.days} type="number" inputMode="numeric" min={1} max={366} defaultValue={values.days ?? '30'} error={err('days')} />
        <TextField name="note" label={t.reason} hint={t.reasonKept} maxLength={300} defaultValue={values.note} error={err('note')} autoComplete="off" />
        <SubmitButton className="md:mt-[26px]">{t.giveButton}</SubmitButton>
      </div>
      {state.status === 'error' && state.message ? <Notice tone="error">{state.message}</Notice> : null}
    </form>
  );
}

/** End a Pro period we gave: opens in place and asks for the reason. */
export function EndPro({ userId, entitlementId, d }: { userId: string; entitlementId: string; d: Dict }) {
  const [state, action] = useActionState(revokePro, IDLE);
  const [open, setOpen] = useState(false);
  useResultToast(state, false);
  const t = d.customer;
  if (!open) {
    return (
      <Button kind="secondary" small onClick={() => setOpen(true)}>
        {t.end}
      </Button>
    );
  }
  return (
    <form action={action} className="grid min-w-64 gap-2 text-left" noValidate>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="entitlementId" value={entitlementId} />
      <TextField name="note" label={t.reason} hint={t.reasonKept} maxLength={300} defaultValue={state.values?.note} error={state.wrong?.includes('note') ? d.invalid.note : null} autoComplete="off" autoFocus />
      {state.status === 'error' && state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" kind="quiet" small onClick={() => setOpen(false)}>
          {d.staff.keep}
        </Button>
        <SubmitButton kind="secondary" small>
          {t.endYes}
        </SubmitButton>
      </div>
    </form>
  );
}

/** Auto-renewal off or back on, as the customer's own switch on the website does. */
export function RenewSwitch({ userId, on, d }: { userId: string; on: boolean; d: Dict['customer'] }) {
  const [state, action] = useActionState(setCustomerRenew, IDLE);
  useResultToast(state);
  return (
    <form action={action} className="justify-self-start">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="renew" value={on ? 'false' : 'true'} />
      <SubmitButton kind="secondary" small>
        {on ? d.stopRenew : d.resumeRenew}
      </SubmitButton>
    </form>
  );
}

/** Ends their website sessions and unlinks their phones; asks once more in place. */
export function SignOutEverywhere({ userId, d }: { userId: string; d: Dict['customer'] & { keep: string } }) {
  const [state, action] = useActionState(signOutCustomer, IDLE);
  const [asking, setAsking] = useState(false);
  useResultToast(state);
  if (!asking) {
    return (
      <Button kind="secondary" small onClick={() => setAsking(true)}>
        {d.signOut}
      </Button>
    );
  }
  return (
    <form action={action} onSubmit={() => setAsking(false)} className="inline-flex flex-wrap gap-2">
      <input type="hidden" name="userId" value={userId} />
      <Button type="button" kind="quiet" small onClick={() => setAsking(false)}>
        {d.keep}
      </Button>
      <SubmitButton kind="secondary" small>
        {d.signOutYes}
      </SubmitButton>
    </form>
  );
}

/**
 * Delete the account for good (plan/44 D11): the member types its email, which the server compares
 * again, and gives a reason. Paid Pro and a renewing App Store subscription are named first.
 */
export function DeleteCustomer({ userId, paidUntil, appleRenews, d }: { userId: string; paidUntil: string | null; appleRenews: boolean; d: Dict }) {
  const [state, action] = useActionState(deleteCustomer, IDLE);
  const t = d.customer;
  const err = (f: Field) => (state.wrong?.includes(f) ? fieldText(d, f) : null);
  return (
    <form action={action} className="grid gap-3 md:grid-cols-[minmax(0,24rem)_auto] md:items-start" noValidate>
      <input type="hidden" name="userId" value={userId} />
      {paidUntil || appleRenews ? (
        <div className="grid gap-1 text-danger md:col-span-2">
          {paidUntil ? <p>{fill(t.deletePaid, { date: paidUntil })}</p> : null}
          {appleRenews ? <p>{t.deleteApple}</p> : null}
        </div>
      ) : null}
      <div className="grid gap-3">
        <TextField name="confirmEmail" label={t.deleteConfirm} type="email" autoComplete="off" defaultValue={state.values?.confirmEmail} error={err('confirmEmail')} />
        <TextField name="note" label={t.reason} hint={t.reasonKept} maxLength={300} defaultValue={state.values?.note} error={err('note')} autoComplete="off" />
      </div>
      <SubmitButton kind="danger" className="md:mt-[26px]">
        {t.deleteYes}
      </SubmitButton>
      {state.status === 'error' && state.message ? (
        <div className="md:col-span-2">
          <Notice tone="error">{state.message}</Notice>
        </div>
      ) : null}
    </form>
  );
}
