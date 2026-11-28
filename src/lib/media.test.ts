import { describe, expect, it } from 'vitest';

import { earlyProblem, factsProblem, move } from './media';

describe('gallery files in the browser', () => {
  it('takes MP4 videos and JPEG, PNG and WebP photos, within their sizes', () => {
    expect(earlyProblem({ type: 'video/mp4', size: 1e6 }, true)).toBeNull();
    expect(earlyProblem({ type: 'image/webp', size: 1e6 }, false)).toBeNull();
    expect(earlyProblem({ type: 'video/mp4', size: 1e6 }, false)).toBe('no_videos');
    expect(earlyProblem({ type: 'image/gif', size: 10 }, true)).toBe('wrong_type');
    expect(earlyProblem({ type: 'video/quicktime', size: 10 }, true)).toBe('wrong_type');
    expect(earlyProblem({ type: 'video/mp4', size: 51 * 1024 * 1024 }, true)).toBe('too_big');
    expect(earlyProblem({ type: 'image/jpeg', size: 11 * 1024 * 1024 }, true)).toBe('too_big');
  });

  it('checks the frame and the length it read', () => {
    expect(factsProblem({ width: 1080, height: 1920, durationMs: 6000 })).toBeNull();
    expect(factsProblem({ width: 100, height: 1920 })).toBe('bad_size');
    expect(factsProblem({ width: 1080, height: 1920, durationMs: 200 })).toBe('bad_length');
  });

  it('moves a file earlier or later, and not past the ends', () => {
    expect(move(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(move(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(move(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
});
