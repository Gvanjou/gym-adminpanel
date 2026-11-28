import { describe, expect, it } from 'vitest';

import { change, compact, niceTicks, share, sumDays } from './chart';

describe('chart arithmetic', () => {
  it('gives an axis round steps that reach the largest value', () => {
    expect(niceTicks(37)).toEqual([0, 10, 20, 30, 40]);
    expect(niceTicks(40)).toEqual([0, 10, 20, 30, 40]);
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(1)).toEqual([0, 1]);
    expect(niceTicks(1450)).toEqual([0, 500, 1000, 1500]);
    expect(niceTicks(0)).toEqual([0, 1, 2, 3, 4]);
    // Money in lari may step by halves; counts never do.
    expect(niceTicks(1.6, 4, false)).toEqual([0, 0.5, 1, 1.5, 2]);
    for (const max of [1, 2, 7, 9, 11, 99, 101, 4129.7, 88000]) {
      const ticks = niceTicks(max);
      expect(ticks.at(-1)!, String(max)).toBeGreaterThanOrEqual(max);
      expect(ticks.length, String(max)).toBeLessThanOrEqual(7);
      expect(ticks.every(Number.isInteger), String(max)).toBe(true);
    }
  });

  it('shortens large axis numbers', () => {
    expect([compact(0), compact(950), compact(1200), compact(15000), compact(3400000)]).toEqual(['0', '950', '1.2K', '15K', '3.4M']);
  });

  it('compares with the period before, and says nothing when that was empty', () => {
    expect(change(120, 100)).toEqual({ direction: 'up', percent: 20 });
    expect(change(50, 100)).toEqual({ direction: 'down', percent: 50 });
    expect(change(7, 7)).toEqual({ direction: 'flat', percent: 0 });
    expect(change(5, 0)).toEqual({ direction: 'up', percent: null });
    expect(change(0, 0)).toEqual({ direction: 'flat', percent: null });
  });

  it('sums the last days and the days before them', () => {
    const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((workouts) => ({ workouts }));
    expect([sumDays(rows, 'workouts', 3), sumDays(rows, 'workouts', 3, 3), sumDays(rows, 'workouts', 30), sumDays([], 'workouts', 7)]).toEqual([27, 18, 55, 0]);
    expect([share(1, 3), share(0, 0), share(5, 5)]).toEqual([33, 0, 100]);
  });
});
