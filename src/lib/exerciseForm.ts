import { parseExerciseText, TEXT_LOCALES, type ExerciseText, type TextProblem } from './api/types';

/*
 * The exercise editor's boxes and a text object, both ways. A box is named `<field>.<language>`:
 * `name.ka` is one line; `cues.ka` and `mistakes.ka` hold one item per line.
 */

export function textToForm(text: ExerciseText): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of TEXT_LOCALES) {
    out[`name.${l}`] = text.name[l] ?? '';
    out[`cues.${l}`] = (text.cues[l] ?? []).join('\n');
    out[`mistakes.${l}`] = (text.mistakes[l] ?? []).join('\n');
  }
  return out;
}

/** The boxes as a checked text: the browser runs this before sending, the Server Action again. */
export function textFromForm(values: Record<string, string>): { text: ExerciseText | null; problems: TextProblem[] } {
  const lines = (v: string | undefined) => (v ?? '').split('\n');
  const raw = { name: {} as Record<string, string>, cues: {} as Record<string, string[]>, mistakes: {} as Record<string, string[]> };
  for (const l of TEXT_LOCALES) {
    raw.name[l] = values[`name.${l}`] ?? '';
    raw.cues[l] = lines(values[`cues.${l}`]);
    raw.mistakes[l] = lines(values[`mistakes.${l}`]);
  }
  return parseExerciseText(raw);
}

/** How many items a list box holds: its non-empty lines. */
export const countLines = (value: string) => value.split('\n').filter((l) => l.trim() !== '').length;

/** Kept here for the editor's imports; the rule itself lives in the contract, which the server uses too. */
export { russianComplete } from './api/types';
