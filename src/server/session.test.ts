import { describe, expect, it } from 'vitest';

import { sessionMaxAge } from './session';

describe('staff session cookie', () => {
  it('lives until the api says the session ends, and is cleared for a past or unreadable time', () => {
    const now = Date.parse('2026-11-24T10:00:00Z');
    expect(sessionMaxAge('2026-11-24T22:00:00Z', now)).toBe(12 * 3600);
    expect(sessionMaxAge('2026-11-24T09:00:00Z', now)).toBe(0);
    expect(sessionMaxAge('soon', now)).toBe(0);
  });
});
