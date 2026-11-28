import { fill, formatDate, type Dict, type Lang } from '@/i18n';

/** A Pro end date, or "Lifetime" for a lifetime promo code (stored as ending in year 9999). */
export function proEnd(lang: Lang, d: Dict, iso: string): string {
  return iso.startsWith('9999-') ? d.plan.lifetime : formatDate(lang, iso);
}

import { LIMITATIONS, TEXT_LOCALES, type AuditEntry, type ExerciseText, type ExerciseTraining, type StaffRole, type StaffStatus } from './api/types';

/* How the panel words the things it shows in more than one place. The words themselves are in i18n/. */

/** Roles from the most to the least access, as lists and selects show them. */
export const STAFF_ROLE_ORDER: readonly StaffRole[] = ['owner', 'admin', 'content', 'support', 'viewer'];

/** A move up to Owner or Admin hands over staff, money or customers: asked once more before it saves. */
export function promotionToConfirm(from: StaffRole, to: StaffRole): 'owner' | 'admin' | null {
  if (to !== 'owner' && to !== 'admin') return null;
  return STAFF_ROLE_ORDER.indexOf(to) < STAFF_ROLE_ORDER.indexOf(from) ? to : null;
}

/** The log's action name in words; an action this build doesn't know shows as it is stored. */
export const actionLabel = (d: Dict, action: string) => (d.activity.action as Record<string, string>)[action] ?? action;

/** The sections the log can be filtered by: an action-name prefix and its label. */
export const actionGroups = (d: Dict): { prefix: string; label: string }[] => [
  { prefix: 'customer.', label: d.activity.groupCustomers },
  { prefix: 'exercise.', label: d.activity.groupExercises },
  { prefix: 'content.', label: d.activity.groupContent },
  { prefix: 'media.', label: d.activity.groupMedia },
  { prefix: 'staff.sign_in', label: d.activity.groupSignIn },
  { prefix: 'staff.', label: d.activity.groupStaff },
];

const isText = (v: unknown): v is ExerciseText => typeof v === 'object' && v !== null && 'name' in v && 'cues' in v && 'mistakes' in v;

const isNamed = (v: unknown): v is { name: ExerciseText['name']; cues?: ExerciseText['cues'] } => typeof v === 'object' && v !== null && 'name' in v;
const isTraining = (v: unknown): v is ExerciseTraining => typeof v === 'object' && v !== null && 'level' in v && 'contraindications' in v && 'startRatio' in v;

/** What a training change changed, e.g. "Lowest level: 2 → 3, Never with an injury of: Knee → Knee, Wrist". */
export function trainingDiff(d: Dict, before: ExerciseTraining, after: ExerciseTraining): string {
  const t = d.training;
  const tags = (x: ExerciseTraining) => LIMITATIONS.filter((l) => x.contraindications.includes(l)).map((l) => t.limitation[l]).join(', ') || t.noInjury;
  const rows: [string, string | number, string | number][] = [
    [t.level, before.level, after.level],
    [t.unsafe, tags(before), tags(after)],
    [t.ratioMale, before.startRatio.male, after.startRatio.male],
    [t.ratioFemale, before.startRatio.female, after.startRatio.female],
  ];
  return rows.filter(([, a, b]) => a !== b).map(([what, from, to]) => fill(d.activity.changed, { what, from, to })).join(', ');
}

/** Which parts of an exercise's text differ, e.g. "Name (ქართული), How to do it (English)". */
export function textDiff(d: Dict, before: ExerciseText, after: ExerciseText): string {
  const parts: string[] = [];
  for (const field of ['name', 'cues', 'mistakes'] as const) {
    const langs = TEXT_LOCALES.filter((l) => JSON.stringify(before[field][l] ?? null) !== JSON.stringify(after[field][l] ?? null));
    if (langs.length) parts.push(`${d.editor[field]} (${langs.map((l) => d.editor.lang[l]).join(', ')})`);
  }
  return parts.join(', ');
}

/** What changed, in one line: "Role: Support → Admin", an invitation, or the changed parts of a text. */
export function changeText(d: Dict, e: Pick<AuditEntry, 'action' | 'before' | 'after'>, lang: Lang = 'en'): string {
  const { before, after } = e;
  const word = (v: unknown): string => (typeof v !== 'string' ? String(v) : (d.role[v as StaffRole] ?? d.status[v as StaffStatus] ?? v));
  if (e.action === 'staff.sign_in') return after?.accepted_invite ? d.activity.firstSignIn : '';
  if (e.action === 'staff.mfa_recovery' && typeof after?.left === 'number') return fill(d.activity.recoveryLeft, { n: after.left });
  if (e.action === 'staff.invite' && after) return fill(d.activity.invitedAs, { name: word(after.name), email: word(after.email), role: word(after.role) });
  if (e.action === 'customer.grant_pro' && after && typeof after.ends_at === 'string') return fill(d.activity.grantDays, { n: Number(after.days), date: formatDate(lang, after.ends_at) });
  if (e.action.startsWith('exercise.video_')) {
    const shape = (after ?? before)?.shape;
    return typeof shape === 'string' && shape in d.media.shape ? d.media.shape[shape as keyof Dict['media']['shape']] : '';
  }
  if (e.action === 'exercise.restore' && after) return fill(d.activity.version, { n: Number(after.version) });
  if (e.action === 'exercise.publish') {
    const parts = isText(before) && isText(after) ? textDiff(d, before, after) : '';
    return parts ? fill(d.activity.textChanged, { parts }) : '';
  }
  if (e.action === 'content.publish') {
    const empty = { ka: [], en: [] };
    const whole = (v: { name: ExerciseText['name']; cues?: ExerciseText['cues'] }): ExerciseText => ({ name: v.name, cues: v.cues ?? empty, mistakes: empty });
    const parts = isNamed(before) && isNamed(after) ? textDiff(d, whole(before), whole(after)) : '';
    return parts ? fill(d.activity.textChanged, { parts }) : '';
  }
  if (e.action === 'media.save' && before && after) return fill(d.activity.changed, { what: d.activity.fieldFiles, from: Number(before.files), to: Number(after.files) });
  if (e.action === 'exercise.training') return isTraining(before) && isTraining(after) ? trainingDiff(d, before, after) : '';
  if (e.action.startsWith('staff.') && before && after) {
    const names: Record<string, string> = { role: d.activity.fieldRole, status: d.activity.fieldStatus };
    return Object.keys(after)
      .map((k) => fill(d.activity.changed, { what: names[k] ?? k, from: word(before[k]), to: word(after[k]) }))
      .join(', ');
  }
  return '';
}
