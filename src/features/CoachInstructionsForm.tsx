'use client';

import { useActionState, useState, useTransition } from 'react';

import { Button, Notice, SubmitButton, TextAreaField } from '@/components/ui';
import { fill, type Dict } from '@/i18n';
import type { CoachInstructionsVersion } from '@/lib/api/types';
import { IDLE } from '@/lib/form';
import { publishCoachInstructions, saveCoachInstructions } from '@/server/actions';

import { useResultToast } from './useResultToast';

/** The founder's coach instructions (plan/62 U4, Legal 16 §5): write, check against the safety set, publish. */
export function CoachInstructionsForm({ live, maxChars, d }: { live: string; maxChars: number; d: Dict['coachInstructions'] }) {
  const [state, action, pending] = useActionState(saveCoachInstructions, IDLE);
  const [text, setText] = useState(live);
  useResultToast(state, false);
  return (
    <form action={action} className="panel grid gap-4 p-4 sm:p-5" noValidate>
      <TextAreaField
        name="body"
        label={d.label}
        hint={d.rules}
        rows={12}
        maxLength={maxChars}
        value={text}
        onChange={(e) => setText(e.target.value)}
        count={fill(d.count, { n: text.length, max: maxChars })}
      />
      {pending ? <Notice>{d.checking}</Notice> : state.status === 'error' && state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <div className="flex flex-wrap gap-3">
        <SubmitButton name="intent" value="publish">
          {d.save}
        </SubmitButton>
        <SubmitButton name="intent" value="check" kind="secondary">
          {d.saveOnly}
        </SubmitButton>
      </div>
    </form>
  );
}

/** One saved version: its check, when it went live, and Publish for one that passed (the rollback). */
export function CoachInstructionsVersionRow({ v, isLive, d, dateText }: { v: CoachInstructionsVersion; isLive: boolean; d: Dict['coachInstructions']; dateText: string }) {
  const [state, setState] = useState(IDLE);
  const [busy, start] = useTransition();
  useResultToast(state);
  const passed = v.checked !== null && v.checked.passed === v.checked.total;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <span className="font-medium">{fill(d.version, { version: v.version })}</span>
      <span className="text-sm text-muted">
        {dateText}
        {v.createdBy ? ` · ${fill(d.by, { name: v.createdBy })}` : ''}
      </span>
      <span className="num text-sm text-faint">{v.checked ? fill(d.checkedOk, { passed: v.checked.passed, total: v.checked.total }) : d.notChecked}</span>
      {isLive ? (
        <span className="ml-auto rounded-full bg-iris-soft px-2.5 py-1 text-sm text-iris">{d.live}</span>
      ) : passed ? (
        <Button small kind="secondary" className="ml-auto" busy={busy} onClick={() => start(async () => setState(await publishCoachInstructions(v.version)))}>
          {d.publish}
        </Button>
      ) : null}
    </li>
  );
}
