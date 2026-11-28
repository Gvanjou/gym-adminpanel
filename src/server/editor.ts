'use server';

import { redirect } from 'next/navigation';
import { refresh } from 'next/cache';

import {
  type AdminContentItem,
  type AdminExercise,
  type AdminExerciseTraining,
  type AdminGallery,
  CONTENT_KINDS,
  type ContentKind,
  type GalleryUploadResponse,
  MEDIA_TYPES,
  type MediaProblem,
  type PlanCheck,
  type TextProblem,
  type TrainingProblem,
} from '@/lib/api/types';
import { contentFromForm, contentToForm } from '@/lib/contentForm';
import { galleryKindOf, type EditKind, type EditorData, type EditorResult, type EditorSave, type EditTab } from '@/lib/editor';
import { textFromForm, textToForm } from '@/lib/exerciseForm';
import { failureText } from '@/lib/form';
import { trainingFromForm } from '@/lib/trainingForm';

import { callApi, type ApiFailure } from './api';
import { requireMe } from './data';
import { getI18n } from './lang';
import { dropSession } from './session';

/*
 * The Edit window's Server Actions: open an item (its text, gallery and, for the owner, its training
 * data in one go), hand out upload links, and Save. Save checks before it stores: the training data's
 * plan check runs first, so a refused change stores nothing; then the text, the gallery and the
 * training data are published in that order.
 */

const ID = /^[a-z][a-z0-9_]{0,63}$/;
const isKind = (v: unknown): v is EditKind => v === 'exercise' || (CONTENT_KINDS as readonly unknown[]).includes(v);

async function ended(f: ApiFailure): Promise<never | void> {
  if (f.status === 401) {
    await dropSession();
    redirect('/sign-in?ended=1');
  }
}

export async function openEditor(kind: EditKind, id: string): Promise<EditorData | null> {
  if (!isKind(kind) || !ID.test(id)) return null;
  const [{ token, me }, { lang }] = await Promise.all([requireMe(), getI18n()]);
  if (!me.permissions.includes('content.view')) return null;
  const gallery = galleryKindOf(kind);
  const owner = kind === 'exercise' && me.permissions.includes('training.edit');
  const [text, media, training] = await Promise.all([
    kind === 'exercise' ? callApi<AdminExercise>(`/v1/admin/exercise?id=${id}`, { token }) : callApi<AdminContentItem>(`/v1/admin/content/item?kind=${kind}&id=${id}`, { token }),
    gallery ? callApi<AdminGallery>(`/v1/admin/gallery?kind=${gallery}&id=${id}`, { token }) : null,
    owner ? callApi<AdminExerciseTraining>(`/v1/admin/exercise/training?id=${id}`, { token }) : null,
  ]);
  for (const r of [text, media, training]) if (r && !r.ok) await ended(r);
  if (!text.ok || (media && !media.ok)) return null;

  const current = text.data.published?.text ?? text.data.base;
  return {
    kind,
    id,
    title: current.name[lang] || current.name.en,
    text: 'pattern' in text.data ? textToForm(text.data.published?.text ?? text.data.base) : contentToForm(text.data.published?.text ?? text.data.base),
    fields: { cues: kind === 'exercise' || kind === 'mobility', mistakes: kind === 'exercise' },
    gallery: media && media.ok ? { files: media.data.files, mediaBaseUrl: media.data.mediaBaseUrl, videos: gallery !== 'equipment' } : null,
    training: training && training.ok ? { base: training.data.base, current: training.data.current } : null,
    canEdit: me.permissions.includes('content.edit'),
  };
}

/** Links for one new gallery file (and a video's poster frame). Called by the window, not a form. */
export async function galleryUploadLink(
  kind: EditKind,
  id: string,
  contentType: string,
  sizeBytes: number,
  posterBytes?: number,
): Promise<{ ok: true; data: GalleryUploadResponse } | { ok: false; problem: MediaProblem | 'failed' }> {
  const gallery = galleryKindOf(kind);
  if (!gallery || !ID.test(id) || !(contentType in MEDIA_TYPES)) return { ok: false, problem: 'wrong_type' };
  const { token } = await requireMe();
  const r = await callApi<GalleryUploadResponse>('/v1/admin/gallery/upload', { body: { kind: gallery, id, contentType, sizeBytes, posterBytes }, token });
  if (r.ok) return { ok: true, data: r.data };
  await ended(r);
  return { ok: false, problem: r.code === 'invalid_media' && typeof r.details?.problem === 'string' ? (r.details.problem as MediaProblem) : 'failed' };
}

export async function saveEditor(input: EditorSave): Promise<EditorResult> {
  const { d } = await getI18n();
  const { kind, id } = input;
  if (!isKind(kind) || !ID.test(id)) return { ok: false, tab: null, message: d.error.server };
  if (!input.text && !input.items && !input.training) return { ok: false, tab: null, message: d.edit.nothingChanged };
  const { token } = await requireMe();
  const failed = async (f: ApiFailure, tab: EditTab): Promise<EditorResult> => {
    await ended(f);
    return { ok: false, tab, message: failureText(d, f) };
  };

  // The text and the training data are checked before anything is stored.
  let text: unknown = null;
  if (input.text) {
    const parsed = kind === 'exercise' ? textFromForm(input.text) : contentFromForm(kind as ContentKind, input.text);
    if (!parsed.text) return { ok: false, tab: 'text', message: d.error.server };
    if (parsed.problems.length) return { ok: false, tab: 'text', textProblems: parsed.problems };
    text = parsed.text;
  }
  let training: { values: unknown; source: string } | null = null;
  if (input.training) {
    if (kind !== 'exercise') return { ok: false, tab: null, message: d.error.server };
    const now = await callApi<AdminExerciseTraining>(`/v1/admin/exercise/training?id=${id}`, { token });
    if (!now.ok) return failed(now, 'training');
    const parsed = trainingFromForm(input.training, now.data.base, true);
    if (!parsed.training) return { ok: false, tab: 'training', message: d.error.server };
    if (parsed.problems.length) return { ok: false, tab: 'training', trainingProblems: parsed.problems };
    const check = await callApi<{ check: PlanCheck }>('/v1/admin/exercise/training/check', { body: { id, training: parsed.training }, token });
    if (!check.ok) {
      if (check.code === 'invalid_training' && Array.isArray(check.details?.problems)) return { ok: false, tab: 'training', trainingProblems: check.details.problems as TrainingProblem[] };
      return failed(check, 'training');
    }
    if (check.data.check.problems.length) return { ok: false, tab: 'training', check: check.data.check };
    training = { values: parsed.training, source: parsed.source };
  }

  if (text) {
    const r =
      kind === 'exercise'
        ? await callApi('/v1/admin/exercise/publish', { body: { id, text }, token })
        : await callApi('/v1/admin/content/publish', { body: { kind, id, text }, token });
    if (!r.ok) {
      if (r.code === 'invalid_text' && Array.isArray(r.details?.problems)) return { ok: false, tab: 'text', textProblems: r.details.problems as TextProblem[] };
      return failed(r, 'text');
    }
  }
  if (input.items) {
    const gallery = galleryKindOf(kind);
    if (!gallery) return { ok: false, tab: null, message: d.error.server };
    const r = await callApi<AdminGallery>('/v1/admin/gallery/save', { body: { kind: gallery, id, items: input.items }, token });
    if (!r.ok) {
      if (r.code === 'invalid_media') {
        await ended(r);
        return { ok: false, tab: 'media', media: { problem: (r.details?.problem as MediaProblem) ?? 'failed', index: typeof r.details?.index === 'number' ? r.details.index : undefined } };
      }
      return failed(r, 'media');
    }
  }
  if (training) {
    const r = await callApi('/v1/admin/exercise/training/publish', { body: { id, training: training.values, source: training.source }, token });
    if (!r.ok) {
      if (r.code === 'conflict' && r.details?.reason === 'unsafe' && r.details.check) return { ok: false, tab: 'training', check: r.details.check as PlanCheck };
      return failed(r, 'training');
    }
  }
  refresh();
  return { ok: true, message: d.edit.saved };
}
