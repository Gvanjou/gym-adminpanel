import { describe, expect, it } from 'vitest';

import { dayKey, formatDay, formatRelative } from './index';

const NOW = Date.parse('2026-11-25T10:00:00Z'); // 14:00 in Tbilisi

describe('times in words', () => {
  it('says how long ago, in the panel language', () => {
    expect(formatRelative('en', '2026-11-22T10:00:00Z', NOW)).toBe('3 days ago');
    expect(formatRelative('en', '2026-11-25T09:59:40Z', NOW)).toBe('this minute');
    expect(formatRelative('en', '2026-12-09T10:00:00Z', NOW)).toBe('in 2 weeks');
    expect(formatRelative('ka', '2026-11-22T10:00:00Z', NOW)).toMatch(/3/);
  });

  it('groups by the day in Georgia, not in the server\'s zone', () => {
    // 21:30 UTC on the 24th is already the 25th in Tbilisi.
    expect(dayKey('2026-11-24T21:30:00Z')).toBe('2026-11-25');
    const words = { today: 'Today', yesterday: 'Yesterday' };
    expect(formatDay('en', '2026-11-24T21:30:00Z', NOW, words)).toBe('Today');
    expect(formatDay('en', '2026-11-24T08:00:00Z', NOW, words)).toBe('Yesterday');
    expect(formatDay('en', '2026-11-20T08:00:00Z', NOW, words)).toBe('Friday 20 November');
  });
});
