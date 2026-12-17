'use client';

import { useActionState, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from 'react';

import { Button, Notice, SubmitButton, TextAreaField, TextField } from '@/components/ui';
import type { Dict, Lang } from '@/i18n';
import { BEFORE_CAMPAIGNS_ID, CAMPAIGN_LIMITS as L, DISCOUNT_PLANS, type Campaign } from '@/lib/api/types';
import { dayOf } from '@/lib/campaign';
import { addCode, campaignUsesPage, setCampaignActive, setCodeActive, updateCampaign, type CampaignFormState } from '@/server/campaigns';

import { useResultToast } from '../useResultToast';
import { NEW_CODE_KEY } from './CampaignForm';
import { CodeChoice, DiscountBlock, NewCodeBox, PassBlock, PlanTicks, type Lines, type Values } from './parts';

const IDLE: CampaignFormState = { status: 'idle' };
type T = Dict['campaigns'];

/** A dialog in the panel's look; Escape and the backdrop close it. */
function Dialog({ open, onClose, labelledBy, children, wide }: { open: boolean; onClose: () => void; labelledBy: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto max-h-[calc(100dvh-2rem)] ${wide ? 'w-[min(100vw-2rem,560px)]' : 'w-[min(100vw-2rem,26rem)]'} overflow-auto rounded-2xl bg-surface p-5 text-text shadow-[inset_0_0_0_1px_var(--color-hairline),0_24px_80px_var(--color-shadow)] backdrop:bg-overlay backdrop:backdrop-blur-sm open:animate-[rise_260ms_cubic-bezier(0.22,1,0.36,1)]`}>
      {open ? children : null}
    </dialog>
  );
}

/** Switch off asks once (its codes stop at once); switch on doesn't. */
export function CampaignSwitch({ id, active, t }: { id: string; active: boolean; t: T }) {
  const [asking, setAsking] = useState(false);
  const [state, action] = useActionState(async (prev: CampaignFormState, data: FormData) => {
    const next = await setCampaignActive(prev, data);
    setAsking(false);
    return next;
  }, IDLE);
  const titleId = useId();
  useResultToast(state);
  return (
    <>
      {active ? (
        <Button kind="secondary" onClick={() => setAsking(true)}>
          {t.switchOff}
        </Button>
      ) : (
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="active" value="true" />
          <SubmitButton kind="secondary">{t.switchOn}</SubmitButton>
        </form>
      )}
      <Dialog open={asking} onClose={() => setAsking(false)} labelledBy={titleId}>
        <form action={action} className="grid gap-5">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="active" value="false" />
          <p id={titleId} className="text-[15px] leading-relaxed">
            {t.offQuestion}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            {/* Focus starts on Cancel (spec 77 C2): showModal honours autoFocus. */}
            <Button autoFocus kind="secondary" type="button" onClick={() => setAsking(false)}>
              {t.cancel}
            </Button>
            <SubmitButton kind="danger">{t.switchOff}</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}

/**
 * Edit: name, partner, arrangement, dates and the Apple note. The kind is shown, never changed. "Before campaigns" gets
 * only the name and the note (spec 77 C2): an end date there would stop every old code at once.
 */
export function EditCampaign({ campaign, label, d, openWith }: { campaign: Campaign; label: string; d: Dict; openWith?: 'button' | 'link' }) {
  const t = d.campaigns;
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(async (prev: CampaignFormState, data: FormData) => {
    const next = await updateCampaign(prev, data);
    if (next.status === 'ok') setOpen(false);
    return next;
  }, IDLE);
  const titleId = useId();
  const old = campaign.id === BEFORE_CAMPAIGNS_ID;
  useResultToast(state, false);
  const v = state.status === 'error' ? (state.values ?? {}) : {};
  const lines = state.status === 'error' ? (state.fields ?? {}) : {};
  const value = (k: keyof Campaign, typed?: string) => typed ?? (k === 'startsAt' || k === 'endsAt' ? dayOf(campaign[k]) : ((campaign[k] as string | null) ?? ''));
  return (
    <>
      {openWith === 'link' ? (
        <button type="button" onClick={() => setOpen(true)} className="min-h-11 justify-self-start text-iris underline underline-offset-2">
          {label}
        </button>
      ) : (
        <Button kind="secondary" onClick={() => setOpen(true)}>
          {label}
        </Button>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId} wide>
        <form action={action} className="grid gap-4" noValidate>
          <h2 id={titleId} className="text-xl font-semibold tracking-tight">
            {t.editTitle}
          </h2>
          <input type="hidden" name="id" value={campaign.id} />
          <input type="hidden" name="kind" value={campaign.kind} />
          <p className="text-sm text-muted">
            {t.kinds[campaign.kind]} · {t.kindFixed}
          </p>
          <TextField name="name" label={t.name} maxLength={L.name} required defaultValue={value('name', v.name)} error={lines.name} autoComplete="off" />
          {old ? null : <TextField name="partner" label={t.partner} maxLength={L.partner} defaultValue={value('partner', v.partner)} error={lines.partner} autoComplete="off" />}
          <TextAreaField name="arrangement" label={t.arrangement} hint={t.arrangementHint} maxLength={L.arrangement} rows={3} defaultValue={value('arrangement', v.arrangement)} error={lines.arrangement} />
          {old ? null : (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="startsAt" label={t.startsAt} type="date" defaultValue={value('startsAt', v.startsAt)} error={lines.startsAt} />
              <TextField name="endsAt" label={t.endsAt} type="date" defaultValue={value('endsAt', v.endsAt)} error={lines.endsAt} />
            </div>
          )}
          {campaign.kind === 'discount' && !old ? <TextField name="appleOffer" label={t.appleOffer} hint={t.appleOfferHint} maxLength={L.appleOffer} defaultValue={value('appleOffer', v.appleOffer)} error={lines.appleOffer} autoComplete="off" /> : null}
          {state.status === 'error' && state.message ? <Notice tone="error">{state.message}</Notice> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button kind="secondary" type="button" onClick={() => setOpen(false)}>
              {t.cancel}
            </Button>
            <SubmitButton>{d.common.save}</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}

const noStore = () => () => undefined;

/** The code made with the campaign, kept by New campaign for this page: shown once, then gone. */
export function CreatedCode({ id, d }: { id: string; d: Dict }) {
  const key = NEW_CODE_KEY(id);
  const saved = useSyncExternalStore(noStore, () => sessionStorage.getItem(key), () => null);
  const [kept] = useState(() => saved);
  const made = (kept ?? saved) ? (JSON.parse((kept ?? saved)!) as { code: string; word: boolean }) : null;
  useEffect(() => {
    if (made) sessionStorage.removeItem(key);
  }, [made, key]);
  return made ? <NewCodeBox code={made.code} word={made.word} t={d.campaigns} promos={d.ops.promos} /> : null;
}

/** "Add a code": the kind's block (a discount's with its plans, uses and the code choice), inline. */
export function AddCode({ campaign, lang, d, limited }: { campaign: Pick<Campaign, 'id' | 'kind'>; lang: Lang; d: Dict; limited: boolean }) {
  const t = d.campaigns;
  const [v, setV] = useState<Values>({ days: '30', phones: '1', unit: 'percent', uses: String(L.defaultDiscountUses), codeChoice: 'random', ...Object.fromEntries(DISCOUNT_PLANS.map((p) => [`plan_${p}`, 'on'])) });
  const [shown, setShown] = useState<Lines>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [made, setMade] = useState<{ code: string; word: boolean } | null>(null);
  const onProblem = useCallback((line: string | null) => setProblem(line), []);
  const set = (patch: Values) => {
    setV((old) => ({ ...old, ...patch }));
    setShown({});
  };
  const [state, action] = useActionState(async (prev: CampaignFormState, data: FormData) => {
    const next = await addCode(prev, data);
    if (next.status === 'error') setShown(next.fields ?? {});
    if (next.status === 'ok' && next.code) setMade({ code: next.code, word: next.values?.codeChoice === 'word' });
    return next;
  }, IDLE);
  return (
    <div className="grid gap-4">
      {made ? <NewCodeBox key={made.code} code={made.code} word={made.word} t={t} promos={d.ops.promos} /> : null}
      <form action={action} noValidate onSubmit={() => setMade(null)} className="panel grid gap-4 p-4 sm:p-5">
        <input type="hidden" name="campaignId" value={campaign.id} />
        <input type="hidden" name="kind" value={campaign.kind} />
        {campaign.kind === 'pass' ? (
          <PassBlock v={v} set={set} lines={shown} d={d} limited={limited} />
        ) : (
          <>
            <DiscountBlock v={v} set={set} lines={shown} lang={lang} d={d} onProblem={onProblem} limited={limited} />
            <PlanTicks v={v} set={set} lines={shown} t={t} />
            <CodeChoice v={v} set={set} lines={shown} t={t} />
          </>
        )}
        <p className="text-sm text-faint">{t.codeFixed}</p>
        {state.status === 'error' && state.message ? <Notice tone="error">{state.message}</Notice> : null}
        <SubmitButton disabled={campaign.kind === 'discount' && Boolean(problem)} className="justify-self-start">
          {t.addCodeSubmit}
        </SubmitButton>
      </form>
    </div>
  );
}

/** One code's switch. */
export function CodeSwitch({ id, active, t }: { id: string; active: boolean; t: T }) {
  const [state, action] = useActionState(setCodeActive, IDLE);
  useResultToast(state);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={String(!active)} />
      <SubmitButton kind="secondary" small>
        {active ? t.switchOff : t.switchOn}
      </SubmitButton>
    </form>
  );
}

/** "Who used it": newest first, 50 at a time; no names or emails. */
export function UsesList({ id, first, t }: { id: string; first: { lines: { text: string; refunded: boolean }[]; nextCursor: string | null }; t: T }) {
  const [pages, setPages] = useState(first);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  if (!pages.lines.length) return <p className="text-muted">{t.nobody}</p>;
  return (
    <div className="grid gap-3">
      <ul className="grid gap-1.5 text-sm">
        {pages.lines.map((l, i) => (
          <li key={i} className="text-muted">
            {l.text}
            {l.refunded ? <span className="text-text"> · {t.refunded}</span> : null}
          </li>
        ))}
      </ul>
      {failed ? <Notice tone="error">{t.readFailed}</Notice> : null}
      {pages.nextCursor ? (
        <Button
          kind="secondary"
          small
          busy={pending}
          className="justify-self-start"
          onClick={() =>
            start(async () => {
              const next = await campaignUsesPage(id, pages.nextCursor!);
              setFailed(!next);
              if (next) setPages({ lines: [...pages.lines, ...next.lines], nextCursor: next.nextCursor });
            })
          }>
          {t.showMore}
        </Button>
      ) : null}
    </div>
  );
}
