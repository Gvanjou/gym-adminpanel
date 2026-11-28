import { fill, type Dict } from '@/i18n';

import { LIMITATIONS, parseTraining, RATIO_RANGE, type ExerciseTraining, type PlanProblem, type TrainingProblem } from './api/types';

/*
 * The training-data form of an exercise (its level, the injuries it is unsafe for, its two start
 * ratios) and a training object, both ways. Inputs: `level`, a checkbox `unsafe.<injury>` per injury,
 * `ratio.male`, `ratio.female`, and `source`.
 */

export type TrainingFormProblem = TrainingProblem | 'source';
export const SOURCE_LENGTH = { min: 10, max: 500 } as const;

const round = (n: number) => Math.round(n * 1000) / 1000;

export function trainingToForm(t: ExerciseTraining): Record<string, string> {
  const out: Record<string, string> = { level: String(t.level), 'ratio.male': String(t.startRatio.male), 'ratio.female': String(t.startRatio.female) };
  for (const l of t.contraindications) out[`unsafe.${l}`] = 'on';
  return out;
}

/** The allowed start ratios around a built-in one, rounded inwards so both ends pass the check. */
export function ratioRange(base: number): { min: number; max: number } {
  return { min: Math.ceil(base * RATIO_RANGE.min * 1000 - 1e-6) / 1000, max: Math.floor(base * RATIO_RANGE.max * 1000 + 1e-6) / 1000 };
}

/** A typed ratio as a number; a decimal comma is a decimal point. Not a number: NaN, which the check refuses. */
const ratio = (v: string | undefined, base: number) => (base === 0 ? 0 : v?.trim() ? round(Number(v.trim().replace(',', '.'))) : Number.NaN);

/**
 * The form as a checked training object. With `needSource` (publishing) the source must be written.
 * The browser runs this before sending, the Server Action again, and the api a third time.
 */
export function trainingFromForm(values: Record<string, string>, base: ExerciseTraining, needSource: boolean): { training: ExerciseTraining | null; source: string; problems: TrainingFormProblem[] } {
  const raw = {
    level: Number(values.level),
    contraindications: LIMITATIONS.filter((l) => values[`unsafe.${l}`] === 'on'),
    startRatio: { male: ratio(values['ratio.male'], base.startRatio.male), female: ratio(values['ratio.female'], base.startRatio.female) },
  };
  const { training, problems } = parseTraining(raw, base);
  const source = (values.source ?? '').trim();
  const all: TrainingFormProblem[] = [...problems];
  if (needSource && (source.length < SOURCE_LENGTH.min || source.length > SOURCE_LENGTH.max)) all.push('source');
  return { training, source, problems: all };
}

/** One training object in a line, for the history: "Level 2 · never with: Knee · first weight 0.4 / 0.24". */
export function trainingLine(d: Dict['training'], t: ExerciseTraining): string {
  return fill(d.value, { level: t.level, tags: LIMITATIONS.filter((l) => t.contraindications.includes(l)).map((l) => d.limitation[l]).join(', ') || d.noInjury, male: t.startRatio.male, female: t.startRatio.female });
}

/** What the plan check found, in the panel's language: the problem, then the sample person it is a problem for. */
export function planProblemText(d: Dict['training'], p: PlanProblem, exerciseName?: string): string {
  const word = <K extends string>(map: Record<K, string>, key: string) => (map as Record<string, string>)[key] ?? key.replaceAll('_', ' ');
  const what = fill(d.plan[p.kind] ?? p.kind, { group: word(d.group, p.group ?? ''), exercise: exerciseName ?? (p.exerciseId ?? '').replaceAll('_', ' ') });
  const who = fill(d.who, { preset: word(d.preset, p.preset), level: p.level, days: p.days, minutes: p.minutes.replace('-', '–') });
  const injury = p.limitations.length ? `, ${fill(d.whoInjury, { list: p.limitations.map((l) => word(d.limitation, l)).join(', ') })}` : '';
  return `${what} (${who}${injury})`;
}
