'use client';

import { useActionState, useState } from 'react';

import { Button, SubmitButton } from '@/components/ui';
import { fill, type Dict } from '@/i18n';
import type { StaffRole } from '@/lib/api/types';
import { IDLE } from '@/lib/form';
import { promotionToConfirm, STAFF_ROLE_ORDER } from '@/lib/format';
import { resetStaffMfa, setStaffActive, setStaffRole } from '@/server/actions';

import { useResultToast } from './useResultToast';

/**
 * A member's role: picking one only proposes it (arrow keys on a focused select step through every
 * role), and "Save role" sends it. A move up to Owner or Admin asks once more in place.
 */
export function RoleControl({ staffId, name, label, role, roles, d, saveLabel }: { staffId: string; name: string; label: string; role: StaffRole; roles: Dict['role']; d: Dict['staff']; saveLabel: string }) {
  const [state, action, pending] = useActionState(setStaffRole, IDLE);
  const [value, setValue] = useState(role);
  const [asking, setAsking] = useState(false);
  const [saved, setSaved] = useState(role);
  const [seen, setSeen] = useState(state);
  useResultToast(state);
  // The saved role is the truth: a new one from the server, or a refusal, starts the select afresh.
  if (role !== saved) {
    setSaved(role);
    setValue(role);
  }
  if (state !== seen) {
    setSeen(state);
    setAsking(false);
    if (state.status === 'error') setValue(role);
  }
  const changed = value !== role;
  const promotion = promotionToConfirm(role, value);
  const cancel = () => {
    setValue(role);
    setAsking(false);
  };

  return (
    <form action={action} className="grid justify-items-start gap-2">
      <input type="hidden" name="staffId" value={staffId} />
      <select
        name="role"
        value={value}
        aria-label={label}
        disabled={pending}
        onChange={(e) => {
          setValue(e.target.value as StaffRole);
          setAsking(false);
        }}
        className="min-h-9 cursor-pointer rounded-xl border border-edge bg-surface px-2.5 text-[15px] disabled:text-faint">
        {STAFF_ROLE_ORDER.map((r) => (
          <option key={r} value={r}>
            {roles[r]}
          </option>
        ))}
      </select>
      {asking && promotion ? (
        <div role="alertdialog" aria-label={label} className="grid max-w-[36ch] gap-2">
          <p className="text-sm">{fill(promotion === 'owner' ? d.confirmOwner : d.confirmAdmin, { name })}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" kind="quiet" small onClick={cancel} autoFocus>
              {d.keep}
            </Button>
            <SubmitButton small>{fill(d.makeRole, { role: roles[promotion] })}</SubmitButton>
          </div>
        </div>
      ) : changed ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" kind="quiet" small onClick={cancel}>
            {d.cancelRole}
          </Button>
          {promotion ? (
            <Button type="button" small onClick={() => setAsking(true)}>
              {d.saveRole}
            </Button>
          ) : (
            <SubmitButton small>{d.saveRole}</SubmitButton>
          )}
        </div>
      ) : null}
      <noscript>
        <SubmitButton kind="secondary" small>
          {saveLabel}
        </SubmitButton>
      </noscript>
    </form>
  );
}

/**
 * Switch a member off (their sessions end at once) or back on. Switching off asks once more in place:
 * the button becomes "Yes, switch off" beside "Keep".
 */
export function StatusControl({ staffId, name, active, d }: { staffId: string; name: string; active: boolean; d: Dict['staff'] }) {
  const [state, action] = useActionState(setStaffActive, IDLE);
  const [asking, setAsking] = useState(false);
  useResultToast(state);
  if (active && !asking) {
    return (
      <Button kind="secondary" small aria-label={fill(d.switchOffLabel, { name })} onClick={() => setAsking(true)}>
        {d.switchOff}
      </Button>
    );
  }
  return (
    <form action={action} onSubmit={() => setAsking(false)} className="inline-flex flex-wrap justify-end gap-2">
      <input type="hidden" name="staffId" value={staffId} />
      <input type="hidden" name="active" value={active ? 'false' : 'true'} />
      {active ? (
        <Button type="button" kind="quiet" small onClick={() => setAsking(false)}>
          {d.keep}
        </Button>
      ) : null}
      <SubmitButton kind="secondary" small aria-label={fill(active ? d.switchOffYesLabel : d.switchOnLabel, { name })}>
        {active ? d.switchOffYes : d.switchOn}
      </SubmitButton>
    </form>
  );
}

/** Clears a member's lost authenticator app; asks once more in place, as switching off does. */
export function MfaResetControl({ staffId, name, d }: { staffId: string; name: string; d: Dict['staff'] }) {
  const [state, action] = useActionState(resetStaffMfa, IDLE);
  const [asking, setAsking] = useState(false);
  useResultToast(state);
  if (!asking) {
    return (
      <Button kind="quiet" small aria-label={fill(d.mfaResetLabel, { name })} onClick={() => setAsking(true)}>
        {d.mfaReset}
      </Button>
    );
  }
  return (
    <form action={action} onSubmit={() => setAsking(false)} className="inline-flex flex-wrap justify-end gap-2">
      <input type="hidden" name="staffId" value={staffId} />
      <Button type="button" kind="quiet" small onClick={() => setAsking(false)}>
        {d.keep}
      </Button>
      <SubmitButton kind="secondary" small aria-label={fill(d.mfaResetYesLabel, { name })}>
        {d.mfaResetYes}
      </SubmitButton>
    </form>
  );
}
