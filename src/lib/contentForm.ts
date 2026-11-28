import { CONTENT_HAS_CUES, parseContentText, TEXT_LOCALES, type ContentKind, type ContentText, type TextProblem } from './api/types';

/*
 * The boxes of the "other text" editor and a text object, both ways. As in the exercise editor a box
 * is named `<field>.<language>`; only warm-ups and stretches have the `cues` boxes (one step per line).
 */

export function contentToForm(text: ContentText): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of TEXT_LOCALES) {
    out[`name.${l}`] = text.name[l] ?? '';
    if (text.cues) out[`cues.${l}`] = (text.cues[l] ?? []).join('\n');
  }
  return out;
}

/** The boxes as a checked text: the browser runs this before sending, the Server Action again. */
export function contentFromForm(kind: ContentKind, values: Record<string, string>): { text: ContentText | null; problems: TextProblem[] } {
  const raw = { name: {} as Record<string, string>, cues: {} as Record<string, string[]> };
  for (const l of TEXT_LOCALES) {
    raw.name[l] = values[`name.${l}`] ?? '';
    raw.cues[l] = (values[`cues.${l}`] ?? '').split('\n');
  }
  return parseContentText(kind, CONTENT_HAS_CUES[kind] ? raw : { name: raw.name });
}

/** Whether a text has every Russian part its English has. */
export const contentRussianComplete = (text: ContentText) => Boolean(text.name.ru) && (!text.cues?.en.length || Boolean(text.cues.ru?.length));
