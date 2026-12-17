import { describe, expect, it } from 'vitest';

import { boldParts, staffUndertaking } from './staffUndertaking';

describe('the staff undertaking (Legal 62 Part A)', () => {
  it.each(['en', 'ka'] as const)('%s: eight points, the member named, every bold mark closed', (lang) => {
    const u = staffUndertaking(lang, 'Ana Beridze', 'Support');
    expect(u.points).toHaveLength(8);
    expect(u.intro).toContain('Ana Beridze, Support');
    // An unclosed ** would set the rest of the point in bold.
    for (const p of u.points) expect(boldParts(p).length % 2).toBe(1);
  });
});
