import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const parts = readFileSync(join(__dirname, 'campaigns', 'parts.tsx'), 'utf8');

// Spec 77 audit, the two Low cards: a failed price preview never shimmers for ever and can be asked again; the new
// one-time code takes the focus, so it is the first thing seen after New campaign and after Add a code.
describe('campaign forms', () => {
  it('a failed preview shows its line with Try again, which asks the same discount once more', () => {
    expect(parts).toMatch(/preview\.failed \? \([\s\S]*?\{t\.previewFailed\}[\s\S]*?onClick=\{preview\.retry\}[\s\S]*?\{d\.common\.tryAgain\}/);
    expect(parts).toContain('}, [key, tries]);');
    expect(parts).toMatch(/const retry = \(\) => \{\s*setAnswer\(null\);\s*setTries\(\(n\) => n \+ 1\);/);
    expect(parts).toContain('loading: Boolean(key) && !data && !failed');
  });

  it('the new code box takes the focus when it appears', () => {
    expect(parts).toContain('useEffect(() => box.current?.focus(), []);');
    expect(parts).toMatch(/<div ref=\{box\} tabIndex=\{-1\} role="status"/);
  });
});
