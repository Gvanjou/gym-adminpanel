import { describe, expect, it } from 'vitest';

import { dict } from '@/i18n';

import { failureText, problemText } from './form';

const en = dict('en');

describe('form wording', () => {
  it('words each failure the api can answer with', () => {
    expect(failureText(en, { code: 'rate_limited', status: 429, retryAfterSec: 61 })).toBe('Too many tries. Wait 2 min and try again.');
    expect(failureText(en, { code: 'conflict', status: 409, details: { reason: 'last_owner' } })).toBe('One active owner must remain.');
    expect(failureText(en, { code: 'conflict', status: 409, details: { reason: 'no_draft' } })).toBe('There is no saved draft.');
    expect(failureText(dict('ka'), { code: 'forbidden', status: 403 })).toBe('შენი როლი ამას ვერ გააკეთებს.');
    expect(failureText(en, { code: 'bad_response', status: 502 })).toBe('Something went wrong on our side. Try again.');
  });

  it('puts a text problem under its own box, with the limits filled in', () => {
    const problems = [{ field: 'cues', locale: 'ka', rule: 'too_many' }, { field: 'name', locale: 'en', rule: 'too_long' }] as const;
    expect(problemText(en.editor, [...problems], 'cues', 'ka')).toBe('Too many lines: up to 8.');
    expect(problemText(en.editor, [...problems], 'name', 'en')).toBe('Too long: a name up to 80 characters, a line up to 240.');
    expect(problemText(en.editor, [...problems], 'name', 'ka')).toBeNull();
  });
});
