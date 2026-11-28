'use client';

import { Link2, RotateCcw, ShieldAlert, Sparkles } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui';
import { fill, type Dict } from '@/i18n';
import type { AdminSetting } from '@/lib/api/types';
import { SETTING_ICONS } from '@/lib/settingIcons';
import { isWeightySwitch, questionFor, type Question } from '@/lib/settingsGuard';
import { saveSetting } from '@/server/actions';

type Words = Dict['ops']['settings'];

/**
 * Saves a setting, asking once more first when the change is weighty (settingsGuard). A change and the
 * way back to the server's value go through the same question.
 */
function useGuardedSave(name: string, d: Words) {
  const [pending, start] = useTransition();
  const [asking, setAsking] = useState<{ next: string | null; question: Question } | null>(null);
  const send = (next: string | null) =>
    start(async () => {
      const r = await saveSetting(name, next);
      if (r.status === 'ok') toast.success(r.message);
      else toast.error(r.message ?? d.bad);
    });
  const request = (next: string | null) => {
    const question = questionFor(name, next);
    if (question) setAsking({ next, question });
    else send(next);
  };
  const confirm = () => {
    if (!asking) return;
    send(asking.next);
    setAsking(null);
  };
  return { pending, asking, request, confirm, cancel: () => setAsking(null) };
}

function questionText(d: Words, q: Question, next: string | null): { ask: string; yes: string } {
  switch (q) {
    case 'on':
      return { ask: d.confirmOn, yes: d.yesOn };
    case 'off':
      return { ask: d.confirmOff, yes: d.yesOff };
    case 'devOn':
      return { ask: d.confirmDevOn, yes: d.yesOn };
    case 'resetSwitch':
      return { ask: d.confirmReset, yes: d.yesReset };
    case 'resetValue':
      return { ask: d.confirmResetValue, yes: d.yesReset };
    case 'minVersion':
      return { ask: fill(d.confirmMinVersion, { version: next ?? '' }), yes: d.yesSave };
    case 'terms':
      return { ask: d.confirmTerms, yes: d.yesSave };
  }
}

/** Where the value comes from, who changed it, and the way back to the server's value. */
function Origin({ setting, by, d, pending, onReset }: { setting: AdminSetting; by: string | null; d: Words; pending: boolean; onReset: () => void }) {
  const here = setting.source === 'panel';
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 whitespace-nowrap ${here ? 'bg-iris-soft text-iris' : 'bg-elevated text-faint'}`}>
        <span aria-hidden="true" className={`size-1.5 rounded-full ${here ? 'bg-iris' : 'bg-faint'}`} />
        {d.source[setting.source]}
      </span>
      {by ? <span className="truncate text-faint">{by}</span> : null}
      {here ? (
        <button type="button" disabled={pending} onClick={onReset} className="inline-flex items-center gap-1 text-muted underline-offset-2 hover:text-text hover:underline disabled:opacity-50">
          <RotateCcw aria-hidden="true" size={12} />
          {d.reset}
        </button>
      ) : null}
    </div>
  );
}

/**
 * One switch as a card: its icon lights up and the card takes a soft Iris glow while it is on. A
 * switch that changes things for every customer says so, and asks once more over the card itself.
 */
export function SwitchCard({ setting, label, hint, by, keep, d }: { setting: AdminSetting; label: string; hint: string; by: string | null; keep: string; d: Words }) {
  const { pending, asking, request, confirm, cancel } = useGuardedSave(setting.name, d);
  const on = setting.effective === 'true';
  const Icon = SETTING_ICONS[setting.name] ?? Sparkles;
  const weighty = isWeightySwitch(setting.name);
  const text = asking ? questionText(d, asking.question, asking.next) : null;

  return (
    <li
      className={`panel relative isolate grid min-w-0 grid-rows-[auto_1fr_auto] gap-4 overflow-hidden p-5 transition-shadow duration-300 ${
        on ? 'shadow-[inset_0_0_0_1px_var(--color-iris-line)]' : ''
      }`}>
      {/* The glow of a switch that is on, from the corner its icon sits in. */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-24 -left-24 -z-10 size-64 rounded-full bg-[radial-gradient(circle,var(--color-iris-glow),transparent_65%)] transition-opacity duration-500 ${on ? 'opacity-100' : 'opacity-0'}`}
      />
      <div className="flex items-start justify-between gap-4">
        <span
          aria-hidden="true"
          className={`grid size-11 shrink-0 place-items-center rounded-2xl transition-colors duration-300 ${on ? 'bg-iris-deep text-white shadow-[0_8px_24px_-8px_var(--color-iris-line)]' : 'bg-elevated text-faint'}`}>
          <Icon size={20} strokeWidth={2} />
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={label}
          disabled={pending || asking !== null}
          onClick={() => request(String(!on))}
          className="inline-flex min-h-11 items-center gap-3">
          <span className="text-right text-sm whitespace-nowrap text-muted">{on ? d.on : d.off}</span>
          <span className={`relative h-7 w-12 rounded-full transition-colors duration-200 ${on ? 'bg-iris-deep' : 'bg-ground shadow-[inset_0_0_0_1px_var(--color-edge)]'} ${pending ? 'opacity-60' : ''}`}>
            <span className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform duration-200 [transition-timing-function:cubic-bezier(.3,1.4,.5,1)] ${on ? 'translate-x-5' : ''}`} />
          </span>
        </button>
      </div>
      <div className="grid content-start gap-1.5">
        <p className="flex flex-wrap items-center gap-2 text-[17px] font-medium">
          {label}
          {weighty ? (
            <span className="inline-flex h-6 items-center gap-1 rounded-full bg-elevated px-2 text-xs font-normal text-muted">
              <ShieldAlert aria-hidden="true" size={12} />
              {d.everyone}
            </span>
          ) : null}
        </p>
        {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      </div>
      <div className="border-t border-hairline pt-3">
        <Origin setting={setting} by={by} d={d} pending={pending || asking !== null} onReset={() => request(null)} />
      </div>

      {text ? (
        <div className="absolute inset-0 grid place-content-center gap-4 bg-ground/85 p-6 text-center backdrop-blur-sm [animation:fade_160ms_ease-out]">
          <p className="max-w-[34ch] text-[15px]">{text.ask}</p>
          <div className="flex justify-center gap-2">
            <Button kind="quiet" small onClick={cancel}>
              {keep}
            </Button>
            <Button small busy={pending} onClick={confirm}>
              {text.yes}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/**
 * One value: its icon, name and hint, and a box that saves on Enter or with its button. A value that
 * makes everyone act (oldest app version, terms version) asks once more under the box instead.
 */
export function ValueRow({
  setting,
  label,
  hint,
  by,
  keep,
  latest,
  d,
}: {
  setting: AdminSetting;
  label: string;
  hint: string;
  by: string | null;
  keep: string;
  /** The newest released version, beside an oldest-allowed one: a typo shows against it. */
  latest: string | null;
  d: Words;
}) {
  const { pending, asking, request, confirm, cancel } = useGuardedSave(setting.name, d);
  const [value, setValue] = useState(setting.effective);
  const Icon = SETTING_ICONS[setting.name] ?? Link2;
  const changed = value.trim() !== setting.effective;
  const unit = setting.kind === 'int' ? d.days : null;
  const text = asking ? questionText(d, asking.question, asking.next) : null;

  return (
    <li className="grid min-w-0 gap-4 px-5 py-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:items-center xl:gap-8 [&+&]:border-t [&+&]:border-hairline">
      <div className="flex min-w-0 gap-4">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-elevated text-muted">
          <Icon size={18} strokeWidth={2} />
        </span>
        <div className="grid min-w-0 gap-1.5">
          <p className="font-medium">{label}</p>
          {hint ? <p className="text-sm text-muted">{hint}</p> : null}
          {latest ? <p className="text-sm text-faint">{fill(d.latest, { version: latest })}</p> : null}
          <Origin setting={setting} by={by} d={d} pending={pending || asking !== null} onReset={() => request(null)} />
        </div>
      </div>
      <div className="grid min-w-0 gap-3 pl-14 xl:pl-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            request(value.trim());
          }}
          className="flex min-w-0 gap-2">
          <div className="group relative flex min-w-0 flex-1 items-center rounded-xl border border-edge bg-ground transition-colors focus-within:border-iris focus-within:shadow-[0_0_0_4px_var(--color-iris-soft)]">
            <input
              aria-label={label}
              value={value}
              readOnly={asking !== null}
              onChange={(e) => setValue(e.target.value)}
              inputMode={setting.kind === 'int' ? 'numeric' : setting.kind === 'url' ? 'url' : setting.kind === 'email' || setting.kind === 'emails' ? 'email' : 'text'}
              className={`min-h-11 min-w-0 flex-1 bg-transparent px-3.5 text-text outline-none ${setting.kind === 'int' || setting.kind === 'version' ? 'num text-lg' : ''}`}
              autoComplete="off"
              spellCheck={false}
            />
            {unit ? <span className="pr-3.5 text-sm text-faint">{unit}</span> : null}
          </div>
          <Button type="submit" kind={changed ? 'primary' : 'secondary'} busy={pending} disabled={!changed || asking !== null}>
            {d.save}
          </Button>
        </form>
        {text ? (
          <div role="alertdialog" aria-label={label} className="grid gap-3 rounded-xl bg-elevated px-4 py-3 [animation:fade_160ms_ease-out]">
            <p className="text-[15px]">{text.ask}</p>
            <div className="flex flex-wrap justify-end gap-2">
              {/* Focus lands on Keep, so a second Enter in a hurry doesn't save. */}
              <Button kind="quiet" small onClick={cancel} autoFocus>
                {keep}
              </Button>
              <Button small busy={pending} onClick={confirm}>
                {text.yes}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </li>
  );
}
