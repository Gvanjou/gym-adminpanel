'use client';

import { Check, ChevronDown, Copy } from 'lucide-react';
import { useActionState, useState, useTransition } from 'react';

import { Button, Notice, SelectField, SubmitButton, TextField } from '@/components/ui';
import { fill, type Dict } from '@/i18n';
import { IDLE, type FormState } from '@/lib/form';
import { createPromo, promoUses, setPromoActive } from '@/server/actions';

import { useResultToast } from './useResultToast';

const LENGTHS = [['7', 'd7'], ['30', 'd30'], ['90', 'd90'], ['365', 'd365'], ['lifetime', 'lifetime']] as const;

/** Make a code: how long, how many phones, a label, a last day. The new code shows once, with Copy. */
export function PromoCreate({ d }: { d: Dict['ops']['promos'] }) {
  const [state, action] = useActionState<FormState & { code?: string }, FormData>(createPromo, IDLE);
  const [copied, setCopied] = useState(false);
  const v = state.status === 'error' ? (state.values ?? {}) : {};
  return (
    <div className="grid gap-4">
      {state.code ? (
        <div role="status" className="grid gap-3 rounded-2xl bg-iris-soft p-4 shadow-[inset_0_0_0_1px_var(--color-iris-line)] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="grid gap-1">
            <p className="text-sm text-muted">{d.madeTitle}</p>
            <p className="num text-2xl tracking-wider break-all select-all">{state.code}</p>
            <p className="text-sm text-muted">{d.madeLead}</p>
          </div>
          <Button
            onClick={async () => {
              await navigator.clipboard.writeText(state.code!);
              setCopied(true);
            }}>
            {copied ? <Check aria-hidden="true" size={18} /> : <Copy aria-hidden="true" size={18} />}
            {copied ? d.copied : d.copy}
          </Button>
        </div>
      ) : null}
      <form action={action} onSubmit={() => setCopied(false)} className="panel grid gap-4 p-4 sm:p-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SelectField name="length" label={d.length} defaultValue={v.length ?? '30'}>
            {LENGTHS.map(([value, key]) => (
              <option key={value} value={value}>
                {d.lengths[key]}
              </option>
            ))}
          </SelectField>
          <TextField name="uses" label={d.uses} type="number" inputMode="numeric" min={1} max={100000} defaultValue={v.uses ?? '1'} />
          <TextField name="label" label={d.label} hint={d.labelHint} maxLength={100} defaultValue={v.label} autoComplete="off" />
          <TextField name="until" label={d.until} hint={d.untilHint} type="date" defaultValue={v.until} />
        </div>
        {state.status === 'error' && state.message ? <Notice tone="error">{state.message}</Notice> : null}
        <SubmitButton className="justify-self-start">{d.make}</SubmitButton>
      </form>
    </div>
  );
}

/** Switch a code off or on. */
export function PromoSwitch({ id, active, d }: { id: string; active: boolean; d: Dict['ops']['promos'] }) {
  const [state, action] = useActionState(setPromoActive, IDLE);
  useResultToast(state);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={String(!active)} />
      <SubmitButton kind="secondary" small>
        {active ? d.switchOff : d.switchOn}
      </SubmitButton>
    </form>
  );
}

/** Who used a code: read when opened, the date and kind of phone for each use. */
export function PromoUses({ id, d, platformName }: { id: string; d: Dict['ops']['promos']; platformName: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const [uses, setUses] = useState<Awaited<ReturnType<typeof promoUses>>>(null);
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          if (!uses) start(async () => setUses(await promoUses(id)));
        }}
        className="inline-flex min-h-9 items-center gap-1 justify-self-start text-sm text-iris">
        {d.whoUsed}
        <ChevronDown aria-hidden="true" size={15} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        pending || !uses ? (
          <span className="shimmer h-4 w-40 rounded" />
        ) : uses.length ? (
          <ul className="grid gap-1 text-sm text-muted">
            {uses.map((u, i) => (
              <li key={i}>
                {fill(d.useLine, { date: u.date, platform: platformName[u.platform] ?? u.platform })}
                {u.account ? ` · ${d.account}` : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-faint">{d.noUses}</p>
        )
      ) : null}
    </div>
  );
}
