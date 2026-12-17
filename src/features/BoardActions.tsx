'use client';

import { useActionState, useState } from 'react';

import { Button, SubmitButton, TextField } from '@/components/ui';
import type { Dict } from '@/i18n';
import { IDLE } from '@/lib/form';
import { removeParticipant, resolveFlag } from '@/server/actions';

import { useResultToast } from './useResultToast';

/** Approve a held result (it goes on the boards) or remove it. */
export function FlagActions({ id, d }: { id: string; d: Dict['ops']['boards'] }) {
  const [state, action] = useActionState(resolveFlag, IDLE);
  useResultToast(state);
  return (
    <form action={action} className="flex flex-wrap gap-2">
      <input type="hidden" name="id" value={id} />
      <SubmitButton kind="secondary" small name="approve" value="false">
        {d.reject}
      </SubmitButton>
      <SubmitButton small name="approve" value="true">
        {d.approve}
      </SubmitButton>
    </form>
  );
}

/** Take a participant off the boards, with a reason; asks in place. */
export function RemoveParticipant({ deviceId, keep, d }: { deviceId: string; keep: string; d: Dict['ops']['boards'] }) {
  const [state, action] = useActionState(removeParticipant, IDLE);
  const [open, setOpen] = useState(false);
  useResultToast(state, false);
  if (!open) {
    return (
      <Button kind="secondary" small onClick={() => setOpen(true)}>
        {d.remove}
      </Button>
    );
  }
  return (
    <form action={action} className="grid min-w-64 gap-2 text-left" noValidate>
      <input type="hidden" name="deviceId" value={deviceId} />
      <p className="max-w-[40ch] text-sm text-muted">{d.removeLead}</p>
      <TextField name="note" label={d.reason} hint={d.reasonKept} maxLength={300} defaultValue={state.values?.note} error={state.wrong?.includes('note') ? d.reason : null} autoComplete="off" autoFocus />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" kind="quiet" small onClick={() => setOpen(false)}>
          {keep}
        </Button>
        <SubmitButton kind="secondary" small>
          {d.removeYes}
        </SubmitButton>
      </div>
    </form>
  );
}
