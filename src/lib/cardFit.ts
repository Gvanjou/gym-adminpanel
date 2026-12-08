/*
 * The Today card's crop of a video (FS1's media card fit, 2 Dec), drawn in the Edit window so it shows what the phone
 * shows. The app's card is 1.5× the 16:9 frame's height at most (TODAY_CARD_MAX_ZOOM), so it is about 1.19 wide to
 * 1 tall, and it centres the window on focusX, clamped to the frame's edges (frontend preview/clipFit.ts coverFrame).
 */

import type { CardFit } from './api/types';

/** The card's width over its height on a phone: the 16:9 frame at 1.5× zoom. */
const CARD_ASPECT = 16 / 9 / 1.5;
/** One arrow-key step. */
export const FOCUS_STEP = 0.05;

/** The window's width as a share of the frame's, or null when the card takes the whole width (a square or tall cut). */
export function windowShare(width: number, height: number): number | null {
  if (width <= 0 || height <= 0) return null;
  const share = CARD_ASPECT / (width / height);
  return share < 1 ? share : null;
}

/** Rounded to 0.01 and kept in 0–1, as the api stores it. */
export function cleanFocus(x: number): number {
  return Math.round(Math.min(1, Math.max(0, x)) * 100) / 100;
}

/** Where the window starts, as a share of the frame's width: centred on focusX, never past an edge. */
export function windowLeft(focusX: number | null, share: number): number {
  return Math.min(1 - share, Math.max(0, (focusX ?? 0.5) - share / 2));
}

/** The kept file's save item: only the keys that changed, so the api leaves the rest as stored. */
export function fitChanges(stored: { focusX: number | null; cardFit: CardFit | null }, now: { focusX: number | null; cardFit: CardFit | null }): { focusX?: number | null; cardFit?: CardFit | null } {
  return {
    ...(now.focusX !== stored.focusX ? { focusX: now.focusX } : null),
    ...(now.cardFit !== stored.cardFit ? { cardFit: now.cardFit } : null),
  };
}
