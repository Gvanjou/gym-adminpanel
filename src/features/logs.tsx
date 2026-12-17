'use client';

import { Check, LoaderCircle, RotateCcw } from 'lucide-react';
import { useTransition } from 'react';
import { toast } from 'sonner';

import type { LogLevel, LogSource } from '@/lib/api/types';
import { resolveLog } from '@/server/actions';

/**
 * A problem's mark at the start of its row: an orange pulse for an open error, a quiet ring for an open
 * warning, an Iris check once fixed. The level is also in words beside it, never told by colour alone.
 */
export function LogMark({ level, fixed }: { level: LogLevel; fixed: boolean }) {
  if (fixed) {
    return (
      <span aria-hidden="true" className="mt-0.5 grid size-8 place-items-center rounded-full bg-iris-soft text-iris">
        <Check size={16} strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="relative mt-0.5 grid size-8 place-items-center">
      {level === 'error' ? <span className="absolute inset-1 animate-ping rounded-full bg-danger/25 [animation-duration:2.4s] motion-reduce:hidden" /> : null}
      <span className={`relative size-3 rounded-full ${level === 'error' ? 'bg-danger shadow-[0_0_12px_var(--color-danger)]' : 'border-2 border-muted'}`} />
    </span>
  );
}

const CHIP: Record<LogSource, string> = {
  api: 'bg-iris-soft text-iris',
  job: 'bg-elevated text-chart-pale',
  app: 'bg-elevated text-muted shadow-[inset_0_0_0_1px_var(--color-hairline)]',
};

export function SourceChip({ source, label }: { source: LogSource; label: string }) {
  return <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium ${CHIP[source]}`}>{label}</span>;
}

/** Marks the problem fixed, or opens it again; the page re-reads after. */
export function ResolveButton({ id, fixed, labels }: { id: number; fixed: boolean; labels: { markFixed: string; reopen: string } }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await resolveLog(id, !fixed);
          if (r.status === 'ok') toast.success(r.message);
          else toast.error(r.message);
        })
      }
      className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-[15px] font-medium transition-[background-color,scale] duration-150 enabled:active:scale-[0.97] disabled:opacity-60 ${
        fixed ? 'bg-surface text-text shadow-[inset_0_0_0_1px_var(--color-edge)] hover:bg-elevated' : 'bg-iris-deep text-on-iris hover:bg-iris-hover'
      }`}>
      {pending ? <LoaderCircle aria-hidden="true" size={18} className="animate-spin" /> : fixed ? <RotateCcw aria-hidden="true" size={18} /> : <Check aria-hidden="true" size={18} />}
      {fixed ? labels.reopen : labels.markFixed}
    </button>
  );
}
