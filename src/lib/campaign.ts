import { fill, formatDate, formatGel, type Dict, type Lang } from '@/i18n';

import { CAMPAIGN_LIMITS as L, DISCOUNT_PLANS, type CampaignCreateRequest, type CampaignKind, type CampaignRow, type CampaignState, type CodeInput, type CodeRule, type CodeNeedsAdmin, type DiscountPlan, type StaffRole, SUPPORT_PASS_MAX_DAYS } from './api/types';

/*
 * Campaigns (plan/71, spec 77): what the form's values mean, checked the same way in the browser and in the
 * Server Action, and the sentences the screens build from parts. No amount is worked out here: prices come
 * from the server's preview.
 */

type T = Dict['campaigns'];

/** The form's fields that can be wrong; each has its own line under it. */
export type CampaignField = 'name' | 'kind' | 'days' | 'phones' | 'amount' | 'uses' | 'plans' | 'word' | 'partner' | 'arrangement' | 'appleOffer' | 'startsAt' | 'endsAt';

export const PASS_LENGTHS = ['7', '30', '90', '365', 'lifetime'] as const;

/**
 * What only an owner or admin may make (the leader, 10 Dec, security review finding 4): a 100 % discount, a discount
 * with no use limit, a pass longer than 31 days or for life. The api refuses the rest of the staff with 403
 * forbidden and the same reason; the form disables these choices first. The order is the api's: a code that breaks
 * several rules gets the first.
 */
export type AdminOnly = CodeNeedsAdmin;
export const makesAnyCode = (role: StaffRole) => role === 'owner' || role === 'admin';
/** A pass length a limited role may choose. */
export const shortPass = (len: (typeof PASS_LENGTHS)[number]) => len !== 'lifetime' && Number(len) <= SUPPORT_PASS_MAX_DAYS;

export function adminOnly(code: CodeInput): AdminOnly | null {
  if (code.kind === 'pass') return code.days === null || code.days > SUPPORT_PASS_MAX_DAYS ? 'long_pass' : null;
  if (code.percent === 100) return 'full_discount';
  return code.maxUses === null ? 'unlimited_uses' : null;
}

/** The field each reason is shown under. */
export const ADMIN_ONLY_FIELD: Record<AdminOnly, CampaignField> = { full_discount: 'amount', unlimited_uses: 'uses', long_pass: 'days' };

const WHOLE = /^\d{1,7}$/;
const MONEY = /^\d{1,5}([.,]\d{1,2})?$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What people type for a word: capitals, no spaces or dashes (the server reads O as 0, I and L as 1 on top). */
export const wordShown = (raw: string) => raw.toUpperCase().replace(/[\s-]+/g, '');
const WORD = new RegExp(`^[A-Z0-9]{${L.wordMin},${L.wordMax}}$`);

/** Georgia has no summer time: a day starts at 00:00 +04:00. The last day counts to its end. */
const dayStart = (day: string) => `${day}T00:00:00+04:00`;
const dayEnd = (day: string) => `${day}T23:59:59+04:00`;
/** The other way, for a date field's value. */
export const dayOf = (iso: string | null) => (iso ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tbilisi' }).format(new Date(iso)) : '');

export const plansFrom = (values: Record<string, string>): DiscountPlan[] => DISCOUNT_PLANS.filter((p) => values[`plan_${p}`] === 'on');

/**
 * A code's fields from the form (New campaign's block, or "Add a code"). The kind comes from the campaign.
 * Pass: always random, never without a limit. Discount: percent or the GEL price, the ticked plans, a limit or none,
 * and a word when "My own word" is chosen.
 */
export function codeInputFrom(kind: CampaignKind, v: Record<string, string>, limited = false): { ok: true; code: CodeInput } | { ok: false; wrong: CampaignField[] } {
  const parsed = parseCode(kind, v);
  if (!limited || !parsed.ok) return parsed;
  const reason = adminOnly(parsed.code);
  return reason ? { ok: false, wrong: [ADMIN_ONLY_FIELD[reason]] } : parsed;
}

function parseCode(kind: CampaignKind, v: Record<string, string>): { ok: true; code: CodeInput } | { ok: false; wrong: CampaignField[] } {
  const wrong: CampaignField[] = [];
  if (kind === 'pass') {
    const days = v.days ?? '30';
    if (!(PASS_LENGTHS as readonly string[]).includes(days)) wrong.push('days');
    const phones = Number(v.phones);
    if (!WHOLE.test(v.phones ?? '') || phones < 1 || phones > L.maxUses) wrong.push('phones');
    return wrong.length ? { ok: false, wrong } : { ok: true, code: { kind, days: days === 'lifetime' ? null : Number(days), maxUses: phones } };
  }
  const amount = (v.amount ?? '').trim();
  let percent: number | undefined;
  let priceGel: number | undefined;
  if (v.unit === 'gel') {
    if (!MONEY.test(amount) || Number(amount.replace(',', '.')) <= 0) wrong.push('amount');
    else priceGel = Number(amount.replace(',', '.'));
  } else {
    const n = Number(amount);
    if (!WHOLE.test(amount) || n < L.percentMin || n > L.percentMax) wrong.push('amount');
    else percent = n;
  }
  const plans = plansFrom(v);
  if (!plans.length) wrong.push('plans');
  const noLimit = v.noLimit === 'on';
  const uses = Number(v.uses);
  if (!noLimit && (!WHOLE.test(v.uses ?? '') || uses < 1 || uses > L.maxUses)) wrong.push('uses');
  const word = v.codeChoice === 'word' ? wordShown(v.word ?? '') : undefined;
  if (word !== undefined && !WORD.test(word)) wrong.push('word');
  if (wrong.length) return { ok: false, wrong };
  return {
    ok: true,
    code: {
      kind,
      ...(percent !== undefined ? { percent } : { priceGel }),
      plans,
      maxUses: noLimit ? null : uses,
      ...(word ? { word } : {}),
    },
  };
}

/** The campaign's own fields that New campaign and Edit share. */
function noteFields(v: Record<string, string>, wrong: CampaignField[]) {
  const text = (k: 'partner' | 'arrangement' | 'appleOffer', max: number) => {
    const s = (v[k] ?? '').trim();
    if (s.length > max) wrong.push(k);
    return s;
  };
  const partner = text('partner', L.partner);
  const arrangement = text('arrangement', L.arrangement);
  const appleOffer = text('appleOffer', L.appleOffer);
  const starts = v.startsAt ?? '';
  const ends = v.endsAt ?? '';
  if (starts && !DAY.test(starts)) wrong.push('startsAt');
  if (ends && !DAY.test(ends)) wrong.push('endsAt');
  else if (starts && ends && ends < starts) wrong.push('endsAt');
  return { partner, arrangement, appleOffer, startsAt: starts ? dayStart(starts) : '', endsAt: ends ? dayEnd(ends) : '' };
}

const nameOf = (v: Record<string, string>, wrong: CampaignField[]) => {
  const name = (v.name ?? '').trim();
  if (!name || name.length > L.name) wrong.push('name');
  return name;
};

export const kindOf = (v: Record<string, string>): CampaignKind | null => (v.kind === 'pass' || v.kind === 'discount' ? v.kind : null);

/** New campaign: the campaign and its first code, or every field that is wrong. */
export function createRequestFrom(v: Record<string, string>, limited = false): { ok: true; request: CampaignCreateRequest } | { ok: false; wrong: CampaignField[] } {
  const wrong: CampaignField[] = [];
  const name = nameOf(v, wrong);
  const kind = kindOf(v);
  if (!kind) wrong.push('kind');
  const notes = noteFields(v, wrong);
  // A pass is always a random code and has no Apple offer (spec 77 F).
  const code = kind ? codeInputFrom(kind, kind === 'pass' ? { ...v, codeChoice: 'random' } : v, limited) : null;
  if (code && !code.ok) wrong.push(...code.wrong);
  if (wrong.length || !kind || !code?.ok) return { ok: false, wrong };
  const optional = (s: string) => (s ? s : undefined);
  return {
    ok: true,
    request: {
      name,
      kind,
      partner: optional(notes.partner),
      arrangement: optional(notes.arrangement),
      appleOffer: kind === 'discount' ? optional(notes.appleOffer) : undefined,
      startsAt: optional(notes.startsAt),
      endsAt: optional(notes.endsAt),
      code: code.code,
    },
  };
}

/** Edit: a field sent empty is cleared on the server (name excepted). */
export function updateRequestFrom(v: Record<string, string>, kind: CampaignKind) {
  const wrong: CampaignField[] = [];
  const name = nameOf(v, wrong);
  const notes = noteFields(v, wrong);
  if (wrong.length) return { ok: false as const, wrong };
  return {
    ok: true as const,
    request: {
      name,
      partner: notes.partner,
      arrangement: notes.arrangement,
      ...(kind === 'discount' ? { appleOffer: notes.appleOffer } : {}),
      startsAt: notes.startsAt,
      endsAt: notes.endsAt,
    },
  };
}

// ───────────────────────────── words ─────────────────────────────

/**
 * The line under a wrong field, the same in the browser and the Server Action. For a limited role a field that is
 * wrong only because of what it may make says an owner or admin can make it.
 */
export function wrongLine(t: T, field: CampaignField, v: Record<string, string>, limited = false): string {
  const w = t.wrong;
  if (limited && (field === 'amount' || field === 'uses' || field === 'days')) {
    const kind = kindOf(v);
    const plain = kind ? parseCode(kind, v) : null;
    const reason = plain?.ok ? adminOnly(plain.code) : null;
    if (reason && ADMIN_ONLY_FIELD[reason] === field) return t.adminOnly[reason];
  }
  if (field === 'amount') return v.unit === 'gel' ? w.gel : w.percent;
  if (field === 'endsAt' && v.startsAt && v.endsAt) return w.endsBeforeStarts;
  if (field === 'startsAt' || field === 'endsAt') return w.date;
  if (field === 'partner' || field === 'arrangement' || field === 'appleOffer') return w.text;
  return w[field];
}

const gel = (lang: Lang, n: number) => formatGel(lang, Math.round(n * 100));

export const planList = (t: T, plans: DiscountPlan[]) => (plans.length === DISCOUNT_PLANS.length ? t.allPlans : plans.map((p) => t.planNames[p]).join(', '));

/** "30 days of Pro"; "20 % off the first payment · Monthly, Yearly". */
export function ruleText(lang: Lang, d: Dict, rule: CodeRule): string {
  const t = d.campaigns;
  if (rule.kind === 'pass') return rule.days === null ? d.ops.promos.lifetime : fill(d.ops.promos.days, { n: rule.days });
  const what = rule.percent !== null ? fill(t.rulePercent, { percent: rule.percent }) : fill(t.rulePrice, { price: gel(lang, rule.priceGel ?? 0) });
  return `${what} · ${planList(t, rule.plans)}`;
}

/** "3 Jan – 31 Jan 2027", "from 3 Jan", "until 31 Jan", "No end date". */
export function datesText(lang: Lang, t: T, startsAt: string | null, endsAt: string | null): string {
  if (startsAt && endsAt) return fill(t.dates.range, { from: formatDate(lang, startsAt), to: formatDate(lang, endsAt) });
  if (startsAt) return fill(t.dates.from, { from: formatDate(lang, startsAt) });
  if (endsAt) return fill(t.dates.until, { to: formatDate(lang, endsAt) });
  return t.dates.none;
}

/** A list row's or a campaign's state for its dot or badge: an active campaign whose every use is taken reads "All used". */
export function shownState(state: CampaignState, uses: number, maxUses: number | null): CampaignState | 'all_used' {
  return state === 'active' && maxUses !== null && uses >= maxUses ? 'all_used' : state;
}

export const rowState = (row: Pick<CampaignRow, 'state' | 'uses' | 'maxUses'>) => shownState(row.state, row.uses, row.maxUses);

/**
 * The sentence above "Create campaign", from what the form holds now: "Discount: 20 % off the first payment, all
 * plans, code GYMX20, 100 uses, no end date." Null until a kind is chosen.
 */
export function summaryText(lang: Lang, d: Dict, v: Record<string, string>): string | null {
  const t = d.campaigns;
  const kind = kindOf(v);
  if (!kind) return null;
  const starts = DAY.test(v.startsAt ?? '') ? dayStart(v.startsAt) : null;
  const ends = DAY.test(v.endsAt ?? '') ? dayEnd(v.endsAt) : null;
  const dates = !starts && !ends ? t.summary.noEnd : datesText(lang, t, starts, ends);
  if (kind === 'pass') {
    const days = v.days ?? '30';
    const rule = days === 'lifetime' ? d.ops.promos.lifetime : fill(d.ops.promos.days, { n: days });
    const phones = Number(v.phones) || 1;
    return fill(t.summary.pass, { rule, phones: phones === 1 ? t.summary.onePhone : fill(t.summary.phones, { n: phones }), dates });
  }
  const amount = (v.amount ?? '').trim() || '…';
  const what = v.unit === 'gel' ? fill(t.summary.price, { price: amount.includes('…') ? amount : gel(lang, Number(amount.replace(',', '.')) || 0) }) : fill(t.summary.percent, { percent: amount });
  const plans = plansFrom(v);
  const code = v.codeChoice === 'word' && v.word ? fill(t.summary.word, { word: wordShown(v.word) }) : t.summary.random;
  const uses = v.noLimit === 'on' ? t.summary.noLimit : fill(t.summary.uses, { n: Number(v.uses) || 0 });
  return fill(t.summary.discount, { what, plans: plans.length ? planList(t, plans) : t.summary.noPlans, code, uses, dates });
}
