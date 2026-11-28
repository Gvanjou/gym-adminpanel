'use client';

import { useActionState, useEffect } from 'react';
import { toast } from 'sonner';

import { Notice, SelectField, SubmitButton, TextField } from '@/components/ui';
import type { Dict } from '@/i18n';
import { fieldText, IDLE } from '@/lib/form';
import { STAFF_ROLE_ORDER } from '@/lib/format';
import type { Field } from '@/lib/schema';
import { inviteStaff } from '@/server/actions';

/** Invite a staff member: no email goes out, the owner tells them the panel's address. */
export function InviteForm({ d }: { d: Dict }) {
  const [state, action] = useActionState(inviteStaff, IDLE);
  useEffect(() => {
    if (state.status === 'ok' && state.message) toast.success(state.message);
  }, [state]);
  const err = (f: Field) => (state.wrong?.includes(f) ? fieldText(d, f) : null);
  const values = state.values ?? {};

  return (
    <form action={action} className="grid gap-3 panel p-4" noValidate>
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_15rem_auto] md:items-start">
        <TextField name="name" label={d.staff.name} autoComplete="off" defaultValue={values.name} error={err('name')} />
        <TextField name="email" label={d.staff.email} type="email" autoComplete="off" defaultValue={values.email} error={err('email')} />
        <SelectField name="role" label={d.staff.role} defaultValue={values.role ?? 'content'} error={err('role')}>
          {STAFF_ROLE_ORDER.map((r) => (
            <option key={r} value={r}>
              {d.role[r]}
            </option>
          ))}
        </SelectField>
        <SubmitButton className="md:mt-[26px]">{d.staff.inviteButton}</SubmitButton>
      </div>
      {state.status === 'error' && state.message ? <Notice tone="error">{state.message}</Notice> : null}
    </form>
  );
}
