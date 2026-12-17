'use client';

import { Check, Copy } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { Button, SelectField, TextField } from '@/components/ui';
import { fill, formatGel, type Dict, type Lang } from '@/i18n';
import { CAMPAIGN_LIMITS, DISCOUNT_PLANS, type DiscountPreviewResponse } from '@/lib/api/types';
import { codeInputFrom, mustLimit, PASS_LENGTHS, plansFrom, shortPass, type CampaignField } from '@/lib/campaign';
import { previewDiscount } from '@/server/campaigns';

/*
 * The parts New campaign and "Add a code" share (spec 77 C1): the two-way switch as radios, the tick, the kind's
 * block with its defaults, and the box that shows a new code.
 */

type T = Dict['campaigns'];
export type Values = Record<string, string>;
export type Lines = Partial<Record<CampaignField, string>>;

/** A two-way choice styled as the panel's switch: radios in a fieldset, so the form posts it without scripts. */
export function Segmented<K extends string>({ name, legend, options, value, onChange }: { name: string; legend: string; options: { value: K; label: string }[]; value: K; onChange: (v: K) => void }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-sm text-muted">{legend}</legend>
      <div className="inline-flex justify-self-start rounded-xl bg-elevated p-0.5">
        {options.map((o) => (
          <label key={o.value} className="flex min-h-9 cursor-pointer items-center rounded-[10px] px-3.5 text-sm text-muted transition-colors hover:text-text has-checked:bg-surface has-checked:text-text has-checked:shadow-[inset_0_0_0_1px_var(--color-edge)] has-focus-visible:outline-2 has-focus-visible:outline-iris max-lg:min-h-11">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A tick with its label; the whole line is the target. */
export function Tick({ name, label, checked, onChange, disabled }: { name: string; label: string; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 self-start rounded-xl border border-edge px-3.5 has-checked:border-iris has-checked:bg-iris-soft has-disabled:cursor-not-allowed has-disabled:opacity-50">
      <input type="checkbox" name={name} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-(--color-iris-deep)" />
      {label}
    </label>
  );
}

/** The line a limited role sees under its kind's block: what only an owner or administrator can make. */
export function AdminOnlyNote({ t }: { t: T }) {
  return <p className="text-sm text-muted">{t.adminOnlyNote}</p>;
}

/**
 * A full pass: how long and how many phones (as today's form). `limited`: the role may make passes of 31 days at
 * most, so longer lengths are shown but can't be chosen.
 */
export function PassBlock({ v, set, lines, d, limited }: { v: Values; set: (patch: Values) => void; lines: Lines; d: Dict; limited?: boolean }) {
  const t = d.campaigns;
  return (
    <div className="grid gap-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="days" label={t.proFor} value={v.days ?? '30'} onChange={(e) => set({ days: e.target.value })} error={lines.days}>
          {PASS_LENGTHS.map((len) => (
            <option key={len} value={len} disabled={limited && !shortPass(len)}>
              {d.ops.promos.lengths[len === 'lifetime' ? 'lifetime' : (`d${len}` as 'd7')]}
            </option>
          ))}
        </SelectField>
        <TextField name="phones" label={t.phones} type="number" inputMode="numeric" min={1} max={CAMPAIGN_LIMITS.maxUses} value={v.phones ?? '1'} onChange={(e) => set({ phones: e.target.value })} error={lines.phones} />
      </div>
      {limited ? <AdminOnlyNote t={t} /> : null}
    </div>
  );
}

/**
 * A discount: the amount with % or GEL, the per-plan result from the server's prices, the plans, and "How many uses"
 * with "No limit". `plansInside`: New campaign keeps the plans under More; "Add a code" shows them here.
 */
export function DiscountBlock({ v, set, lines, lang, d, onProblem, plansHere, limited }: { v: Values; set: (patch: Values) => void; lines: Lines; lang: Lang; d: Dict; onProblem: (line: string | null) => void; plansHere?: boolean; limited?: boolean }) {
  const t = d.campaigns;
  const unit = v.unit === 'gel' ? 'gel' : 'percent';
  const forced = mustLimit(v);
  const noLimit = v.noLimit === 'on' && !forced;
  const preview = usePreview(v, lang, d, onProblem);
  // A limited role sees at once why 100 % won't go, rather than a Create button that stays grey.
  const full = limited && unit === 'percent' && (v.amount ?? '').trim() === '100';
  const amountLine = lines.amount ?? (full ? t.adminOnly.full_discount : preview.problem);
  return (
    <div className="grid gap-4">
      <div className="grid gap-3">
        <Segmented name="unit" legend={t.unit} value={unit} onChange={(u) => set({ unit: u })} options={[{ value: 'percent', label: t.units.percent }, { value: 'gel', label: t.units.gel }]} />
        <TextField name="amount" label={t.discount} hint={unit === 'gel' ? t.unitHint : undefined} inputMode="decimal" autoComplete="off" value={v.amount ?? ''} onChange={(e) => set({ amount: e.target.value })} error={amountLine} className="max-w-60" />
        {preview.lines.length ? (
          <ul className="grid gap-1 text-sm text-muted" aria-live="polite">
            {preview.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        ) : preview.failed ? (
          // Never an endless shimmer: one quiet line and a retry; Create still works without it.
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted" aria-live="polite">
            <span>{t.previewFailed}</span>
            <button type="button" onClick={preview.retry} className="min-h-11 text-iris underline underline-offset-2">
              {d.common.tryAgain}
            </button>
          </p>
        ) : preview.loading ? (
          <div className="grid gap-1.5" aria-hidden="true">
            {plansFrom(v).map((p) => (
              <span key={p} className="shimmer h-4 w-72 max-w-full rounded" />
            ))}
          </div>
        ) : null}
      </div>
      {plansHere ? <PlanTicks v={v} set={set} lines={lines} t={t} /> : null}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,15rem)_auto] sm:items-end">
        <TextField
          name="uses"
          label={t.uses}
          type="number"
          inputMode="numeric"
          min={1}
          max={CAMPAIGN_LIMITS.maxUses}
          value={noLimit ? '' : (v.uses ?? String(CAMPAIGN_LIMITS.defaultDiscountUses))}
          hint={forced ? t.limitRequired : undefined}
          readOnly={noLimit}
          onChange={(e) => set({ uses: e.target.value })}
          error={noLimit ? null : lines.uses}
        />
        <Tick name="noLimit" label={t.noLimit} checked={noLimit} disabled={limited || forced} onChange={(on) => set(on ? { noLimit: 'on' } : { noLimit: '', uses: String(CAMPAIGN_LIMITS.defaultDiscountUses) })} />
      </div>
      {limited ? <AdminOnlyNote t={t} /> : null}
    </div>
  );
}

export function PlanTicks({ v, set, lines, t }: { v: Values; set: (patch: Values) => void; lines: Lines; t: T }) {
  const id = useId();
  return (
    <fieldset className="grid gap-1.5" aria-describedby={lines.plans ? `${id}-e` : undefined}>
      <legend className="mb-1.5 text-sm text-muted">{t.plans}</legend>
      <div className="flex flex-wrap gap-2">
        {DISCOUNT_PLANS.map((p) => (
          <Tick key={p} name={`plan_${p}`} label={t.planNames[p]} checked={v[`plan_${p}`] === 'on'} onChange={(on) => set({ [`plan_${p}`]: on ? 'on' : '' })} />
        ))}
      </div>
      {lines.plans ? (
        <p id={`${id}-e`} className="text-sm text-danger">
          {lines.plans}
        </p>
      ) : null}
    </fieldset>
  );
}

/** "Random" or "My own word" with its field: discounts only (spec 77 F). */
export function CodeChoice({ v, set, lines, t }: { v: Values; set: (patch: Values) => void; lines: Lines; t: T }) {
  const word = v.codeChoice === 'word';
  return (
    <div className="grid gap-3">
      <Segmented name="codeChoice" legend={t.code} value={word ? 'word' : 'random'} onChange={(c) => set({ codeChoice: c })} options={[{ value: 'random', label: t.codeChoice.random }, { value: 'word', label: t.codeChoice.word }]} />
      {word ? (
        <TextField
          name="word"
          label={t.word}
          hint={t.wordHint}
          autoComplete="off"
          spellCheck={false}
          maxLength={CAMPAIGN_LIMITS.wordMax + 4}
          value={v.word ?? ''}
          onChange={(e) => set({ word: e.target.value.toUpperCase() })}
          error={lines.word}
          className="max-w-80 [&_input]:uppercase [&_input]:tracking-wider"
        />
      ) : null}
    </div>
  );
}

/**
 * The new code, with Copy. A random code is shown this once; a word can be read again in the codes. It takes the focus
 * when it appears, so the one-time code is the first thing seen and read, after New campaign as after Add a code.
 */
export function NewCodeBox({ code, word, t, promos }: { code: string; word: boolean; t: T; promos: Dict['ops']['promos'] }) {
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} tabIndex={-1} role="status" className="outline-none grid gap-3 rounded-2xl bg-iris-soft p-4 shadow-[inset_0_0_0_1px_var(--color-iris-line)] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="grid gap-1">
        <p className="text-sm text-muted">{word ? t.madeWord : promos.madeTitle}</p>
        <p className="num text-2xl tracking-wider break-all select-all">{code}</p>
        <p className="text-sm text-muted">{word ? t.madeWordLead : promos.madeLead}</p>
      </div>
      <Button
        kind="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(code);
          setCopied(true);
        }}>
        {copied ? <Check aria-hidden="true" size={18} /> : <Copy aria-hidden="true" size={18} />}
        {copied ? promos.copied : promos.copy}
      </Button>
    </div>
  );
}

/** A quiet box under a form; `live` makes it the form's polite live region. */
export function QuietBox({ children, live }: { children: ReactNode; live?: boolean }) {
  return (
    <p aria-live={live ? 'polite' : undefined} className="rounded-xl bg-elevated px-3.5 py-3 text-muted">
      {children}
    </p>
  );
}

/**
 * The per-plan result for the typed discount, asked from the server a moment after typing stops. Its problem (not
 * below a plan's price, or under the payment page's smallest amount) goes under the Discount field. A failed read
 * ends the shimmer with one line and a retry: Create still works, and the server checks the prices again then.
 */
function usePreview(v: Values, lang: Lang, d: Dict, onProblem: (line: string | null) => void) {
  const t = d.campaigns;
  const parsed = codeInputFrom('discount', { ...v, noLimit: '', uses: '1', codeChoice: 'random' });
  const input = parsed.ok && parsed.code.kind === 'discount' ? { percent: parsed.code.percent, priceGel: parsed.code.priceGel, plans: parsed.code.plans ?? [] } : null;
  const key = input ? JSON.stringify(input) : '';
  const [answer, setAnswer] = useState<{ key: string; data: DiscountPreviewResponse | null } | null>(null);
  // Bumped by "Try again": the same discount is asked once more.
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!key) return;
    let live = true;
    const timer = setTimeout(async () => {
      const data = await previewDiscount(JSON.parse(key)).catch(() => null);
      if (live) setAnswer({ key, data });
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key, tries]);

  const data = answer && answer.key === key ? answer.data : null;
  const g = (n: number) => formatGel(lang, Math.round(n * 100));
  let problem: string | null = null;
  const lines: string[] = [];
  if (key && data) {
    const below = data.plans.find((p) => p.problem === 'below_minimum');
    const over = data.plans.filter((p) => p.problem === 'not_below_price');
    if (below) problem = fill(t.wrong.belowMinimum, { min: g(data.minimumGel) });
    else if (over.length) problem = fill(t.wrong.notBelow, { price: g(Math.min(...over.map((p) => p.listGel))) });
    else for (const p of data.plans) lines.push(p.firstGel === 0 ? fill(t.perPlanFree, { plan: t.planNames[p.plan] }) : fill(t.perPlan, { plan: t.planNames[p.plan], first: g(p.firstGel), then: g(p.listGel) }));
  }

  useEffect(() => onProblem(problem), [problem, onProblem]);
  const failed = answer !== null && answer.key === key && answer.data === null;
  const retry = () => {
    setAnswer(null);
    setTries((n) => n + 1);
  };
  return { lines, problem, loading: Boolean(key) && !data && !failed, failed, retry };
}
