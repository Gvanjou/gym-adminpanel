'use client';

import { useActionState } from 'react';

import { Notice, SelectField, SubmitButton, TextField } from '@/components/ui';
import type { Dict } from '@/i18n';
import { TAX_REGIMES, type FinanceSettings } from '@/lib/api/types';
import { IDLE } from '@/lib/form';
import { saveFinanceSettings } from '@/server/actions';

import { useResultToast } from './useResultToast';

const lari = (minor: number | null) => (minor === null ? '' : String(minor / 100));

/** The settings that turn income into an estimate of fees and tax. Read-only for everyone but the owner. */
export function FinanceSettingsForm({ settings, canEdit, d }: { settings: FinanceSettings; canEdit: boolean; d: Dict['analytics'] }) {
  const [state, action] = useActionState(saveFinanceSettings, IDLE);
  useResultToast(state, false);
  const v = state.status === 'error' && state.values ? state.values : null;
  return (
    <form action={action} className="panel grid gap-5 p-4 sm:p-5" noValidate>
      <fieldset disabled={!canEdit} className="grid gap-5 disabled:opacity-80">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SelectField name="taxRegime" label={d.taxStatus} defaultValue={v?.taxRegime ?? settings.taxRegime}>
            {TAX_REGIMES.map((r) => (
              <option key={r} value={r}>
                {d.regime[r]}
              </option>
            ))}
          </SelectField>
          <TextField name="flittFeePct" label={d.flittFee} inputMode="decimal" defaultValue={v?.flittFeePct ?? String(settings.flittFeePct)} autoComplete="off" />
          <TextField name="appleCommissionPct" label={d.appleCommission} hint={d.appleCommissionHint} inputMode="decimal" defaultValue={v?.appleCommissionPct ?? String(settings.appleCommissionPct)} autoComplete="off" />
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 self-start rounded-xl border border-edge px-3.5 md:mt-[26px] has-checked:border-iris has-checked:bg-iris-soft">
            <input type="checkbox" name="vatRegistered" defaultChecked={v ? v.vatRegistered === 'on' : settings.vatRegistered} className="size-4 accent-(--color-iris-deep)" />
            {d.vat}
          </label>
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm text-muted">{d.applePrices}</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            {(['monthly', 'yearly', 'lifetime'] as const).map((plan) => (
              <TextField
                key={plan}
                name={`apple.${plan}`}
                label={plan === 'monthly' ? d.planMonthly : plan === 'yearly' ? d.planYearly : d.planLifetime}
                inputMode="decimal"
                placeholder="—"
                defaultValue={v?.[`apple.${plan}`] ?? lari(settings.applePrices[plan])}
                autoComplete="off"
              />
            ))}
          </div>
          <p className="text-sm text-faint">{d.applePricesHint}</p>
        </fieldset>
      </fieldset>
      {state.status === 'error' && state.message ? <Notice tone="error">{state.message}</Notice> : null}
      {canEdit ? <SubmitButton className="justify-self-start">{d.save}</SubmitButton> : null}
    </form>
  );
}
