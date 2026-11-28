import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const path = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const here = (rel: string) => readFileSync(path(rel), 'utf8');
const SOURCE = '../../../../backend/supabase/functions/_shared/admin-api.ts';

describe('admin api types copy', () => {
  // The panel and the api must agree on every shape and on what each role may do. The panel is also
  // pushed on its own repository, where the backend isn't there.
  it.runIf(existsSync(path(SOURCE)))('matches backend/supabase/functions/_shared/admin-api.ts after its header lines', () => {
    expect(here('./types.ts').split('\n').slice(3).join('\n')).toBe(here(SOURCE));
  });
});
