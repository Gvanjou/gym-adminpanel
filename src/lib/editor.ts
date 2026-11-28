import type { ContentKind, ExerciseTraining, GalleryFile, GalleryKind, GallerySaveItem, MediaProblem, PlanCheck, TextProblem } from './api/types';
import type { LocalProblem } from './media';
import type { TrainingFormProblem } from './trainingForm';

/*
 * The Edit window's contract between the browser and the panel's server: what opening an item sends,
 * what Save sends back, and what Save answers. One window edits an exercise, a warm-up or stretch, a
 * piece of equipment, a muscle or a muscle group.
 */

export type EditKind = 'exercise' | ContentKind;
export type EditTab = 'text' | 'media' | 'training';

/** The gallery an item kind has, or null (muscles and muscle groups have none). */
export const galleryKindOf = (kind: EditKind): GalleryKind | null => (kind === 'exercise' || kind === 'mobility' || kind === 'equipment' ? kind : null);

export interface EditorData {
  kind: EditKind;
  id: string;
  /** The item's name in the panel's language, for the window's title. */
  title: string;
  /** The text as form values (`name.ka`, `cues.en`, …), as the app shows it now. */
  text: Record<string, string>;
  /** Which lists the text has besides the name: steps for exercises and warm-ups, mistakes for exercises. */
  fields: { cues: boolean; mistakes: boolean };
  gallery: { files: GalleryFile[]; mediaBaseUrl: string; videos: boolean } | null;
  /** Only for a member who may change it (the owner), and only for exercises. */
  training: { base: ExerciseTraining; current: ExerciseTraining } | null;
  canEdit: boolean;
}

export interface EditorSave {
  kind: EditKind;
  id: string;
  /** Present when the text changed: the form values. */
  text?: Record<string, string>;
  /** Present when the gallery changed: the whole list in order. */
  items?: GallerySaveItem[];
  /** Present when the training data changed: the form values with the source. */
  training?: Record<string, string>;
}

export type EditorResult =
  | { ok: true; message: string }
  | {
      ok: false;
      /** The tab that holds the problem, opened for the member. */
      tab: EditTab | null;
      message?: string;
      textProblems?: TextProblem[];
      media?: { problem: MediaProblem | LocalProblem | 'failed'; index?: number };
      trainingProblems?: TrainingFormProblem[];
      check?: PlanCheck;
    };
