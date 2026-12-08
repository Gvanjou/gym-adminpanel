'use client';

import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

import type { Dict } from '@/i18n';
import type { CardFit as Fit } from '@/lib/api/types';
import { cleanFocus, FOCUS_STEP, windowLeft, windowShare } from '@/lib/cardFit';

export interface FitValue {
  focusX: number | null;
  cardFit: Fit | null;
}

/**
 * A video's Today card fit (FS1's media card fit, 2 Dec): its poster with the tall card's crop window over it, dragged
 * sideways (or moved by the arrow keys) to set focusX. Shown only where the card crops: a square or tall cut already
 * fills it. Every Today card is tall now, so the old "whole frame" switch is gone (Designer, 2 Dec); a stored cardFit
 * is left as it is and never sent unless changed.
 */
export function CardFitBlock({ src, width, height, value, onChange, canEdit, cover, d }: { src: string | undefined; width: number; height: number; value: FitValue; onChange: (v: FitValue) => void; canEdit: boolean; cover: boolean; d: Dict['edit']['media']['fit'] }) {
  const frame = useRef<HTMLDivElement>(null);
  const share = windowShare(width, height);
  if (share === null) return null;
  const focus = value.focusX ?? 0.5;
  const left = windowLeft(value.focusX, share);

  const setFocus = (x: number) => onChange({ ...value, focusX: cleanFocus(x) });
  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const box = frame.current?.getBoundingClientRect();
    if (box && box.width > 0) setFocus((e.clientX - box.left) / box.width);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -FOCUS_STEP : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? FOCUS_STEP : null;
    if (by !== null) setFocus(focus + by);
    else if (e.key === 'Home') setFocus(0);
    else if (e.key === 'End') setFocus(1);
    else return;
    e.preventDefault();
  };

  return (
    <div className="grid gap-2 border-t border-hairline p-2.5 text-sm">
      <p className="font-medium">{d.title}</p>
      <div
        ref={frame}
        className={`relative overflow-hidden rounded-lg bg-elevated select-none ${canEdit ? 'cursor-ew-resize touch-none' : ''}`}
        style={{ aspectRatio: `${width} / ${height}` }}
        {...(canEdit
          ? {
              role: 'slider',
              tabIndex: 0,
              'aria-label': d.window,
              'aria-valuemin': 0,
              'aria-valuemax': 100,
              'aria-valuenow': Math.round(focus * 100),
              'aria-valuetext': `${Math.round(focus * 100)}%`,
              onKeyDown: onKey,
              onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                fromPointer(e);
              },
              onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e);
              },
            }
          : null)}>
        {src ? (
          // A plain img, as the tiles above: the media bucket's address is a server setting.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
        ) : null}
        {/* What the card leaves out is dimmed; the window is what the phone shows. */}
        <span className="absolute inset-y-0 left-0 bg-ground/70" style={{ width: `${left * 100}%` }} />
        <span className="absolute inset-y-0 right-0 bg-ground/70" style={{ width: `${(1 - left - share) * 100}%` }} />
        <span className="absolute inset-y-0 rounded-sm shadow-[inset_0_0_0_2px_var(--color-iris)]" style={{ left: `${left * 100}%`, width: `${share * 100}%` }} />
      </div>
      {canEdit ? <p className="text-xs text-muted">{d.windowHint}</p> : null}
      <p className="text-xs text-muted">{cover ? d.onToday : d.notOnToday}</p>
    </div>
  );
}
