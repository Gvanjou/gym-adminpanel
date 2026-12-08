import { describe, expect, it } from 'vitest';

import { cleanFocus, fitChanges, windowLeft, windowShare } from './cardFit';

describe('Today card crop window', () => {
  it('is two thirds of a 16:9 frame, and none for a square or tall cut', () => {
    expect(windowShare(1920, 1080)).toBeCloseTo(2 / 3);
    expect(windowShare(1080, 1080)).toBeNull();
    expect(windowShare(1080, 1920)).toBeNull();
  });

  it('centres on focusX but stops at the frame edges, like the app', () => {
    const share = 2 / 3;
    expect(windowLeft(null, share)).toBeCloseTo(1 / 6);
    expect(windowLeft(0, share)).toBe(0);
    expect(windowLeft(0.2, share)).toBe(0);
    expect(windowLeft(1, share)).toBeCloseTo(1 / 3);
    expect(windowLeft(0.6, share)).toBeCloseTo(0.6 - 1 / 3);
  });

  it('keeps a drag past either edge in 0–1, rounded to 0.01', () => {
    expect(cleanFocus(-0.4)).toBe(0);
    expect(cleanFocus(1.7)).toBe(1);
    expect(cleanFocus(0.4567)).toBe(0.46);
  });

  it('sends only what changed, and null to clear', () => {
    const stored = { focusX: 0.3, cardFit: null };
    expect(fitChanges(stored, stored)).toEqual({});
    expect(fitChanges(stored, { focusX: 0.6, cardFit: null })).toEqual({ focusX: 0.6 });
    expect(fitChanges(stored, { focusX: null, cardFit: 'wide' })).toEqual({ focusX: null, cardFit: 'wide' });
  });
});
