'use client';

import { ArrowLeft, ArrowRight, ImageIcon, Plus, RotateCcw, Trash2, Video, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { createContext, use, useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import { toast } from 'sonner';

import { Button, Notice, SelectField, TextAreaField, TextField } from '@/components/ui';
import { fill, type Dict } from '@/i18n';
import { LICENSE_STATUSES, LIMITATIONS, MEDIA_PERSONS, TEXT_LIMITS, TEXT_LOCALES, type GalleryFile, type GallerySaveItem, type LicenseStatus, type MediaContentType, type MediaPerson, type MediaType, type TextProblem } from '@/lib/api/types';
import { type EditKind, type EditorData, type EditorResult, type EditTab } from '@/lib/editor';
import { countLines } from '@/lib/exerciseForm';
import { problemText } from '@/lib/form';
import { fitChanges } from '@/lib/cardFit';
import { move, probeFile, putFile, type LocalProblem } from '@/lib/media';
import { planProblemText, ratioRange, SOURCE_LENGTH, trainingToForm } from '@/lib/trainingForm';
import { galleryUploadLink, openEditor, saveEditor } from '@/server/editor';

import { CardFitBlock, type FitValue } from './CardFit';

/*
 * One window to edit an item: its name and description in three languages, its videos and photos in
 * order, and (owner, exercises) who gets it. Nothing is stored until Save, which sends only what
 * changed. New files upload as soon as they are chosen, so Save itself is quick; a file left out of the
 * gallery at Save is deleted by the api.
 */

type Target = { kind: EditKind; id: string };
const OpenContext = createContext<(t: Target) => void>(() => undefined);

/** Gives the page's Edit buttons one shared window; `?edit=<kind>:<id>` in the address opens it at load. */
export function EditorProvider({ children, d }: { children: ReactNode; d: Dict }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const fromAddress = (() => {
    const [kind, id] = (params.get('edit') ?? '').split(':');
    return kind && id ? ({ kind, id } as Target) : null;
  })();
  const [target, setTarget] = useState<Target | null>(fromAddress);
  const close = () => {
    setTarget(null);
    if (params.has('edit')) {
      const next = new URLSearchParams(params);
      next.delete('edit');
      router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    }
  };
  return (
    <OpenContext value={setTarget}>
      {children}
      {target ? <EditDialog key={`${target.kind}:${target.id}`} target={target} onClose={close} d={d} /> : null}
    </OpenContext>
  );
}

/** The row's Edit button. */
export function EditButton({ kind, id, label }: Target & { label: string }) {
  const open = use(OpenContext);
  return (
    <Button kind="secondary" small onClick={() => open({ kind, id })}>
      {label}
    </Button>
  );
}

/** A row's name as a button that opens the same window. */
export function EditName({ kind, id, children }: Target & { children: ReactNode }) {
  const open = use(OpenContext);
  return (
    <button type="button" onClick={() => open({ kind, id })} className="flex w-full min-w-0 items-center gap-3 rounded-lg text-left">
      {children}
    </button>
  );
}

// ───────────────────────────── the window ─────────────────────────────

type Tile =
  // `fit` and `person`: the Today card fit and the video's man or woman as edited here; the stored ones are on `file`.
  | { key: string; old: true; file: GalleryFile; removed?: boolean; fit?: FitValue; person?: MediaPerson }
  | {
      key: string;
      old: false;
      name: string;
      type?: MediaType;
      preview?: string;
      state: 'reading' | 'uploading' | 'ready' | 'failed';
      percent: number;
      problem?: LocalProblem | keyof Dict['edit']['media']['problem'];
      facts?: { width: number; height: number; durationMs?: number };
      path?: string;
      poster?: string;
      fit?: FitValue;
      person?: MediaPerson;
    };

const tileKey = () => crypto.randomUUID();

function EditDialog({ target, onClose, d }: { target: Target; onClose: () => void; d: Dict }) {
  const t = d.edit;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [data, setData] = useState<EditorData | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<EditTab>('text');
  const [text, setText] = useState<Record<string, string>>({});
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [license, setLicense] = useState<LicenseStatus>('licensed');
  const [note, setNote] = useState('');
  const [training, setTraining] = useState<Record<string, string>>({});
  const [result, setResult] = useState<EditorResult | null>(null);
  const [asking, setAsking] = useState(false);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    ref.current?.showModal();
    let live = true;
    openEditor(target.kind, target.id)
      .then((r) => {
        if (!live) return;
        if (!r) return setFailed(true);
        setData(r);
        setText(r.text);
        setTiles((r.gallery?.files ?? []).map((file) => ({ key: file.id, old: true, file })));
        setTraining(r.training ? trainingToForm(r.training.current) : {});
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [target]);

  const patch = (key: string, change: Partial<Extract<Tile, { old: false }>>) => setTiles((list) => list.map((x) => (x.key === key && !x.old ? { ...x, ...change } : x)));
  const shown = tiles.filter((x) => !(x.old && x.removed));
  const fresh = shown.filter((x): x is Extract<Tile, { old: false }> => !x.old);
  const busy = fresh.some((x) => x.state === 'reading' || x.state === 'uploading');

  const textChanged = data !== null && Object.keys({ ...data.text, ...text }).some((k) => (data.text[k] ?? '') !== (text[k] ?? ''));
  const initialIds = (data?.gallery?.files ?? []).map((f) => f.id).join();
  const keptIds = shown.filter((x) => x.old).map((x) => (x as { file: GalleryFile }).file.id).join();
  const storedFit = (f: GalleryFile): FitValue => ({ focusX: f.focusX, cardFit: f.cardFit });
  const fitEdits = (x: Extract<Tile, { old: true }>) => (x.fit ? fitChanges(storedFit(x.file), x.fit) : {});
  const personEdit = (x: Extract<Tile, { old: true }>) => (x.person && x.person !== x.file.person ? { person: x.person } : {});
  const fitChanged = shown.some((x) => x.old && (Object.keys(fitEdits(x)).length > 0 || 'person' in personEdit(x)));
  const mediaChanged = data?.gallery != null && (keptIds !== initialIds || fitChanged || fresh.some((x) => x.state === 'ready'));
  const trainingStart = data?.training ? trainingToForm(data.training.current) : {};
  const trainingChanged = data?.training != null && Object.keys({ ...trainingStart, ...training }).some((k) => k !== 'source' && (trainingStart[k] ?? '') !== (training[k] ?? ''));
  const dirty = textChanged || mediaChanged || trainingChanged;

  function tryClose() {
    if (dirty && !saving) return setAsking(true);
    ref.current?.close();
    onClose();
  }

  async function add(files: FileList | null) {
    if (!data?.gallery) return;
    const videos = data.gallery.videos;
    const added = [...(files ?? [])].map((file) => ({ key: tileKey(), file }));
    setTiles((list) => [...list, ...added.map(({ key, file }): Tile => ({ key, old: false, name: file.name, state: 'reading', percent: 0 }))]);
    for (const { key, file } of added) {
      try {
        const probed = await probeFile(file, videos);
        const preview = URL.createObjectURL(probed.poster ?? file);
        patch(key, { type: probed.type, preview, facts: { width: probed.width, height: probed.height, durationMs: probed.durationMs }, state: 'uploading' });
        const link = await galleryUploadLink(target.kind, target.id, probed.contentType, file.size, probed.poster?.size);
        if (!link.ok) {
          patch(key, { state: 'failed', problem: link.problem in t.media.problem ? (link.problem as keyof Dict['edit']['media']['problem']) : 'failed' });
          continue;
        }
        await putFile(link.data.file.url, file, probed.contentType as MediaContentType, (done) => patch(key, { percent: Math.round(done * 100) }));
        if (link.data.poster && probed.poster) await putFile(link.data.poster.url, probed.poster, 'image/jpeg');
        patch(key, { state: 'ready', path: link.data.file.path, poster: link.data.poster?.path });
      } catch (e) {
        patch(key, { state: 'failed', problem: typeof e === 'string' && e in t.media.problem ? (e as LocalProblem) : 'failed' });
      }
    }
  }

  function save() {
    if (!data) return;
    if (busy) return setResult({ ok: false, tab: 'media', message: t.waitUploads });
    if (fresh.some((x) => x.state === 'ready') && note.trim().length < 3) return setResult({ ok: false, tab: 'media', message: t.media.needNote });
    // The app plays the member's own version by it, so every new video says who is in it.
    if (fresh.some((x) => x.state === 'ready' && x.type === 'video' && !x.person)) return setResult({ ok: false, tab: 'media', message: t.media.needPerson });
    const items: GallerySaveItem[] = shown.flatMap((x): GallerySaveItem[] => {
      if (x.old) return [{ id: x.file.id, ...fitEdits(x), ...personEdit(x) }];
      if (x.state !== 'ready' || !x.path || !x.facts || !x.type) return [];
      const fit = x.type === 'video' && x.fit ? { ...(x.fit.focusX !== null ? { focusX: x.fit.focusX } : null), ...(x.fit.cardFit !== null ? { cardFit: x.fit.cardFit } : null) } : null;
      return [{ type: x.type, path: x.path, poster: x.poster, width: x.facts.width, height: x.facts.height, durationMs: x.facts.durationMs, licenseStatus: license, licenseNote: note.trim(), ...fit, ...(x.type === 'video' && x.person ? { person: x.person } : null) }];
    });
    startSaving(async () => {
      const r = await saveEditor({
        kind: target.kind,
        id: target.id,
        text: textChanged ? text : undefined,
        items: mediaChanged ? items : undefined,
        training: trainingChanged ? training : undefined,
      });
      setResult(r);
      if (r.ok) {
        toast.success(r.message);
        ref.current?.close();
        onClose();
        return;
      }
      if (r.tab) setTab(r.tab);
      // The api names a refused new file by its place in the list it was sent.
      if (r.media?.index !== undefined) {
        const sent = shown.filter((x) => x.old || x.state === 'ready');
        const bad = sent[r.media.index];
        if (bad && !bad.old) patch(bad.key, { state: 'failed', problem: r.media.problem in t.media.problem ? (r.media.problem as keyof Dict['edit']['media']['problem']) : 'failed' });
      }
    });
  }

  const tabs: { id: EditTab; label: string }[] = [
    { id: 'text', label: t.tabText },
    ...(data?.gallery ? [{ id: 'media' as const, label: `${t.tabMedia} · ${shown.filter((x) => x.old || x.state !== 'failed').length}` }] : []),
    ...(data?.training ? [{ id: 'training' as const, label: t.tabTraining }] : []),
  ];
  const error = result && !result.ok ? result : null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        tryClose();
      }}
      className="m-auto flex h-[min(100dvh-2rem,52rem)] w-[min(100vw-2rem,68rem)] max-w-none flex-col overflow-hidden rounded-2xl bg-surface p-0 text-text shadow-[inset_0_0_0_1px_var(--color-hairline),0_24px_80px_var(--color-shadow)] backdrop:bg-overlay backdrop:backdrop-blur-sm max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:rounded-none open:animate-[rise_260ms_cubic-bezier(0.22,1,0.36,1)]">
      <header className="grid gap-3 border-b border-hairline px-5 pt-4 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <div className="grid min-w-0 gap-0.5">
            <p className="text-sm text-faint">{t.title}</p>
            <h2 id={titleId} className="truncate text-xl font-semibold tracking-tight">
              {data?.title ?? '…'}
            </h2>
          </div>
          <button type="button" onClick={tryClose} className="-mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-elevated hover:text-text">
            <X aria-hidden="true" size={20} />
            <span className="sr-only">{t.close}</span>
          </button>
        </div>
        <div role="tablist" className="-mb-px flex gap-1 overflow-x-auto">
          {tabs.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={tab === x.id}
              onClick={() => setTab(x.id)}
              className="min-h-11 shrink-0 border-b-2 border-transparent px-3 text-muted transition-colors hover:text-text aria-selected:border-iris aria-selected:text-text">
              {x.label}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        {failed ? <Notice tone="error">{t.loadFailed}</Notice> : null}
        {!data && !failed ? (
          <div role="status" aria-busy="true" aria-label={d.common.loading} className="grid gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="shimmer h-72 rounded-2xl" />
            ))}
          </div>
        ) : null}
        {data ? (
          <>
            {data.canEdit ? null : (
              <div className="mb-4">
                <Notice>{t.readOnly}</Notice>
              </div>
            )}
            <div hidden={tab !== 'text'}>
              <TextTab data={data} values={text} onChange={setText} problems={error?.textProblems} d={d} />
            </div>
            {data.gallery ? (
              <div hidden={tab !== 'media'}>
                <MediaTab
                  tiles={tiles}
                  base={data.gallery.mediaBaseUrl}
                  videos={data.gallery.videos}
                  canEdit={data.canEdit}
                  onAdd={add}
                  onMove={(key, by) => setTiles((list) => move(list, list.findIndex((x) => x.key === key), by))}
                  onRemove={(key) => setTiles((list) => list.flatMap((x) => (x.key !== key ? [x] : x.old ? [{ ...x, removed: true }] : [])))}
                  onUndo={(key) => setTiles((list) => list.map((x) => (x.key === key && x.old ? { ...x, removed: false } : x)))}
                  onFit={(key, fit) => setTiles((list) => list.map((x) => (x.key === key ? { ...x, fit } : x)))}
                  onPerson={(key, person) => setTiles((list) => list.map((x) => (x.key === key ? { ...x, person } : x)))}
                  license={license}
                  onLicense={setLicense}
                  note={note}
                  onNote={setNote}
                  d={d}
                />
              </div>
            ) : null}
            {data.training ? (
              <div hidden={tab !== 'training'}>
                <TrainingTab base={data.training.base} values={training} onChange={setTraining} problems={error?.trainingProblems} check={error?.check} name={data.title} d={d} />
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline bg-ground/40 px-5 py-3 sm:px-6">
        {asking ? (
          <>
            <p className="mr-auto text-sm text-muted">{t.discardTitle}</p>
            <Button kind="quiet" onClick={() => setAsking(false)}>
              {t.keepEditing}
            </Button>
            <Button
              kind="secondary"
              onClick={() => {
                ref.current?.close();
                onClose();
              }}>
              {t.discardYes}
            </Button>
          </>
        ) : (
          <>
            {error?.message ? (
              <p role="alert" className="mr-auto text-sm text-danger">
                {error.message}
              </p>
            ) : null}
            <Button kind="quiet" onClick={tryClose}>
              {data?.canEdit ? t.cancel : t.close}
            </Button>
            {data?.canEdit ? (
              <Button onClick={save} busy={saving} disabled={!dirty}>
                {t.save}
              </Button>
            ) : null}
          </>
        )}
      </footer>
    </dialog>
  );
}

// ───────────────────────────── text ─────────────────────────────

function Lines({ name, label, value, onChange, error, lang, disabled, d }: { name: string; label: string; value: string; onChange: (v: string) => void; error: string | null; lang: string; disabled: boolean; d: Dict }) {
  return (
    <TextAreaField
      name={name}
      label={label}
      hint={d.editor.onePerLine}
      lang={lang}
      rows={5}
      value={value}
      readOnly={disabled}
      error={error}
      count={fill(d.editor.lines, { n: countLines(value), max: TEXT_LIMITS.lines })}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function TextTab({ data, values, onChange, problems, d }: { data: EditorData; values: Record<string, string>; onChange: (v: Record<string, string>) => void; problems?: TextProblem[]; d: Dict }) {
  const e = d.editor;
  const set = (k: string) => (v: string) => onChange({ ...values, [k]: v });
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {TEXT_LOCALES.map((l) => (
        <fieldset key={l} className="grid content-start gap-4 rounded-2xl bg-ground/50 p-4 shadow-[inset_0_0_0_1px_var(--color-hairline)]">
          <legend className="float-left mb-1 w-full font-medium">{e.lang[l]}</legend>
          <TextField
            name={`name.${l}`}
            label={e.name}
            lang={l}
            maxLength={TEXT_LIMITS.name + 20}
            value={values[`name.${l}`] ?? ''}
            onChange={(ev) => set(`name.${l}`)(ev.target.value)}
            readOnly={!data.canEdit}
            error={problemText(e, problems, 'name', l)}
            autoComplete="off"
          />
          {data.fields.cues ? (
            <Lines name={`cues.${l}`} label={data.kind === 'exercise' ? e.cues : d.content.steps} value={values[`cues.${l}`] ?? ''} onChange={set(`cues.${l}`)} error={problemText(e, problems, 'cues', l)} lang={l} disabled={!data.canEdit} d={d} />
          ) : null}
          {data.fields.mistakes ? (
            <Lines name={`mistakes.${l}`} label={e.mistakes} value={values[`mistakes.${l}`] ?? ''} onChange={set(`mistakes.${l}`)} error={problemText(e, problems, 'mistakes', l)} lang={l} disabled={!data.canEdit} d={d} />
          ) : null}
          {l === 'ru' ? <p className="text-sm text-faint">{e.ruNote}</p> : null}
        </fieldset>
      ))}
    </div>
  );
}

// ───────────────────────────── videos and photos ─────────────────────────────

function MediaTab(props: {
  tiles: Tile[];
  base: string;
  videos: boolean;
  canEdit: boolean;
  onAdd: (files: FileList | null) => void;
  onMove: (key: string, by: -1 | 1) => void;
  onRemove: (key: string) => void;
  onUndo: (key: string) => void;
  onFit: (key: string, fit: FitValue) => void;
  onPerson: (key: string, person: MediaPerson) => void;
  license: LicenseStatus;
  onLicense: (v: LicenseStatus) => void;
  note: string;
  onNote: (v: string) => void;
  d: Dict;
}) {
  const { tiles, base, videos, canEdit, d } = props;
  const t = d.edit.media;
  const input = useRef<HTMLInputElement>(null);
  const live = tiles.filter((x) => !(x.old && x.removed));
  const removed = tiles.filter((x) => x.old && x.removed);
  const hasNew = tiles.some((x) => !x.old && x.state !== 'failed');
  const control = 'inline-flex size-8 items-center justify-center rounded-lg bg-ground/80 text-text backdrop-blur-sm transition-colors hover:bg-elevated disabled:opacity-30';

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[70ch] text-sm text-muted">{videos ? t.lead : t.leadPhotos}</p>
        {canEdit ? (
          <>
            <input ref={input} type="file" multiple accept={videos ? 'video/mp4,image/jpeg,image/png,image/webp' : 'image/jpeg,image/png,image/webp'} className="sr-only" tabIndex={-1} onChange={(e) => {
              props.onAdd(e.target.files);
              e.target.value = '';
            }} />
            <Button onClick={() => input.current?.click()}>
              <Plus aria-hidden="true" size={18} />
              {videos ? t.add : t.addPhotos}
            </Button>
          </>
        ) : null}
      </div>

      {live.length ? (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {live.map((x, i) => {
            const type = x.old ? x.file.type : x.type;
            const src = x.old ? `${base}/${x.file.poster ?? x.file.path}` : x.preview;
            const failed = !x.old && x.state === 'failed';
            return (
              <li key={x.key} className={`relative grid content-start overflow-hidden rounded-xl bg-ground/60 shadow-[inset_0_0_0_1px_var(--color-hairline)] ${i === 0 ? 'ring-2 ring-iris/70' : ''}`}>
                <div className="relative flex aspect-square items-center justify-center bg-elevated">
                  {src ? (
                    // A plain img: the media bucket's address is a server setting; a new file is a local preview. Shown whole, never cropped.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="" className={`max-h-full max-w-full object-contain ${failed ? 'opacity-30' : ''}`} />
                  ) : (
                    <span className="shimmer absolute inset-0" />
                  )}
                  <span className="absolute top-2 left-2 flex gap-1">
                    {i === 0 ? <span className="rounded-md bg-iris-deep px-1.5 py-0.5 text-xs font-medium text-on-iris">{t.cover}</span> : null}
                    {!x.old ? <span className="rounded-md bg-ground/80 px-1.5 py-0.5 text-xs backdrop-blur-sm">{t.fresh}</span> : null}
                  </span>
                  {type ? (
                    <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-ground/80 px-1.5 py-0.5 text-xs backdrop-blur-sm">
                      {type === 'video' ? <Video aria-hidden="true" size={12} /> : <ImageIcon aria-hidden="true" size={12} />}
                      {type === 'video' ? t.video : t.photo}
                    </span>
                  ) : null}
                  {!x.old && (x.state === 'reading' || x.state === 'uploading') ? (
                    <span className="absolute inset-x-2 bottom-2 grid gap-1 rounded-md bg-ground/85 p-1.5 text-xs backdrop-blur-sm">
                      {x.state === 'reading' ? t.reading : fill(t.uploading, { percent: x.percent })}
                      <span className="h-1 overflow-hidden rounded-full bg-elevated">
                        <span className="block h-full rounded-full bg-iris transition-[width]" style={{ width: `${x.state === 'reading' ? 8 : x.percent}%` }} />
                      </span>
                    </span>
                  ) : null}
                </div>
                <div className="grid gap-1 p-2.5 text-sm">
                  <p className="truncate text-muted" title={x.old ? x.file.licenseNote : x.name}>
                    {x.old ? x.file.licenseNote : x.name}
                  </p>
                  {failed && x.problem ? <p className="text-danger">{t.problem[x.problem as keyof typeof t.problem] ?? t.problem.failed}</p> : null}
                  {type === 'video' && !failed ? <PersonChoice value={x.person ?? (x.old ? x.file.person : null)} canEdit={canEdit} onChange={(p) => props.onPerson(x.key, p)} d={t.person} /> : null}
                  {canEdit ? (
                    <div className="flex items-center gap-1 pt-1">
                      <button type="button" className={control} disabled={i === 0 || failed} onClick={() => props.onMove(x.key, -1)}>
                        <ArrowLeft aria-hidden="true" size={15} />
                        <span className="sr-only">{t.earlier}</span>
                      </button>
                      <button type="button" className={control} disabled={i === live.length - 1 || failed} onClick={() => props.onMove(x.key, 1)}>
                        <ArrowRight aria-hidden="true" size={15} />
                        <span className="sr-only">{t.later}</span>
                      </button>
                      <button type="button" className={`${control} ml-auto hover:text-danger`} onClick={() => props.onRemove(x.key)}>
                        <Trash2 aria-hidden="true" size={15} />
                        <span className="sr-only">{t.remove}</span>
                      </button>
                    </div>
                  ) : null}
                </div>
                {type === 'video' && !failed ? (
                  <CardFitBlock
                    src={src}
                    width={x.old ? x.file.width : (x.facts?.width ?? 0)}
                    height={x.old ? x.file.height : (x.facts?.height ?? 0)}
                    value={x.fit ?? (x.old ? { focusX: x.file.focusX, cardFit: x.file.cardFit } : { focusX: null, cardFit: null })}
                    onChange={(fit) => props.onFit(x.key, fit)}
                    canEdit={canEdit}
                    cover={i === 0}
                    d={t.fit}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="rounded-2xl bg-ground/50 px-4 py-10 text-center text-muted shadow-[inset_0_0_0_1px_var(--color-hairline)]">{t.empty}</p>
      )}

      {removed.length ? (
        <ul className="flex flex-wrap gap-2">
          {removed.map((x) => (
            <li key={x.key}>
              <button type="button" onClick={() => props.onUndo(x.key)} className="inline-flex min-h-9 items-center gap-2 rounded-xl px-3 text-sm text-muted shadow-[inset_0_0_0_1px_var(--color-edge)] hover:text-text">
                <RotateCcw aria-hidden="true" size={14} />
                {t.undo}: {x.old ? (x.file.type === 'video' ? t.video : t.photo) : ''}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {canEdit && hasNew ? (
        <div className="grid gap-3 rounded-2xl bg-ground/50 p-4 shadow-[inset_0_0_0_1px_var(--color-hairline)] sm:grid-cols-[14rem_1fr]">
          <SelectField label={t.license} value={props.license} onChange={(e) => props.onLicense(e.target.value as LicenseStatus)}>
            {LICENSE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {d.media.licenseStatus[s]}
              </option>
            ))}
          </SelectField>
          <TextField label={t.licenseNote} hint={t.licenseNoteHint} value={props.note} onChange={(e) => props.onNote(e.target.value)} maxLength={300} autoComplete="off" />
        </div>
      ) : null}
    </div>
  );
}

/** Who a video shows (plan/65 §7): the app plays the member's own version, else the other. Required on a new video. */
function PersonChoice({ value, canEdit, onChange, d }: { value: MediaPerson | null; canEdit: boolean; onChange: (p: MediaPerson) => void; d: Dict['edit']['media']['person'] }) {
  if (!canEdit) return value ? <p className="text-muted">{d[value]}</p> : null;
  return (
    <div role="radiogroup" aria-label={d.label} className="flex gap-1 pt-1">
      {MEDIA_PERSONS.map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={value === p}
          onClick={() => onChange(p)}
          className={`min-h-8 flex-1 rounded-lg px-2 text-sm transition-colors ${value === p ? 'bg-iris-deep text-on-iris' : 'bg-ground/80 text-muted hover:bg-elevated hover:text-text'}`}>
          {d[p]}
        </button>
      ))}
    </div>
  );
}

// ───────────────────────────── who gets it ─────────────────────────────

function TrainingTab(props: {
  base: EditorData['training'] extends infer T ? (T extends { base: infer B } ? B : never) : never;
  values: Record<string, string>;
  onChange: (v: Record<string, string>) => void;
  problems?: string[];
  check?: { cases: number; changedPlans: number; problems: Parameters<typeof planProblemText>[1][] };
  name: string;
  d: Dict;
}) {
  const { base, values, d } = props;
  const t = d.training;
  const has = (p: string) => props.problems?.includes(p) ?? false;
  const set = (k: string, v: string) => props.onChange({ ...values, [k]: v });
  const weighted = (['male', 'female'] as const).filter((who) => base.startRatio[who] > 0);
  return (
    <div className="grid max-w-3xl gap-5">
      <p className="text-muted">{t.lead}</p>
      <div className="grid gap-5 md:grid-cols-[14rem_1fr] md:items-start">
        <SelectField label={t.level} value={values.level ?? ''} onChange={(e) => set('level', e.target.value)} error={has('level') ? t.problem.level : null}>
          {[1, 2, 3, 4].map((l) => (
            <option key={l} value={l}>
              {t.levelName[l as 1 | 2 | 3 | 4]}
            </option>
          ))}
        </SelectField>
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-sm text-muted">{t.unsafe}</legend>
          <div className="flex flex-wrap gap-2">
            {LIMITATIONS.map((l) => (
              <label key={l} className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-edge px-3.5 transition-colors has-checked:border-iris has-checked:bg-iris-soft">
                <input type="checkbox" checked={values[`unsafe.${l}`] === 'on'} onChange={(e) => set(`unsafe.${l}`, e.target.checked ? 'on' : '')} className="size-4 accent-(--color-iris-deep)" />
                {t.limitation[l]}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {weighted.length ? (
        <div className="grid gap-5 md:grid-cols-2">
          {weighted.map((who) => {
            const range = ratioRange(base.startRatio[who]);
            return (
              <TextField
                key={who}
                label={`${who === 'male' ? t.ratioMale : t.ratioFemale} (${t.ratioUnit})`}
                hint={fill(t.ratioHint, { ...range, base: base.startRatio[who] })}
                inputMode="decimal"
                autoComplete="off"
                value={values[`ratio.${who}`] ?? ''}
                onChange={(e) => set(`ratio.${who}`, e.target.value)}
                error={has('ratio_range') ? t.problem.ratio_range : null}
              />
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-faint">{t.noStartWeight}</p>
      )}
      <TextAreaField label={t.source} hint={t.sourceHint} rows={2} maxLength={SOURCE_LENGTH.max} value={values.source ?? ''} onChange={(e) => set('source', e.target.value)} error={has('source') ? t.problem.source : null} />
      {props.check?.problems.length ? (
        <div role="alert" className="grid gap-2 rounded-xl bg-danger/10 px-3.5 py-3 text-danger">
          <p>{t.checkBad}</p>
          <ul className="list-disc pl-5 text-[15px]">
            {props.check.problems.map((p, i) => (
              <li key={i}>{planProblemText(t, p, props.name)}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
