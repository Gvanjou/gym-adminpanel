import { describe, expect, it } from 'vitest';

import type { ExerciseText } from './api/types';
import { countLines, russianComplete, textFromForm, textToForm } from './exerciseForm';

const TEXT: ExerciseText = { name: { ka: 'ჩაჯდომა', en: 'Squat', ru: 'Присед' }, cues: { ka: ['ერთი', 'ორი'], en: ['One', 'Two'], ru: ['Раз', 'Два'] }, mistakes: { ka: ['შეცდომა'], en: ['Mistake'] } };

describe('exercise editor boxes', () => {
  it('turns a text into boxes and back without changing it', () => {
    const form = textToForm(TEXT);
    expect(form['cues.ka']).toBe('ერთი\nორი');
    expect(form['mistakes.ru']).toBe('');
    expect(textFromForm(form)).toEqual({ text: TEXT, problems: [] });
  });

  it('reads what a person types: blank lines, stray spaces, Windows line ends', () => {
    const form = { ...textToForm(TEXT), 'cues.ka': '  ერთი  \r\n\r\n ორი\n', 'name.ru': '   ' };
    const { text, problems } = textFromForm(form);
    expect(problems).toEqual([]);
    expect(text?.cues.ka).toEqual(['ერთი', 'ორი']);
    expect(text?.name.ru).toBeUndefined();
    expect(countLines(form['cues.ka'])).toBe(2);
  });

  it('names the box that breaks a rule', () => {
    const form = { ...textToForm(TEXT), 'name.en': '', 'mistakes.ka': Array(9).fill('x').join('\n') };
    expect(textFromForm(form).problems).toEqual([
      { field: 'mistakes', locale: 'ka', rule: 'too_many' },
      { field: 'name', locale: 'en', rule: 'required' },
    ]);
  });

  it('says whether Russian covers what English has', () => {
    expect(russianComplete(TEXT)).toBe(false);
    expect(russianComplete({ ...TEXT, mistakes: { ...TEXT.mistakes, ru: ['Ошибка'] } })).toBe(true);
    expect(russianComplete({ ...TEXT, name: { ka: 'ა', en: 'A' } })).toBe(false);
  });
});
