import { fill, type Dict } from '@/i18n';

import { TEXT_LIMITS, type PlanCheck, type TextField, type TextLocale, type TextProblem } from './api/types';
import type { Field } from './schema';
import type { TrainingFormProblem } from './trainingForm';

/**
 * What a form's Server Action answers. `values` echoes what was typed, so a form that React resets
 * after the action, or a page without its scripts, still shows the input.
 */
export type FormState = {
  status: 'idle' | 'error' | 'ok';
  wrong?: Field[];
  message?: string;
  values?: Record<string, string>;
  /** The sign-in's second step: the code was sent; resend allowed after this many seconds. */
  codeSent?: { email: string; resendAfterSec: number; at: number };
  /** The exercise editor: each rule a text broke, by field and language. */
  problems?: TextProblem[];
  /** The training-data form: the rules a value broke, and the plan check's answer. */
  trainingProblems?: TrainingFormProblem[];
  check?: PlanCheck;
};

export const IDLE: FormState = { status: 'idle' };

/** One line for any api failure a form doesn't word itself. */
export function failureText(d: Dict, f: { code: string; status: number; retryAfterSec?: number; details?: Record<string, unknown> }): string {
  if (f.code === 'network') return d.error.network;
  if (f.code === 'rate_limited') return fill(d.error.rateLimited, { minutes: Math.max(1, Math.ceil((f.retryAfterSec ?? 60) / 60)) });
  if (f.code === 'forbidden') return d.error.forbidden;
  if (f.code === 'conflict') {
    if (f.details?.reason === 'exists') return d.error.exists;
    if (f.details?.reason === 'self') return d.error.self;
    if (f.details?.reason === 'last_owner') return d.error.lastOwner;
    if (f.details?.reason === 'no_draft') return d.error.noDraft;
    if (f.details?.reason === 'unsafe') return d.error.unsafe;
    if (f.details?.reason === 'unchanged') return d.error.unchanged;
    if (f.details?.reason === 'not_manual') return d.error.notManual;
    if (f.details?.reason === 'ended') return d.error.proEnded;
    if (f.details?.reason === 'no_subscription') return d.error.noSubscription;
    if (f.details?.reason === 'email_mismatch') return d.error.emailMismatch;
  }
  if (f.code === 'not_found') return d.error.notFound;
  return d.error.server;
}

export function fieldText(d: Dict, field: Field): string {
  if (field === 'confirmEmail') return d.error.emailMismatch;
  return field === 'email' || field === 'code' || field === 'name' || field === 'role' || field === 'days' || field === 'note' ? d.invalid[field] : d.invalid.other;
}

/** The message under one box of the exercise editor, or null when its text is fine. */
export function problemText(d: Dict['editor'], problems: TextProblem[] | undefined, field: TextField, locale: TextLocale): string | null {
  const p = problems?.find((x) => x.field === field && x.locale === locale);
  return p ? fill(d.problem[p.rule], TEXT_LIMITS) : null;
}
