import { GALLERY_LIMITS, MEDIA_TYPES, type MediaContentType, type MediaType } from './api/types';

/*
 * What the panel works out about a gallery file in the browser before it uploads it: whether it is a
 * video or a photo it may take, its frame size, a video's length and a poster frame. The api checks the
 * file again in storage when the gallery is saved.
 */

export type LocalProblem = 'wrong_type' | 'too_big' | 'unreadable' | 'bad_size' | 'bad_length' | 'no_videos';

export interface ProbedFile {
  type: MediaType;
  contentType: MediaContentType;
  width: number;
  height: number;
  durationMs?: number;
  /** A video's poster frame (JPEG, at most 1280 on the long side). */
  poster?: Blob;
}

const side = (n: number) => n >= GALLERY_LIMITS.minSide && n <= GALLERY_LIMITS.maxSide;

/** What is wrong with a file before reading it, or null: its type, whether this item takes videos, its size. */
export function earlyProblem(file: { type: string; size: number }, videos: boolean): LocalProblem | null {
  if (!(file.type in MEDIA_TYPES)) return 'wrong_type';
  const video = file.type === 'video/mp4';
  if (video && !videos) return 'no_videos';
  if (file.size > (video ? GALLERY_LIMITS.videoBytes : GALLERY_LIMITS.imageBytes)) return 'too_big';
  return null;
}

/** What is wrong with what was read from a file, or null. */
export function factsProblem(facts: { width: number; height: number; durationMs?: number }): LocalProblem | null {
  if (!side(facts.width) || !side(facts.height)) return 'bad_size';
  if (facts.durationMs !== undefined && (facts.durationMs < GALLERY_LIMITS.minMs || facts.durationMs > GALLERY_LIMITS.maxMs)) return 'bad_length';
  return null;
}

function probeImage(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject('unreadable');
    };
    img.src = url;
  });
}

function probeVideo(file: File): Promise<{ width: number; height: number; durationMs: number; poster: Blob }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    const done = (run: () => void) => {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      run();
    };
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    video.onerror = () => done(() => reject('unreadable'));
    // A little way in: the very first frame of a clip is often black or mid-fade.
    video.onloadedmetadata = () => (video.currentTime = Math.min(0.1, video.duration / 2));
    video.onseeked = () => {
      const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return done(() => reject('unreadable'));
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const facts = { width: video.videoWidth, height: video.videoHeight, durationMs: Math.round(video.duration * 1000) };
      canvas.toBlob((poster) => done(() => (poster ? resolve({ ...facts, poster }) : reject('unreadable'))), 'image/jpeg', 0.85);
    };
    video.src = url;
  });
}

/** Reads a file: rejects with a LocalProblem when it can't go in this gallery. */
export async function probeFile(file: File, videos: boolean): Promise<ProbedFile> {
  const early = earlyProblem(file, videos);
  if (early) throw early;
  const contentType = file.type as MediaContentType;
  const facts = contentType === 'video/mp4' ? await probeVideo(file) : await probeImage(file);
  const problem = factsProblem(facts);
  if (problem) throw problem;
  return { type: contentType === 'video/mp4' ? 'video' : 'image', contentType, ...facts };
}

/** PUTs a file to a one-time upload link, reporting progress from 0 to 1. */
export function putFile(url: string, body: Blob, contentType: string, onProgress?: (done: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => (e.lengthComputable ? onProgress?.(e.loaded / e.total) : undefined);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload ${xhr.status}`)));
    xhr.onerror = () => reject(new Error('upload failed'));
    xhr.send(body);
  });
}

/** Moves an element of a list one place earlier (-1) or later (+1); the list is unchanged at its ends. */
export function move<T>(list: readonly T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (to < 0 || to >= list.length) return [...list];
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}
