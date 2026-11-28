import { describe, expect, it } from 'vitest';

import { dict, fill, formatGel } from './index';

/** Some keys hold dots (action names), so paths are joined with a character no key has. */
const SEP = '/';

/** Every key path of a dictionary, so the two languages can be compared. */
function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}${SEP}${k}` : k));
}
const places = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
const at = (d: unknown, path: string) => path.split(SEP).reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], d) as string;

describe('panel languages', () => {
  it('Georgian has every English key, each non-empty, with the same {places}', () => {
    const en = dict('en');
    const ka = dict('ka');
    expect(keys(ka).sort()).toEqual(keys(en).sort());
    for (const path of keys(en)) {
      expect(at(ka, path).trim(), path).not.toBe('');
      expect(places(at(ka, path)), path).toBe(places(at(en, path)));
    }
  });

  it('fills places and leaves unknown ones visible', () => {
    expect(fill('Members: {n}', { n: 3 })).toBe('Members: 3');
    expect(fill('{a} and {b}', { a: 'x' })).toBe('x and {b}');
  });

  it('shows tetri as lari in each language, without empty decimals', () => {
    expect(formatGel('en', 2999)).toBe('29.99 ₾');
    expect(formatGel('ka', 2999)).toBe('29,99 ₾');
    expect(formatGel('ka', 12000)).toBe('120 ₾');
  });
});
