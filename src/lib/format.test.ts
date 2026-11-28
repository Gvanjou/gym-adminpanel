import { describe, expect, it } from 'vitest';

import { dict } from '@/i18n';

import type { ExerciseText } from './api/types';
import { actionLabel, changeText, promotionToConfirm, textDiff } from './format';

const en = dict('en');
const ka = dict('ka');
const TEXT: ExerciseText = { name: { ka: 'ჩაჯდომა', en: 'Squat' }, cues: { ka: ['ერთი'], en: ['One'] }, mistakes: { ka: [], en: [] } };

describe('log wording', () => {
  it('words a staff change in the panel language', () => {
    expect(changeText(en, { action: 'staff.role', before: { role: 'support' }, after: { role: 'admin' } })).toBe('Role: Support → Admin');
    expect(changeText(ka, { action: 'staff.disable', before: { status: 'active' }, after: { status: 'disabled' } })).toBe('სტატუსი: აქტიური → გამორთული');
    expect(changeText(en, { action: 'staff.invite', before: null, after: { name: 'Ana', email: 'ana@example.ge', role: 'content' } })).toBe('Ana (ana@example.ge) as Content editor');
    expect(changeText(en, { action: 'staff.sign_in', before: null, after: null })).toBe('');
  });

  it('names the parts of a text that changed, never the text itself', () => {
    const after: ExerciseText = { ...TEXT, name: { ka: 'ახალი', en: 'Squat', ru: 'Присед' }, cues: { ka: ['ერთი'], en: ['One', 'Two'] } };
    expect(textDiff(en, TEXT, after)).toBe('Name (Georgian, Russian), How to do it (English)');
    expect(changeText(en, { action: 'exercise.publish', before: TEXT as never, after: after as never })).toBe('Changed: Name (Georgian, Russian), How to do it (English)');
    expect(changeText(en, { action: 'exercise.publish', before: TEXT as never, after: TEXT as never })).toBe('');
    expect(changeText(en, { action: 'exercise.restore', before: null, after: { version: 4 } })).toBe('Version 4');
    expect(changeText(en, { action: 'exercise.discard_draft', before: TEXT as never, after: null })).toBe('');
  });

  it('words a change of the other text and of training data', () => {
    const name = { ka: 'ჰანტელები', en: 'Dumbbells' };
    expect(changeText(en, { action: 'content.publish', before: { name } as never, after: { name: { ...name, ru: 'Гантели' } } as never })).toBe('Changed: Name (Russian)');
    expect(changeText(en, { action: 'content.publish', before: { name, cues: { ka: ['ა'], en: ['a'] } } as never, after: { name, cues: { ka: ['ბ'], en: ['a'] } } as never })).toBe('Changed: How to do it (Georgian)');
    const data = { level: 2, contraindications: ['knee'], startRatio: { male: 0.4, female: 0.24 } };
    const after = { level: 3, contraindications: ['wrist', 'knee'], startRatio: { male: 0.45, female: 0.24 } };
    expect(changeText(en, { action: 'exercise.training', before: data as never, after: after as never })).toBe('Lowest level: 2 → 3, Never with an injury of: Knee → Knee, Wrist, First weight, men: 0.4 → 0.45');
    expect(changeText(ka, { action: 'exercise.training', before: data as never, after: { ...data, contraindications: [] } as never })).toBe('არასდროს ამ ტრავმის დროს: მუხლი → არც ერთი');
    expect(changeText(en, { action: 'exercise.training', before: null, after: after as never })).toBe('');
  });

  it('shows an action this build does not know as it is stored', () => {
    expect(actionLabel(ka, 'staff.role')).toBe('შეცვალა როლი');
    expect(actionLabel(en, 'program.publish')).toBe('program.publish');
  });
});

describe('promotionToConfirm', () => {
  it('asks before a move up to Owner or Admin', () => {
    expect(promotionToConfirm('viewer', 'owner')).toBe('owner');
    expect(promotionToConfirm('admin', 'owner')).toBe('owner');
    expect(promotionToConfirm('support', 'admin')).toBe('admin');
  });

  it('saves a move down or between the other roles at once', () => {
    expect(promotionToConfirm('owner', 'admin')).toBeNull();
    expect(promotionToConfirm('viewer', 'content')).toBeNull();
    expect(promotionToConfirm('admin', 'admin')).toBeNull();
  });
});
