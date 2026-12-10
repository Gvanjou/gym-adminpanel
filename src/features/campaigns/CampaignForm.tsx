'use client';

import { ChevronDown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useCallback, useEffect, useRef, useState } from 'react';

import { Notice, SubmitButton, TextAreaField, TextField } from '@/components/ui';
import type { Dict, Lang } from '@/i18n';
import { CAMPAIGN_LIMITS as L, DISCOUNT_PLANS, type CampaignKind } from '@/lib/api/types';
import { createRequestFrom, summaryText, wrongLine, type CampaignField } from '@/lib/campaign';
import { createCampaign, type CampaignFormState } from '@/server/campaigns';

import { CodeChoice, DiscountBlock, PassBlock, PlanTicks, QuietBox, type Lines, type Values } from './parts';

/** Where a new campaign's code waits for its page: never in the address, gone after it is shown. */
export const NEW_CODE_KEY = (id: string) => `campaign-new-code:${id}`;

const START: Values = {
  days: '30',
  phones: '1',
  unit: 'percent',
  uses: String(L.defaultDiscountUses),
  codeChoice: 'random',
  ...Object.fromEntries(DISCOUNT_PLANS.map((p) => [`plan_${p}`, 'on'])),
};
const MORE: CampaignField[] = ['partner', 'arrangement', 'startsAt', 'endsAt', 'word', 'plans', 'appleOffer'];
const IDLE: CampaignFormState = { status: 'idle' };

/**
 * New campaign (spec 77 A2): a name, a kind, and the kind's one block are enough; everything under More has a
 * default. The summary says what will exist and follows the form. Create makes the campaign and its first code, then
 * opens its page with the code on top. `limited`: the role can't make what only an owner or administrator may.
 */
export function CampaignForm({ lang, d, limited }: { lang: Lang; d: Dict; limited: boolean }) {
  const t = d.campaigns;
  const router = useRouter();
  const [v, setV] = useState<Values>(START);
  const [shown, setShown] = useState<Lines>({});
  const [previewProblem, setPreviewProblem] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const more = useRef<HTMLDetailsElement>(null);
  const kind = v.kind === 'pass' || v.kind === 'discount' ? (v.kind as CampaignKind) : null;

  const set = (patch: Values) => {
    setV((old) => ({ ...old, ...patch }));
    setDirty(true);
    // A field's line goes as soon as it is changed.
    setShown((old) => {
      const next = { ...old };
      for (const k of Object.keys(patch)) delete next[(k.startsWith('plan_') ? 'plans' : k === 'unit' ? 'amount' : k) as CampaignField];
      return next;
    });
  };
  const onProblem = useCallback((line: string | null) => setPreviewProblem(line), []);

  const [state, action] = useActionState(async (prev: CampaignFormState, data: FormData) => {
    const next = await createCampaign(prev, data);
    if (next.status === 'error') {
      // The server's field lines; More opens if one of them is inside it.
      setShown(next.fields ?? {});
      if (Object.keys(next.fields ?? {}).some((f) => MORE.includes(f as CampaignField)) && more.current) more.current.open = true;
    }
    if (next.status === 'ok' && next.id && next.code) {
      // The code waits for the page in this tab only, never in the address.
      sessionStorage.setItem(NEW_CODE_KEY(next.id), JSON.stringify({ code: next.code, word: data.get('kind') === 'discount' && data.get('codeChoice') === 'word' }));
      setDirty(false);
      router.push(`/campaigns/${next.id}`);
    }
    return next;
  }, IDLE);

  // Leaving with typed values: the browser's own question.
  useEffect(() => {
    if (!dirty) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [dirty]);

  const ready = createRequestFrom(v, limited).ok && !(kind === 'discount' && previewProblem);
  const summary = summaryText(lang, d, v);
  const line = (f: CampaignField) => shown[f] ?? null;

  return (
    <form
      action={action}
      noValidate
      onSubmit={(e) => {
        const check = createRequestFrom(v, limited);
        if (!check.ok) {
          e.preventDefault();
          setShown(Object.fromEntries(check.wrong.map((f) => [f, wrongLine(t, f, v, limited)])));
        }
      }}
      className="grid max-w-[560px] gap-6">
      <TextField name="name" label={t.name} hint={t.nameHint} maxLength={L.name} autoFocus autoComplete="off" value={v.name ?? ''} onChange={(e) => set({ name: e.target.value })} error={line('name')} />

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-sm text-muted">{t.kind}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['pass', 'discount'] as const).map((k) => (
            <label key={k} className="grid cursor-pointer gap-1 rounded-[14px] p-3.5 shadow-[inset_0_0_0_1px_var(--color-edge)] transition-colors hover:bg-wash-hover has-checked:bg-iris-soft has-checked:shadow-[inset_0_0_0_2px_var(--color-iris)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-iris">
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => set({ kind: k })} className="sr-only" />
              <span className="text-[15px] font-semibold">{t.kinds[k]}</span>
              <span className="text-sm text-muted">{t.kindHints[k]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {kind ? (
        <>
          {/* Both blocks stay in the page, so switching back keeps what was typed; only the chosen one is sent. */}
          <fieldset disabled={kind !== 'pass'} hidden={kind !== 'pass'} className="grid gap-4">
            <PassBlock v={v} set={set} lines={shown} d={d} limited={limited} />
          </fieldset>
          <fieldset disabled={kind !== 'discount'} hidden={kind !== 'discount'} className="grid gap-4">
            <DiscountBlock v={v} set={set} lines={shown} lang={lang} d={d} onProblem={onProblem} limited={limited} />
          </fieldset>

          <details ref={more} className="group grid gap-4">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[15px] font-medium select-none hover:text-iris [&::-webkit-details-marker]:hidden">
              {t.more}
              <ChevronDown aria-hidden="true" size={18} className="transition-transform group-open:rotate-180" />
            </summary>
            <div className="grid gap-4 pt-2">
              <TextField name="partner" label={t.partner} maxLength={L.partner} autoComplete="off" value={v.partner ?? ''} onChange={(e) => set({ partner: e.target.value })} error={line('partner')} />
              <TextAreaField name="arrangement" label={t.arrangement} hint={t.arrangementHint} maxLength={L.arrangement} rows={3} count={`${(v.arrangement ?? '').length} / ${L.arrangement}`} value={v.arrangement ?? ''} onChange={(e) => set({ arrangement: e.target.value })} error={line('arrangement')} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField name="startsAt" label={t.startsAt} hint={t.datesHint} type="date" value={v.startsAt ?? ''} onChange={(e) => set({ startsAt: e.target.value })} error={line('startsAt')} />
                <TextField name="endsAt" label={t.endsAt} type="date" min={v.startsAt || undefined} value={v.endsAt ?? ''} onChange={(e) => set({ endsAt: e.target.value })} error={line('endsAt')} />
              </div>
              {kind === 'discount' ? (
                <>
                  <CodeChoice v={v} set={set} lines={shown} t={t} />
                  <PlanTicks v={v} set={set} lines={shown} t={t} />
                  <TextField name="appleOffer" label={t.appleOffer} hint={t.appleOfferHint} maxLength={L.appleOffer} autoComplete="off" value={v.appleOffer ?? ''} onChange={(e) => set({ appleOffer: e.target.value })} error={line('appleOffer')} />
                </>
              ) : null}
            </div>
          </details>

          {summary ? <QuietBox live>{summary}</QuietBox> : null}
        </>
      ) : null}

      {state.status === 'error' && state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <SubmitButton disabled={!ready} className="justify-self-start">
        {t.submit}
      </SubmitButton>
    </form>
  );
}
