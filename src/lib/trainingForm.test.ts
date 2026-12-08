import { describe, expect, it } from 'vitest';

import { dict } from '@/i18n';

import { contentFromForm, contentRussianComplete, contentToForm } from './contentForm';
import { planProblemText, ratioRange, trainingFromForm, trainingLine, trainingToForm } from './trainingForm';

const BASE = { level: 2, contraindications: ['knee' as const], startRatio: { male: 0.4, female: 0.24 } };
const BODY = { level: 1, contraindications: [], startRatio: { male: 0, female: 0 } };

describe('training form', () => {
  it('goes to the boxes and back unchanged', () => {
    const form = trainingToForm(BASE);
    expect(form).toEqual({ level: '2', 'unsafe.knee': 'on', 'ratio.male': '0.4', 'ratio.female': '0.24' });
    expect(trainingFromForm(form, BASE, false)).toEqual({ training: BASE, source: '', problems: [] });
  });

  it('reads a decimal comma, and refuses what breaks a rule', () => {
    const typed = { level: '3', 'unsafe.wrist': 'on', 'ratio.male': '0,5', 'ratio.female': ' 0.06 ' };
    expect(trainingFromForm(typed, BASE, false).training).toEqual({ level: 3, contraindications: ['wrist'], startRatio: { male: 0.5, female: 0.06 } });
    expect(trainingFromForm({ ...typed, 'ratio.male': '0.51' }, BASE, false).problems).toEqual(['ratio_range']);
    expect(trainingFromForm({ ...typed, 'ratio.male': '' }, BASE, false).problems).toEqual(['ratio_range']);
    expect(trainingFromForm({ ...typed, 'ratio.male': 'much' }, BASE, false).problems).toEqual(['ratio_range']);
    expect(trainingFromForm({ ...typed, level: '7' }, BASE, false).problems).toEqual(['level']);
    // An exercise with no first weight has no ratio boxes, and keeps none.
    expect(trainingFromForm({ level: '1' }, BODY, false)).toEqual({ training: BODY, source: '', problems: [] });
  });

  it('needs a written source only to publish', () => {
    const form = trainingToForm(BASE);
    expect(trainingFromForm({ ...form, source: 'too short' }, BASE, false).problems).toEqual([]);
    expect(trainingFromForm({ ...form, source: 'too short' }, BASE, true).problems).toEqual(['source']);
    expect(trainingFromForm({ ...form, source: '  NSCA Essentials 4e, ch. 15  ' }, BASE, true)).toMatchObject({ source: 'NSCA Essentials 4e, ch. 15', problems: [] });
  });

  it('shows a range whose two ends both pass', () => {
    for (const base of [0.4, 0.24, 0.07, 0.333, 1]) {
      const { min, max } = ratioRange(base);
      const at = (male: number) => trainingFromForm({ level: '2', 'ratio.male': String(male), 'ratio.female': '0.24' }, { ...BASE, startRatio: { male: base, female: 0.24 } }, false).problems;
      expect([at(min), at(max)], String(base)).toEqual([[], []]);
      expect(at(Math.round((max + 0.001) * 1000) / 1000), String(base)).toEqual(['ratio_range']);
    }
    expect(ratioRange(0.4)).toEqual({ min: 0.1, max: 0.5 });
  });

  it('words a plan problem and a history line in the panel\'s language', () => {
    const lost = { kind: 'muscle_lost' as const, group: 'quads', preset: 'home_gym', level: 1, days: 3, minutes: '45-60', limitations: ['knee' as const] };
    expect(planProblemText(dict('en').training, lost)).toBe('Nothing left in the week for quads (At home, level 1, 3 days a week, 45–60 min, injury: Knee)');
    expect(planProblemText(dict('ka').training, lost)).toBe('კვირაში ამ კუნთისთვის არცერთი სავარჯიშო აღარ რჩება: კვადრიცეფსი (სახლში, დონე 1, კვირაში 3 დღე, 45–60 წთ, ტრავმა: მუხლი)');
    expect(planProblemText(dict('en').training, { ...lost, kind: 'unsafe', exerciseId: 'goblet_squat', limitations: [] }, 'Goblet Squat')).toBe('Goblet Squat is given despite an injury it is unsafe for (At home, level 1, 3 days a week, 45–60 min)');
    expect(trainingLine(dict('en').training, BASE)).toBe('Level 2 · never with: Knee · first weight 0.4 / 0.24');
    expect(trainingLine(dict('en').training, { ...BASE, contraindications: ['knee', 'lower_back'] })).toContain('never with: Lower back, Knee ·');
    expect(trainingLine(dict('en').training, BODY)).toBe('Level 1 · never with: none · first weight 0 / 0');
  });
});

describe('other text form', () => {
  const MARCH = { name: { ka: 'სიარული', en: 'March' }, cues: { ka: ['ერთი', 'ორი'], en: ['One'] } };

  it('goes to the boxes and back, with steps only where the kind has them', () => {
    const form = contentToForm(MARCH);
    expect(form['cues.ka']).toBe('ერთი\nორი');
    expect(contentFromForm('mobility', form)).toEqual({ text: MARCH, problems: [] });
    expect(contentFromForm('equipment', form)).toEqual({ text: { name: MARCH.name }, problems: [] });
    expect(contentToForm({ name: MARCH.name })).toEqual({ 'name.ka': 'სიარული', 'name.en': 'March', 'name.ru': '' });
    expect(contentFromForm('muscle', { 'name.ka': '', 'name.en': 'Chest' }).problems).toEqual([{ field: 'name', locale: 'ka', rule: 'required' }]);
  });

  it('knows when Russian is missing', () => {
    expect(contentRussianComplete(MARCH)).toBe(false);
    expect(contentRussianComplete({ name: { ...MARCH.name, ru: 'Ходьба' }, cues: { ...MARCH.cues, ru: ['Раз'] } })).toBe(true);
    expect(contentRussianComplete({ name: { ...MARCH.name, ru: 'Ходьба' } })).toBe(true);
  });
});
