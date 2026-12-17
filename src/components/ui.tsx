'use client';

import { CircleAlert, Info, LoaderCircle } from 'lucide-react';
import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useFormStatus } from 'react-dom';

/*
 * The panel's form kit, in the app's v2 language but denser than the website: 44-tall controls with
 * visible labels, Iris for the one main action, the orange `danger` for errors (never red).
 */

const BOX = 'min-h-11 w-full rounded-xl border border-edge bg-surface px-3.5 text-text placeholder:text-faint transition-colors focus:border-text aria-[invalid=true]:border-danger';

function Labelled({ id, label, hint, error, className, children }: { id: string; label: string; hint?: string; error?: string | null; className?: string; children: ReactNode }) {
  return (
    <div className={`grid content-start gap-1.5 ${className ?? ''}`}>
      <label htmlFor={id} className="text-sm text-muted">
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-sm text-faint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const described = (id: string, hint?: string, error?: string | null) => [hint && !error ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;

/** A text input with its label above, an optional hint, and its error under it (read with the field). */
export function TextField({ label, hint, error, className, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string | null }) {
  const id = useId();
  return (
    <Labelled id={id} label={label} hint={hint} error={error} className={className}>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={described(id, hint, error)} className={BOX} {...input} />
    </Labelled>
  );
}

/** A text area for a list written one item per line; `count` shows how many lines are used. */
export function TextAreaField({ label, hint, error, count, className, ...area }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; error?: string | null; count?: string }) {
  const id = useId();
  return (
    <Labelled id={id} label={label} hint={hint} error={error} className={className}>
      <textarea id={id} aria-invalid={Boolean(error)} aria-describedby={described(id, hint, error)} className={`${BOX} resize-y py-2.5 leading-relaxed`} {...area} />
      {count ? <p className="num -mt-0.5 text-right text-sm text-faint">{count}</p> : null}
    </Labelled>
  );
}

export function SelectField({ label, hint, error, className, children, ...select }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string; error?: string | null }) {
  const id = useId();
  return (
    <Labelled id={id} label={label} hint={hint} error={error} className={className}>
      <select id={id} aria-invalid={Boolean(error)} aria-describedby={described(id, hint, error)} className={`${BOX} cursor-pointer`} {...select}>
        {children}
      </select>
    </Labelled>
  );
}

/**
 * The panel's button. `busy` shows a spinner, keeps the label (so the width holds) and blocks presses.
 * Disabled keeps its shape instead of fading out.
 */
export function Button({
  children,
  kind = 'primary',
  small,
  busy,
  disabled,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'secondary' | 'quiet' | 'danger'; small?: boolean; busy?: boolean }) {
  const look =
    kind === 'primary'
      ? 'bg-iris-deep text-on-iris hover:bg-iris-hover disabled:bg-elevated disabled:text-muted'
      : kind === 'secondary'
        ? 'bg-surface text-text shadow-[inset_0_0_0_1px_var(--color-edge)] hover:bg-elevated disabled:text-faint'
        : kind === 'danger'
          ? 'bg-danger/10 text-danger shadow-[inset_0_0_0_1px_var(--color-danger-line)] hover:bg-danger/20 disabled:text-faint'
          : 'text-muted hover:text-text disabled:text-faint';
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`relative inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-[background-color,color,scale] duration-150 enabled:active:scale-[0.97] disabled:cursor-not-allowed ${small ? 'min-h-9 px-3 text-sm' : 'min-h-11 px-5 text-[15px]'} ${look} ${className ?? ''}`}>
      <span className={`inline-flex items-center gap-2 ${busy ? 'invisible' : ''}`}>{children}</span>
      {busy ? <LoaderCircle aria-hidden="true" size={18} strokeWidth={2.25} className="absolute animate-spin motion-reduce:animate-none" /> : null}
    </button>
  );
}

/**
 * A form's submit button: busy while its form's Server Action runs, so no form keeps its own flag. In
 * a form with two actions (save, publish) only the pressed one spins; the other waits disabled.
 */
export function SubmitButton({ disabled, ...props }: Omit<Parameters<typeof Button>[0], 'type' | 'busy'>) {
  const { pending, action } = useFormStatus();
  const mine = !props.formAction || action === props.formAction;
  return <Button {...props} type="submit" busy={pending && mine} disabled={disabled || (pending && !mine)} />;
}

/** A one-line state: info is read politely, an error at once. Orange for errors, never red. */
export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' }) {
  const Icon = tone === 'error' ? CircleAlert : Info;
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl px-3.5 py-3 ${tone === 'error' ? 'bg-danger/10 text-danger' : 'bg-surface text-muted'}`}>
      <Icon aria-hidden="true" size={18} strokeWidth={2} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
