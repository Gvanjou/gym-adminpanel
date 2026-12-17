// COPIED VERBATIM from backend/supabase/functions/_shared/admin-api.ts. Do not edit here:
// change the source, then copy it again (types.test.ts checks).

// Admin panel contract (plan/44): request and response bodies of /v1/admin/*, the roles and what each
// may do, and the one check of an exercise's text. Standalone like api.ts (no imports), so the panel
// copies it verbatim to admin/src/lib/api/types.ts. The app and the website never see this file.
//
// Conventions as in api.ts. Authenticated routes need `Authorization: Bearer <staff session token>`
// (from /v1/admin/session/verify). Every /v1/admin/* route answers 404 while ADMIN_ENABLED is false.

export type StaffRole = 'owner' | 'admin' | 'content' | 'support' | 'viewer';
export const STAFF_ROLES: readonly StaffRole[] = ['owner', 'admin', 'content', 'support', 'viewer'];
export type StaffStatus = 'invited' | 'active' | 'disabled';

/** One thing a member may do. The api checks it on every route; the panel only hides what's missing. */
export type Permission =
  | 'dashboard.usage' // installs, activity and account counts
  | 'dashboard.money' // Pro members, income, subscriptions
  | 'staff.view'
  | 'staff.manage' // invite, change roles, switch members off and on
  | 'audit.view'
  | 'content.view' // exercises and their text
  | 'content.edit' // save drafts, publish, restore
  | 'customers.view' // find a customer; see their Pro, payments and devices
  | 'customers.manage' // give or end Pro, auto-renewal, sign out everywhere
  | 'customers.admin' // delete an account, export its data
  | 'payments.view' // orders, income, subscriptions
  | 'training.edit' // an exercise's level, injury tags and start ratios (owner only)
  | 'finance.manage' // the Analytics settings: tax status, VAT, fees, App Store prices (owner only)
  | 'settings.manage' // the app's switches and values (owner only)
  | 'coach.instructions' // the founder's coach instructions (owner only; Legal 16 §5)
  | 'promo.manage' // promo codes: make, switch off, see who used them
  | 'community.manage' // leaderboards: held results, participants
  | 'system.view'; // background jobs and failed payment notifications

/** Roles are fixed sets (plan/44 D4). Later phases add their permissions here. */
export const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  owner: ['dashboard.usage', 'dashboard.money', 'staff.view', 'staff.manage', 'audit.view', 'content.view', 'content.edit', 'customers.view', 'customers.manage', 'customers.admin', 'payments.view', 'training.edit', 'finance.manage', 'settings.manage', 'coach.instructions', 'promo.manage', 'community.manage', 'system.view'],
  admin: ['dashboard.usage', 'dashboard.money', 'staff.view', 'audit.view', 'content.view', 'content.edit', 'customers.view', 'customers.manage', 'customers.admin', 'payments.view', 'promo.manage', 'community.manage', 'system.view'],
  content: ['dashboard.usage', 'content.view', 'content.edit'],
  support: ['dashboard.usage', 'customers.view', 'customers.manage', 'payments.view', 'promo.manage', 'community.manage'],
  viewer: ['dashboard.usage', 'dashboard.money', 'content.view', 'payments.view'],
};

/** Error codes only /v1/admin/* answers with, next to api.ts's ApiErrorCode. */
export type AdminErrorCode =
  | 'forbidden' // 403: signed in, but the role lacks the permission (details.permission)
  | 'conflict' // 409: details.reason, a ConflictReason
  | 'invalid_text' // 400: an exercise's text broke a rule (details.problems: TextProblem[])
  | 'invalid_video' // 400: an uploaded video can't be used (details.problem: VideoProblem)
  | 'invalid_media' // 400: a gallery file can't be used (details.problem: MediaProblem, details.index: its place in the list)
  | 'invalid_training' // 400: training data broke a rule (details.problems: TrainingProblem[])
  | 'mfa_required' // 403: the session hasn't passed the authenticator step (details.mfa: 'setup' | 'code')
  | 'texts_required'; // 403: member data waits for the current staff notice or undertaking (details.step: 'notice' | 'undertaking')

export type ConflictReason =
  | 'self' // nobody changes their own role or switches themself off
  | 'setup_closed' // MFA set-up: the window has passed; an owner's reset reopens it
  | 'last_owner' // one active owner must remain
  | 'exists' // the email is already a member
  | 'no_draft' // publish or discard without a saved draft
  | 'not_manual' // only Pro we gave can be ended here; a paid period ends by refund
  | 'ended' // that Pro period is already over
  | 'no_subscription' // auto-renewal switch without a live subscription
  | 'email_mismatch' // delete: the typed email is not the account's
  | 'unsafe' // training data: the plan check found a problem (details.check: PlanCheck)
  | 'unchanged' // training data: nothing differs from what is live
  | 'enrolled' // authenticator set-up while one is already set up
  | 'name_taken' // campaigns: an active campaign already has this name (also on switching one back on)
  | 'word_taken'; // campaigns: a code already reads as this word (O reads as 0, I and L as 1)

// ───────────────────────────── session ─────────────────────────────

/** POST /v1/admin/session/code. Always answers sent: an unknown email gets no code and no hint. */
export interface AdminCodeRequest {
  email: string;
}
export interface AdminCodeResponse {
  sent: true;
  resendAfterSec: number;
}

/** POST /v1/admin/session/verify. 400 invalid_code for a wrong code and for an email that may not sign in. */
export interface AdminVerifyRequest {
  email: string;
  code: string; // 6 digits
}
export interface AdminMe {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  permissions: Permission[];
  /** ok: this session may work. setup: the role needs an authenticator app and none is set up. code: the app's code is due. */
  mfa: MfaState;
  mfaEnrolled: boolean;
  /**
   * The newest change to an AI budget value in the last 7 days (plan/62 §12, the AI budget threat model): the panel
   * shows it as a banner to staff who can read the audit log. Null when there was none.
   */
  aiBudgetChange?: AiBudgetChange | null;
  /**
   * The version of the staff privacy notice this member last confirmed (Legal 49 §3), from their newest
   * `staff.notice_seen` audit row; null before the first. The panel shows the notice once while it differs from its own.
   */
  noticeSeen?: string | null;
  /**
   * The version of the staff confidentiality undertaking this member last accepted (Legal 62 Part A), from their newest
   * `staff.undertaking_accepted` audit row; null before the first. The panel asks for it while it differs from its own.
   */
  undertakingAccepted?: string | null;
}

/** POST /v1/admin/me/notice: the member read the staff privacy notice of this version (a date, YYYY-MM-DD). */
export interface AdminNoticeRequest {
  version: string;
}

/** POST /v1/admin/me/undertaking: the member accepts the confidentiality undertaking of this version. */
export interface AdminUndertakingRequest {
  version: string;
  accepted: true;
}

/** One change to an AI budget setting, from its `ai.budget.set` audit row. */
export interface AiBudgetChange {
  at: string;
  by: string;
  name: string;
  before: string | null;
  after: string | null;
}

/** The settings that bound AI spend: the plans' cents, the daily stop and the new-account pool (plan/62 §12). */
export const AI_BUDGET_SETTINGS = ['AI_CENTS_MONTHLY', 'AI_CENTS_HALF_YEAR', 'AI_CENTS_YEARLY', 'AI_CENTS_TRIAL', 'AI_CENTS_OPEN', 'AI_DAILY_STOP_CENTS', 'AI_DAILY_STOP_NEW_CENTS', 'AI_NEW_ACCOUNT_DAYS'] as const;
export type MfaState = 'ok' | 'setup' | 'code';
/**
 * Roles that must use an authenticator app (plan/44 D3); the others may. Every role: an editor publishes
 * to every phone and a viewer sees the income, so an email code alone opens too much for any of them.
 */
export const MFA_ROLES: readonly StaffRole[] = ['owner', 'admin', 'content', 'support', 'viewer'];
export interface AdminSessionResponse {
  sessionToken: string; // "gba_…": kept only in the panel's httpOnly cookie
  expiresAt: string;
  me: AdminMe;
}

/**
 * The current staff privacy notice (Legal 49 §3) and confidentiality undertaking (Legal 62 Part A). Routes that show or
 * change member data answer 403 texts_required until the member has confirmed these versions or later, so the rule
 * holds outside the panel too. The panel's own copies (admin/src/features) change together with these.
 */
export const STAFF_NOTICE_VERSION = '2026-12-18';
export const STAFF_UNDERTAKING_VERSION = '2026-12-12';

// GET /v1/admin/me → AdminMe.  POST /v1/admin/session/sign-out → { signedOut: true }.
// POST /v1/admin/me/notice AdminNoticeRequest → { version }: records `staff.notice_seen` once per version.
// Until AdminMe.mfa is 'ok', every other route answers 403 mfa_required; these four work.

/**
 * POST /v1/admin/mfa/setup: a new secret for the member's app. 409 conflict 'enrolled' when one is set up; 'setup_closed' when
 * the set-up window has passed (an owner's reset reopens it for 24 hours).
 */
export interface MfaSetupResponse {
  secret: string; // base32, for typing in by hand
  uri: string; // otpauth://totp/…, for the QR code
}
/** POST /v1/admin/mfa/enable: the app's first code proves it has the secret. 400 invalid_code. */
export interface MfaEnableRequest {
  code: string; // 6 digits
}
export interface MfaEnableResponse {
  recoveryCodes: string[]; // 10 codes "XXXXX-XXXXX", each works once; shown only now
  me: AdminMe;
}
/** POST /v1/admin/mfa/verify: the app's code, or one recovery code. 400 invalid_code. → AdminMe */
export interface MfaVerifyRequest {
  code: string;
}

// ───────────────────────────── dashboard ─────────────────────────────

/** GET /v1/admin/dashboard. `money` only with dashboard.money. Amounts are tetri (2999 = 29.99 ₾). */
/** One day of the dashboard's charts: counts only. */
export interface DashboardDay {
  day: string; // YYYY-MM-DD
  installs: number; // phones that opened the app for the first time
  onboarded: number;
  workouts: number;
  accounts: number;
}

export interface AdminDashboard {
  installs: {
    total: number;
    active1d: number;
    active7d: number;
    active30d: number;
    new7d: number;
    ios30d: number;
    android30d: number;
    versions: { version: string; installs: number }[]; // the 5 most used in the last 30 days
  };
  activity: {
    onboarded7d: number;
    workouts7d: number;
    workouts30d: number;
    /** Installs that finished onboarding in the last 14 days: the free days are counted on the phone. */
    inFreeDays: number;
  };
  accounts: { total: number; new7d: number };
  /** The last 30 days in Tbilisi time, oldest first, today included; a day with nothing has zeros. */
  days: DashboardDay[];
  money?: {
    /** Members and plans leave out test purchases; `test` counts accounts with a live one apart. */
    pro: { members: number; monthly: number; halfYear: number; yearly: number; given: number; test: number };
    /** `months`: the last 12 Tbilisi months, oldest first, live orders only (paid minus refunded is the income). */
    income: { monthMinor: number; monthOrders: number; testMonthMinor: number; months: { month: string; paidMinor: number; refundedMinor: number; payments: number }[] };
    subscriptions: { renewing: number; canceled: number; due7d: number; failing: number; test: number };
  };
}

// ───────────────────────────── staff ─────────────────────────────

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  status: StaffStatus;
  inviteExpiresAt: string | null; // while invited
  lastSignInAt: string | null;
  createdAt: string;
  sessions: number; // open right now
  mfa: boolean; // has an authenticator app set up
  mfaSetupUntil: string | null; // no app yet: setting one up is open until then; past it, an owner's reset reopens it
}

/** GET /v1/admin/staff (staff.view) */
export interface StaffListResponse {
  staff: StaffMember[];
}

/** POST /v1/admin/staff/invite (staff.manage). Renews an unused invitation; 409 conflict 'exists' for a member. */
export interface StaffInviteRequest {
  email: string;
  name: string; // 1–80 characters
  role: StaffRole;
}

/** POST /v1/admin/staff/role (staff.manage). 409 conflict 'self' | 'last_owner'. */
export interface StaffRoleRequest {
  staffId: string;
  role: StaffRole;
}

/** POST /v1/admin/staff/active (staff.manage). Off ends the member's sessions at once. */
export interface StaffActiveRequest {
  staffId: string;
  active: boolean;
}

/** POST /v1/admin/staff/mfa-reset (staff.manage): clears a lost authenticator and ends the member's sessions. 409 'self'. */
export interface StaffMfaResetRequest {
  staffId: string;
}

// Each of the four answers StaffListResponse: the list after the change.

// ───────────────────────────── activity log ─────────────────────────────

export interface AuditEntry {
  id: number;
  at: string;
  staff: { id: string; name: string; email: string };
  action: string; // e.g. "staff.invite"
  targetType: string | null;
  targetId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  note: string | null;
}

/**
 * GET /v1/admin/audit?limit=&before=&staffId=&action= (audit.view). Newest first. `action` is a
 * prefix ("staff." lists every staff action). `nextBefore` pages back; null at the end.
 */
export interface AuditListResponse {
  entries: AuditEntry[];
  nextBefore: number | null;
}

// ───────────────────────────── exercises (plan/44 phase 2) ─────────────────────────────

/** An exercise's words: the same shape the app downloads (api.ts ExerciseText). */
export interface ExerciseText {
  name: { ka: string; en: string; ru?: string };
  cues: { ka: string[]; en: string[]; ru?: string[] };
  mistakes: { ka: string[]; en: string[]; ru?: string[] };
}

export type TextLocale = 'ka' | 'en' | 'ru';
export const TEXT_LOCALES: readonly TextLocale[] = ['ka', 'en', 'ru'];
export type TextField = 'name' | 'cues' | 'mistakes';

/** A name: 1–80 characters, required in ka and en. A list: up to 8 lines of 1–240 characters. */
export const TEXT_LIMITS = { name: 80, lines: 8, line: 240 } as const;

/** One broken rule of a text, by field and language. */
export interface TextProblem {
  field: TextField;
  locale: TextLocale;
  rule: 'required' | 'too_long' | 'too_many';
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * The one check of a text, used by the panel's form, the api's routes and the app's download, so a
 * text the panel accepted is always one the app can show. It normalises (trims, collapses spaces,
 * drops empty lines and empty Russian) and lists every broken rule. `text` is null when the value
 * isn't a text object at all.
 */
export function parseExerciseText(value: unknown): { text: ExerciseText | null; problems: TextProblem[] } {
  const none = { text: null, problems: [] };
  if (!isObject(value)) return none;
  const { name: names, cues, mistakes } = value;
  if (!isObject(names) || !isObject(cues) || !isObject(mistakes)) return none;
  const lists = { cues, mistakes };
  const problems: TextProblem[] = [];
  const text: ExerciseText = { name: { ka: '', en: '' }, cues: { ka: [], en: [] }, mistakes: { ka: [], en: [] } };

  for (const locale of TEXT_LOCALES) {
    const raw = names[locale];
    if (raw !== undefined && typeof raw !== 'string') return none;
    const name = tidy(raw ?? '');
    if (name.length > TEXT_LIMITS.name) problems.push({ field: 'name', locale, rule: 'too_long' });
    if (locale === 'ru') {
      if (name) text.name.ru = name;
    } else {
      if (!name) problems.push({ field: 'name', locale, rule: 'required' });
      text.name[locale] = name;
    }

    for (const field of ['cues', 'mistakes'] as const) {
      const list = lists[field][locale];
      if (list !== undefined && (!Array.isArray(list) || list.some((l) => typeof l !== 'string'))) return none;
      const lines = ((list ?? []) as string[]).map(tidy).filter(Boolean);
      if (lines.length > TEXT_LIMITS.lines) problems.push({ field, locale, rule: 'too_many' });
      if (lines.some((l) => l.length > TEXT_LIMITS.line)) problems.push({ field, locale, rule: 'too_long' });
      if (locale === 'ru') {
        if (lines.length) text[field].ru = lines;
      } else {
        text[field][locale] = lines;
      }
    }
  }
  return { text, problems };
}

/** A stored text in the contract's shape; null for anything unreadable or breaking a rule. */
export function readExerciseText(value: unknown): ExerciseText | null {
  const { text, problems } = parseExerciseText(value);
  return text && problems.length === 0 ? text : null;
}

/** One row of the exercise list: only what the list shows, never the whole text. */
export interface AdminExerciseRow {
  id: string;
  /** As the app shows it now: the published edit's name, or the built-in one. */
  name: ExerciseText['name'];
  pattern: string;
  level: number;
  loadType: string;
  active: boolean;
  edited: boolean;
  draft: { by: string; at: string } | null;
  /** Russian covers everything English has (russianComplete). */
  russian: boolean;
  /** Its gallery's cover (the first file: a video's poster frame or the photo), under `mediaBaseUrl`; null when it has none. */
  poster: string | null;
  /** How many videos and photos its gallery has. */
  media: number;
}

export type ExerciseListFilter = 'all' | 'draft' | 'edited' | 'ru' | 'novideo' | 'off';
export const EXERCISE_LIST_FILTERS: readonly ExerciseListFilter[] = ['all', 'draft', 'edited', 'ru', 'novideo', 'off'];
export const EXERCISE_PAGE_SIZE = 50;

/**
 * GET /v1/admin/exercises?q=&filter=&pattern=&level=&page= (content.view): one page of the list,
 * filtered and searched on the server. `q` matches a name in any language or the id. `counts` gives
 * each filter's size under the same search, type and level, so the filter can show them; `patterns`
 * are the movement types the catalog has; `drafts` counts every draft, for "publish all".
 */
export interface AdminExercisesResponse {
  exercises: AdminExerciseRow[];
  total: number; // rows that match, on all pages
  page: number;
  pageSize: number;
  counts: Record<ExerciseListFilter, number>;
  patterns: string[];
  drafts: number;
  textRevision: number;
  mediaBaseUrl: string;
}

/** GET /v1/admin/exercises/names (content.view): every exercise's id and name, for pickers and the video library. */
export interface ExerciseNamesResponse {
  exercises: { id: string; name: ExerciseText['name']; active: boolean }[];
}

/** Whether a text has every Russian part its English has. */
export function russianComplete(text: ExerciseText): boolean {
  return Boolean(text.name.ru) && (text.cues.en.length === 0 || Boolean(text.cues.ru?.length)) && (text.mistakes.en.length === 0 || Boolean(text.mistakes.ru?.length));
}

export interface ExerciseVersion {
  id: number;
  /** 'app': the built-in text the first edit replaced. */
  origin: 'app' | 'panel';
  revision: number | null;
  at: string;
  by: string | null;
  note: string | null;
  text: ExerciseText;
}

/** GET /v1/admin/exercise?id= (content.view); 404 for an unknown id. */
export interface AdminExercise {
  id: string;
  pattern: string;
  mechanic: string;
  level: number;
  loadType: string;
  unilateral: boolean;
  repLow: number;
  repHigh: number;
  restSec: number;
  active: boolean;
  primary: string[];
  secondary: string[];
  equipment: string[];
  base: ExerciseText; // the app's built-in text
  published: { text: ExerciseText; revision: number; at: string; by: string } | null;
  draft: { text: ExerciseText; at: string; by: string } | null;
  history: ExerciseVersion[]; // newest first
  videos: ExerciseVideo[];
  mediaBaseUrl: string; // a video's URL is `${mediaBaseUrl}/${videoPath}`
  /** Names of the muscles and equipment above, as the app shows them; an id without a name shows as it is. */
  names: { muscles: Record<string, { ka: string; en: string; ru?: string }>; equipment: Record<string, { ka: string; en: string; ru?: string }> };
}

/**
 * The four changes need content.edit and answer the exercise after the change (AdminExercise).
 *   POST /v1/admin/exercise/draft    { id, text }            400 invalid_text
 *   POST /v1/admin/exercise/discard  { id }                  409 conflict 'no_draft'
 *   POST /v1/admin/exercise/publish  { id, text?, note? }    with `text`: saved as the draft first
 *   POST /v1/admin/exercise/restore  { id, versionId }       the old version becomes the draft
 */
export interface ExerciseDraftRequest {
  id: string;
  text: ExerciseText;
}
export interface ExercisePublishRequest {
  id: string;
  text?: ExerciseText;
  note?: string; // up to 300 characters, for the history
}
export interface ExerciseRestoreRequest {
  id: string;
  versionId: number;
}

/** POST /v1/admin/exercises/publish (content.edit): every saved draft, as one revision. */
export interface ExercisePublishAllResponse {
  published: number;
}

// ───────────────────────────── videos (plan/44 phase 3) ─────────────────────────────

export type VideoShape = 'wide' | 'square' | 'portrait';
export const VIDEO_SHAPES: readonly VideoShape[] = ['wide', 'square', 'portrait'];
/** Width ÷ height of each shape: 16:9, 1:1 and 9:16. */
export const SHAPE_ASPECT: Record<VideoShape, number> = { wide: 16 / 9, square: 1, portrait: 9 / 16 };
export type LicenseStatus = 'licensed' | 'owned';
export const LICENSE_STATUSES: readonly LicenseStatus[] = ['licensed', 'owned'];

/** An MP4 up to 50 MB and 10 minutes, a JPEG poster up to 2 MB; the frame within 3 % of its shape. */
export const VIDEO_LIMITS = { videoBytes: 50 * 1024 * 1024, posterBytes: 2 * 1024 * 1024, minMs: 500, maxMs: 600_000, minSide: 120, maxSide: 4096, tolerance: 0.03 } as const;

/** The shape a frame of this size is, or null when it is none of the three (so it would be cropped or boxed). */
export function shapeOf(width: number, height: number): VideoShape | null {
  if (!(width > 0) || !(height > 0)) return null;
  const aspect = width / height;
  return VIDEO_SHAPES.find((s) => Math.abs(aspect / SHAPE_ASPECT[s] - 1) <= VIDEO_LIMITS.tolerance) ?? null;
}

export interface ExerciseVideo {
  id: string;
  exerciseId: string;
  shape: VideoShape;
  videoPath: string;
  posterPath: string;
  width: number;
  height: number;
  durationMs: number;
  sizeBytes: number;
  licenseStatus: LicenseStatus;
  licenseNote: string; // where the licence is written down
  uploadedBy: string;
  createdAt: string;
}

/**
 * Uploading a video (content.edit), three steps, so a big file never passes through our server:
 *   1. POST /v1/admin/media/upload-url { exerciseId, sizeBytes, posterBytes } → MediaUploadResponse
 *   2. the browser PUTs the MP4 and its poster JPEG to the two links (they work once, for 2 hours)
 *   3. POST /v1/admin/media/confirm (MediaConfirmRequest) → MediaListResponse for that exercise
 * Step 3 checks that both files arrived and are what they claim, then makes them the exercise's video
 * of that shape; the files of the video it replaces are deleted. 400 invalid_video names what is wrong.
 */
export interface MediaUploadResponse {
  video: { path: string; url: string };
  poster: { path: string; url: string };
}
export interface MediaConfirmRequest {
  exerciseId: string;
  videoPath: string;
  posterPath: string;
  width: number;
  height: number;
  durationMs: number;
  licenseStatus: LicenseStatus;
  licenseNote: string; // 3–300 characters
}
export type VideoProblem = 'not_uploaded' | 'not_mp4' | 'not_jpeg' | 'too_big' | 'bad_shape' | 'bad_length';

/** POST /v1/admin/media/remove { exerciseId, shape } (content.edit) → MediaListResponse for that exercise. */
export interface MediaListResponse {
  videos: ExerciseVideo[];
  mediaBaseUrl: string;
}

/** GET /v1/admin/media (content.view): every video, newest first, and how many exercises have each shape. */
export interface MediaLibraryResponse extends MediaListResponse {
  coverage: { exercises: number; withAny: number; wide: number; square: number; portrait: number };
}

// ───────────────────────────── customers (plan/44 phase 1) ─────────────────────────────

export type CustomerFilter = 'all' | 'pro' | 'free' | 'renewing' | 'failing' | 'no_profile';
export const CUSTOMER_FILTERS: readonly CustomerFilter[] = ['all', 'pro', 'free', 'renewing', 'failing', 'no_profile'];
export type ProPlanName = 'monthly' | 'half_year' | 'yearly';
/** 'test': a test purchase from the app (no payment); never counted as a member or a sale, and staff can end it. */
export type ProSourceName = 'apple' | 'web' | 'manual' | 'promo' | 'test';
/** Plans an account's Pro period can have: a promo code's may be lifetime (endsAt 9999-12-31). */
export type AccountProPlanName = ProPlanName | 'lifetime';

export interface CustomerRow {
  id: string;
  email: string;
  /** null until the account has a profile (signed up, never finished). */
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  createdAt: string | null;
  pro: { until: string; plan: AccountProPlanName; source: ProSourceName } | null;
  subscription: 'active' | 'canceled' | null;
  failedAttempts: number;
  devices: number;
}

/** GET /v1/admin/customers?q=&filter=&page= (customers.view). 25 a page, newest accounts first. */
export interface CustomersResponse {
  customers: CustomerRow[];
  total: number;
  page: number; // from 1
  pageSize: number;
}

export interface CustomerProPeriod {
  id: string;
  source: ProSourceName;
  plan: AccountProPlanName;
  startsAt: string;
  endsAt: string;
  willRenew: boolean;
  revokedAt: string | null;
  note: string | null; // the reason, for Pro we gave
}

export interface CustomerOrder {
  id: string;
  plan: ProPlanName;
  kind: 'initial' | 'renewal';
  amountMinor: number;
  reversedMinor: number;
  status: 'created' | 'approved' | 'declined' | 'expired' | 'reversed';
  test: boolean;
  createdAt: string;
  approvedAt: string | null;
}

/**
 * GET /v1/admin/customer?id= (customers.view); 404 for an unknown id. Opening it is logged. Never the
 * backup's contents, a card token or more of the card than its last 4 digits.
 */
export interface Customer {
  id: string;
  email: string;
  profile: { firstName: string; lastName: string; phone: string; termsVersion: string; termsAcceptedAt: string; createdAt: string } | null;
  pro: CustomerProPeriod[]; // newest first, ended and revoked ones too
  subscription: {
    status: 'active' | 'canceled' | 'ended';
    plan: ProPlanName;
    test: boolean;
    endsAt: string;
    nextChargeAt: string | null;
    failedAttempts: number;
    cardLast4: string | null;
    endedReason: 'canceled' | 'failed' | 'refunded' | null;
    createdAt: string;
  } | null;
  orders: CustomerOrder[];
  devices: { platform: 'ios' | 'android'; appVersion: string | null; lastSeenAt: string; linkedAt: string }[];
  backup: { updatedAt: string; workouts: number; sizeBytes: number } | null;
  webSessions: number;
}

/**
 * The changes answer the customer after the change (Customer). `note` is the reason, 3–300 characters,
 * kept in the activity log.
 *   POST /v1/admin/customer/grant-pro   { userId, days (1–366), note }   customers.manage
 *   POST /v1/admin/customer/revoke-pro  { userId, entitlementId, note }  customers.manage; 409 not_manual | ended
 *   POST /v1/admin/customer/renew       { userId, renew }                customers.manage; 409 no_subscription
 *   POST /v1/admin/customer/sign-out    { userId }                       customers.manage
 *   POST /v1/admin/customer/delete      { userId, confirmEmail, note }   customers.admin; answers { deleted: true }; 409 email_mismatch
 *   GET  /v1/admin/customer/export?id=                                   customers.admin; everything we hold, as json
 */
export interface GrantProRequest {
  userId: string;
  days: number;
  note: string;
}
export interface RevokeProRequest {
  userId: string;
  entitlementId: string;
  note: string;
}
export interface DeleteCustomerRequest {
  userId: string;
  /** The account's email typed again (trimmed, any case). */
  confirmEmail: string;
  note: string;
}

// ───────────────────────────── payments ─────────────────────────────

export interface AdminOrder extends CustomerOrder {
  userId: string | null; // null once the account was deleted
  email: string | null; // null too for a role without customers.view (security review L6)
}

/**
 * GET /v1/admin/orders?status=&test=&month=&before= (payments.view). Newest first, 50 a page;
 * `month` (YYYY-MM) answers every order approved in that Tbilisi month instead, for the accountant.
 */
export interface OrdersResponse {
  orders: AdminOrder[];
  nextBefore: string | null;
}

/** GET /v1/admin/income (payments.view): the last 12 Tbilisi months, live orders only, newest first. */
export interface IncomeResponse {
  months: { month: string; paidMinor: number; refundedMinor: number; payments: number }[]; // month: YYYY-MM
}

export type SubscriptionFilter = 'all' | 'due' | 'failing' | 'canceled';
export const SUBSCRIPTION_FILTERS: readonly SubscriptionFilter[] = ['all', 'due', 'failing', 'canceled'];

/** GET /v1/admin/subscriptions?filter=&test= (payments.view): subscriptions that have not ended. */
export interface SubscriptionsResponse {
  subscriptions: {
    userId: string;
    /** null for a role without customers.view (security review L6). */
    email: string | null;
    plan: ProPlanName;
    status: 'active' | 'canceled';
    endsAt: string;
    nextChargeAt: string | null;
    failedAttempts: number;
    cardLast4: string | null;
  }[];
}

// ───────────────────────────── the rest of the text (plan/44 phase 4) ─────────────────────────────

/** Warm-ups and stretches, equipment, muscles, and the muscle groups of Muscle Focus. */
export type ContentKind = 'mobility' | 'equipment' | 'muscle' | 'muscle_group';
export const CONTENT_KINDS: readonly ContentKind[] = ['mobility', 'equipment', 'muscle', 'muscle_group'];
/** Only warm-ups and stretches have how-to steps; the rest is a name. */
export const CONTENT_HAS_CUES: Record<ContentKind, boolean> = { mobility: true, equipment: false, muscle: false, muscle_group: false };

export interface ContentText {
  name: { ka: string; en: string; ru?: string };
  cues?: { ka: string[]; en: string[]; ru?: string[] };
}

/** The check of an item's words for its kind: the exercise rules (parseExerciseText), without mistakes, and without steps where the kind has none. */
export function parseContentText(kind: ContentKind, value: unknown): { text: ContentText | null; problems: TextProblem[] } {
  if (!isObject(value)) return { text: null, problems: [] };
  const empty = { ka: [], en: [] };
  const { text, problems } = parseExerciseText({ name: value.name, cues: CONTENT_HAS_CUES[kind] ? value.cues : empty, mistakes: empty });
  if (!text) return { text: null, problems: [] };
  return { text: CONTENT_HAS_CUES[kind] ? { name: text.name, cues: text.cues } : { name: text.name }, problems };
}

export const readContentText = (kind: ContentKind, value: unknown): ContentText | null => {
  const { text, problems } = parseContentText(kind, value);
  return text && problems.length === 0 ? text : null;
};

export interface AdminContentRow {
  id: string;
  meta: Record<string, unknown>; // a warm-up's { type, seconds, perSide }, an equipment item's { category }
  text: ContentText; // as the app shows it now
  edited: boolean;
  active: boolean;
  /** Its gallery (warm-ups, stretches and equipment): how many files, and the cover under `mediaBaseUrl`. */
  media: number;
  cover: string | null;
}

/** GET /v1/admin/content?kind= (content.view) */
export interface AdminContentResponse {
  kind: ContentKind;
  items: AdminContentRow[];
  mediaBaseUrl: string;
}

export interface ContentVersion {
  id: number;
  origin: 'app' | 'panel';
  at: string;
  by: string | null;
  note: string | null;
  text: ContentText;
}

/**
 * GET /v1/admin/content/item?kind=&id= (content.view). The two changes need content.edit and answer
 * the item after the change. These texts are short, so there are no drafts: publishing is one step.
 *   POST /v1/admin/content/publish  { kind, id, text, note? }   400 invalid_text
 *   POST /v1/admin/content/restore  { kind, id, versionId }     publishes that version again
 */
export interface AdminContentItem {
  kind: ContentKind;
  id: string;
  meta: Record<string, unknown>;
  active: boolean;
  base: ContentText;
  published: { text: ContentText; revision: number; at: string; by: string } | null;
  history: ContentVersion[];
}

// ───────────────────────────── training data (plan/44 phase 4) ─────────────────────────────

export type Limitation = 'shoulder' | 'lower_back' | 'knee' | 'wrist';
export const LIMITATIONS: readonly Limitation[] = ['shoulder', 'lower_back', 'knee', 'wrist'];

/** What decides who is given an exercise and how heavy it starts. Everything else about it is fixed in the app. */
export interface ExerciseTraining {
  level: number; // 1–4: the lowest experience level that gets it
  contraindications: Limitation[]; // injuries it is unsafe for
  startRatio: { male: number; female: number }; // × body weight
}

/**
 * A start ratio may move between a quarter of the built-in value and a quarter above it, never
 * further: the built-in ratios are set low on purpose (RULES.md, start weight), and a start that is
 * too heavy is the risky direction. An exercise without a start weight (ratio 0) keeps 0.
 */
export const RATIO_RANGE = { min: 0.25, max: 1.25 } as const;

export type TrainingProblem =
  | 'level' // not 1–4
  | 'contraindications' // not a list of the four injury tags
  | 'ratio_fixed' // this exercise has no start weight
  | 'ratio_range'; // outside RATIO_RANGE of the built-in ratio

/** Checks a training object against the built-in one. `training` is null when the value isn't one at all. */
export function parseTraining(value: unknown, base: ExerciseTraining): { training: ExerciseTraining | null; problems: TrainingProblem[] } {
  const none = { training: null, problems: [] };
  if (!isObject(value) || !isObject(value.startRatio) || !Array.isArray(value.contraindications)) return none;
  const { level } = value;
  const { male, female } = value.startRatio;
  if (typeof level !== 'number' || typeof male !== 'number' || typeof female !== 'number') return none;
  const ratio = { male, female };
  const problems: TrainingProblem[] = [];
  if (!Number.isInteger(level) || level < 1 || level > 4) problems.push('level');
  const tags = [...new Set(value.contraindications)];
  if (tags.some((t) => !(LIMITATIONS as readonly unknown[]).includes(t))) problems.push('contraindications');
  const startRatio = { male: 0, female: 0 };
  for (const who of ['male', 'female'] as const) {
    const built = base.startRatio[who];
    const v = Math.round(ratio[who] * 1000) / 1000;
    startRatio[who] = v;
    if (built === 0 ? v !== 0 : !Number.isFinite(v)) {
      if (!problems.includes(built === 0 ? 'ratio_fixed' : 'ratio_range')) problems.push(built === 0 ? 'ratio_fixed' : 'ratio_range');
    } else if (built > 0 && (v < built * RATIO_RANGE.min - 1e-9 || v > built * RATIO_RANGE.max + 1e-9)) {
      if (!problems.includes('ratio_range')) problems.push('ratio_range');
    }
  }
  return { training: { level, contraindications: LIMITATIONS.filter((l) => tags.includes(l)), startRatio }, problems };
}

export const sameTraining = (a: ExerciseTraining, b: ExerciseTraining) =>
  a.level === b.level && a.contraindications.join() === b.contraindications.join() && a.startRatio.male === b.startRatio.male && a.startRatio.female === b.startRatio.female;

/** One thing a change breaks, and the sample person it breaks it for (catalogCheck.ts). */
export interface PlanProblem {
  kind: 'no_plan' | 'over_time' | 'too_few' | 'muscle_lost' | 'unsafe';
  group?: string; // muscle_lost: chest, back, delts, quads, hamstrings, glutes
  exerciseId?: string; // unsafe
  preset: string; // commercial_gym, small_gym, home_gym, bodyweight, park
  level: number;
  days: number;
  minutes: string; // the session length band, e.g. 45-60
  limitations: Limitation[];
}

/** The plan check's answer: sample plans built, how many the change alters, and what it breaks (at most 12). */
export interface PlanCheck {
  cases: number;
  changedPlans: number;
  problems: PlanProblem[];
}

export interface TrainingVersion {
  id: number;
  origin: 'app' | 'panel';
  at: string;
  by: string | null;
  source: string | null;
  data: ExerciseTraining;
}

/**
 * GET /v1/admin/exercise/training?id= (content.view). Changing it is the owner's alone (training.edit):
 *   POST /v1/admin/exercise/training/check    { id, training }          → { check: PlanCheck }
 *   POST /v1/admin/exercise/training/publish  { id, training, source }  → AdminExerciseTraining
 * Publish runs the same check again and refuses with 409 conflict 'unsafe' (details.check) when it
 * finds a problem, 'unchanged' when nothing differs; `source` (10–500 characters) says what the
 * change rests on. 400 invalid_training lists broken rules in details.problems.
 */
export interface AdminExerciseTraining {
  base: ExerciseTraining; // built into the app
  current: ExerciseTraining; // what is live: the published change, or the built-in values
  published: { data: ExerciseTraining; revision: number; at: string; by: string; source: string } | null;
  history: TrainingVersion[];
}

// ───────────────────────────── galleries (founder, 25 Nov) ─────────────────────────────

/**
 * Any number of videos and photos per item, in the order the app shows them (the first is the cover).
 * Exercises and warm-ups/stretches take both; equipment takes photos only; muscles have none.
 */
export type GalleryKind = 'exercise' | 'mobility' | 'equipment';
export const GALLERY_KINDS: readonly GalleryKind[] = ['exercise', 'mobility', 'equipment'];
export const GALLERY_VIDEOS: Record<GalleryKind, boolean> = { exercise: true, mobility: true, equipment: false };
export type MediaType = 'video' | 'image';

export const GALLERY_LIMITS = {
  files: 30,
  videoBytes: 50 * 1024 * 1024,
  imageBytes: 10 * 1024 * 1024,
  posterBytes: 2 * 1024 * 1024,
  minSide: 120,
  maxSide: 8192,
  minMs: 500,
  maxMs: 600_000,
} as const;

/** What may be uploaded, by content type, and the file ending it is stored under. A video is an MP4 with a JPEG poster frame. */
export const MEDIA_TYPES = { 'video/mp4': 'mp4', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
export type MediaContentType = keyof typeof MEDIA_TYPES;

export type MediaProblem =
  | 'not_uploaded' // the file isn't in storage
  | 'wrong_type' // not an MP4 (video), or not a JPEG, PNG or WebP (photo), judged by its content, not its name
  | 'too_big'
  | 'bad_size' // a side under 120 or over 8192 pixels
  | 'bad_length' // a video under half a second or over 10 minutes
  | 'too_many' // more than 30 files
  | 'no_videos' // a video for an item that takes photos only
  | 'bad_path'; // a path that isn't one of this item's upload links

export interface GalleryFile {
  id: string;
  type: MediaType;
  path: string; // under mediaBaseUrl
  poster: string | null; // a video's poster frame
  width: number;
  height: number;
  durationMs: number | null;
  sizeBytes: number;
  licenseStatus: LicenseStatus;
  licenseNote: string;
  uploadedBy: string;
  createdAt: string;
  /** How Today's tall card crops a video (spec 47b.3); null on a photo, or centred when unset. */
  focusX: number | null;
  cardFit: CardFit | null;
  /** Who a video shows (plan/65 §7); null on a photo, and on a video from before the choice. */
  person: MediaPerson | null;
}

/** A video's man or woman version: the app plays the one matching the member, else the other (plan/65 §7). */
export type MediaPerson = 'man' | 'woman';
export const MEDIA_PERSONS: readonly MediaPerson[] = ['man', 'woman'];

/** 'cover' crops to the tall card at focusX; 'wide' keeps the uncropped 16:9 card. */
export type CardFit = 'cover' | 'wide';
export const CARD_FITS: readonly CardFit[] = ['cover', 'wide'];

/** A video's card fit as a save sends it: a missing key leaves the stored value, null clears it. */
export interface GalleryFit {
  focusX?: number | null; // 0 left … 1 right, stored to 0.01
  cardFit?: CardFit | null;
  /** Video only; required on a new video, and a kept one may change it. */
  person?: MediaPerson;
}

/** GET /v1/admin/gallery?kind=&id= (content.view): one item's gallery, in order. */
export interface AdminGallery {
  kind: GalleryKind;
  id: string;
  files: GalleryFile[];
  mediaBaseUrl: string;
}

/**
 * POST /v1/admin/gallery/upload (content.edit) { kind, id, contentType, sizeBytes, posterBytes? }: one-time
 * links to put a file (and a video's poster frame) at paths the api chooses. Nothing is in the gallery
 * until it is saved.
 */
export interface GalleryUploadResponse {
  file: { path: string; url: string };
  poster: { path: string; url: string } | null;
}

/** A file uploaded through those links, described for the save. */
export interface NewGalleryFile extends GalleryFit {
  type: MediaType;
  path: string;
  poster?: string;
  width: number;
  height: number;
  durationMs?: number;
  licenseStatus: LicenseStatus;
  licenseNote: string;
}

/**
 * POST /v1/admin/gallery/save (content.edit) { kind, id, items: ({ id, focusX?, cardFit?, person? } | NewGalleryFile)[] }: the gallery
 * becomes exactly `items`, in that order; a file left out is deleted. Every new file is checked in
 * storage first (400 invalid_media with details.problem and details.index). Answers AdminGallery.
 */
export type GallerySaveItem = ({ id: string } & GalleryFit) | NewGalleryFile;

// ───────────────────────────── analytics: money (founder, 25 Nov) ─────────────────────────────

/**
 * How the business is taxed, for the estimate: none (not registered yet: no tax counted), small_business
 * (1 % of turnover), entrepreneur (20 % of profit), company (15 % of profit, when it is paid out).
 */
export type TaxRegime = 'none' | 'small_business' | 'entrepreneur' | 'company';
export const TAX_REGIMES: readonly TaxRegime[] = ['none', 'small_business', 'entrepreneur', 'company'];

export interface FinanceSettings {
  taxRegime: TaxRegime;
  vatRegistered: boolean;
  /** Flitt's fee per card payment, in percent. */
  flittFeePct: number;
  /** Apple's commission, in percent (15 in the Small Business Program, else 30). */
  appleCommissionPct: number;
  /** What the App Store charges per plan, in tetri, for the estimate; null: the website's price. */
  applePrices: { monthly: number | null; yearly: number | null; lifetime: number | null };
  updatedAt?: string;
  updatedBy?: string | null;
}

export type FinancePlatform = 'ios' | 'android' | 'none';

/** Sums for a span of days; money in tetri, live payments only (never test or sandbox). */
export interface FinanceSums {
  web: {
    byMonth: { month: string; paidMinor: number; refundedMinor: number; payments: number }[]; // month: YYYY-MM
    byPlan: { plan: string; paidMinor: number; refundedMinor: number; payments: number }[];
    byKind: { kind: string; paidMinor: number; refundedMinor: number; payments: number }[]; // initial | renewal
    /** By the phone the paying customer uses; 'none' paid on the website with no phone linked. */
    byPlatform: { platform: FinancePlatform; payers: number; paidMinor: number; refundedMinor: number; payments: number }[];
    payers: number;
  };
  apple: {
    byMonth: { month: string; purchases: number }[];
    byPlan: { plan: string; purchases: number }[];
  };
  /** Subscriptions running now (not tied to the span), for the monthly recurring income. */
  active: { web: Record<string, number>; apple: Record<string, number> };
}

/**
 * GET /v1/admin/finance?from=YYYY-MM-DD&to=YYYY-MM-DD (dashboard.money): the sums for [from, to) in
 * Tbilisi days (at most 3 years), the same for the span of equal length just before it, the settings
 * and the website's prices. The fee and tax arithmetic is the panel's (lib/finance.ts).
 * POST /v1/admin/finance/settings (finance.manage) FinanceSettings → FinanceSettings.
 */
export interface AdminFinance {
  from: string;
  to: string;
  current: FinanceSums;
  previous: FinanceSums;
  settings: FinanceSettings;
  /** The website's prices per plan, in tetri, and how many months each covers. */
  webPrices: { plan: string; months: number; priceMinor: number }[];
}

// ───────────────────────────── operations (plan/44 phase 5) ─────────────────────────────

/**
 * The switches and values the owner may change in the panel (D10). Each overrides the server's
 * environment value of the same name; clearing it goes back to that. Secrets are never on this list,
 * and the api refuses any other name.
 */
export type SettingKind = 'bool' | 'int' | 'version' | 'url' | 'email' | 'emails' | 'text';
export type SettingGroup = 'switches' | 'trial' | 'versions' | 'links' | 'payments' | 'coach';
export interface SettingSpec {
  name: string;
  group: SettingGroup;
  kind: SettingKind;
  /** The value when neither the panel nor the server sets it. */
  fallback: string;
  min?: number;
  max?: number;
  /** An 'emails' list that may instead be `*` alone, meaning every account. */
  everyone?: true;
}

export const APP_SETTINGS: readonly SettingSpec[] = [
  { name: 'PAYWALL_ENABLED', group: 'switches', kind: 'bool', fallback: 'false' },
  { name: 'WEB_PAYMENTS_ENABLED', group: 'switches', kind: 'bool', fallback: 'false' },
  { name: 'TEST_PURCHASES_ENABLED', group: 'switches', kind: 'bool', fallback: 'false' },
  { name: 'TEST_PURCHASE_TESTERS', group: 'payments', kind: 'emails', fallback: '', everyone: true },
  { name: 'ACCOUNTS_ENABLED', group: 'switches', kind: 'bool', fallback: 'true' },
  { name: 'PUSH_ENABLED', group: 'switches', kind: 'bool', fallback: 'true' },
  { name: 'LEADERBOARDS_ENABLED', group: 'switches', kind: 'bool', fallback: 'true' },
  { name: 'ALLOW_DEV_MEDIA', group: 'switches', kind: 'bool', fallback: 'false' },
  { name: 'AI_PLAN_ENABLED', group: 'switches', kind: 'bool', fallback: 'false' },
  { name: 'TRIAL_DAYS', group: 'trial', kind: 'int', fallback: '14', min: 1, max: 60 },
  { name: 'MIN_APP_VERSION_IOS', group: 'versions', kind: 'version', fallback: '1.0.0' },
  { name: 'MIN_APP_VERSION_ANDROID', group: 'versions', kind: 'version', fallback: '1.0.0' },
  { name: 'LATEST_APP_VERSION_IOS', group: 'versions', kind: 'version', fallback: '' },
  { name: 'LATEST_APP_VERSION_ANDROID', group: 'versions', kind: 'version', fallback: '' },
  { name: 'STORE_URL_IOS', group: 'links', kind: 'url', fallback: '' },
  { name: 'STORE_URL_ANDROID', group: 'links', kind: 'url', fallback: '' },
  { name: 'TERMS_URL', group: 'links', kind: 'url', fallback: '' },
  { name: 'PRIVACY_URL', group: 'links', kind: 'url', fallback: '' },
  { name: 'TERMS_VERSION', group: 'links', kind: 'text', fallback: '1' },
  { name: 'SUPPORT_EMAIL', group: 'links', kind: 'email', fallback: '' },
  { name: 'FLITT_TEST_EMAILS', group: 'payments', kind: 'emails', fallback: '', everyone: true },
  { name: 'COACH_ENABLED', group: 'switches', kind: 'bool', fallback: 'false' },
  // Apps below this coach protocol get "please update" instead of an answer (Legal 33 §4); 1 = from 9443991d on.
  { name: 'COACH_MIN_CLIENT', group: 'coach', kind: 'int', fallback: '0', min: 0, max: 1000 },
  { name: 'AI_CENTS_MONTHLY', group: 'coach', kind: 'int', fallback: '200', min: 0, max: 10000 },
  { name: 'AI_CENTS_HALF_YEAR', group: 'coach', kind: 'int', fallback: '150', min: 0, max: 10000 },
  { name: 'AI_CENTS_YEARLY', group: 'coach', kind: 'int', fallback: '100', min: 0, max: 10000 },
  { name: 'AI_CENTS_TRIAL', group: 'coach', kind: 'int', fallback: '25', min: 0, max: 10000 },
  { name: 'AI_CENTS_OPEN', group: 'coach', kind: 'int', fallback: '100', min: 0, max: 10000 },
  // max is settings.ts AI_STOP_CEILING_CENTS ($50): the panel can't set more.
  { name: 'AI_DAILY_STOP_CENTS', group: 'coach', kind: 'int', fallback: '2000', min: 0, max: 5000 },
  { name: 'AI_DAILY_STOP_NEW_CENTS', group: 'coach', kind: 'int', fallback: '100', min: 0, max: 5000 },
  { name: 'AI_NEW_ACCOUNT_DAYS', group: 'coach', kind: 'int', fallback: '7', min: 0, max: 90 },
  { name: 'COACH_TESTERS', group: 'coach', kind: 'emails', fallback: '' },
  { name: 'COACH_SOURCES_ENABLED', group: 'coach', kind: 'bool', fallback: 'false' },
];
export const APP_SETTING_NAMES: ReadonlySet<string> = new Set(APP_SETTINGS.map((s) => s.name));

const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

/** A typed value as stored, or null when it breaks the setting's rule. */
export function parseSetting(spec: SettingSpec, value: string): string | null {
  const v = value.trim();
  switch (spec.kind) {
    case 'bool':
      return v === 'true' || v === 'false' ? v : null;
    case 'int': {
      const n = Number(v);
      return Number.isInteger(n) && n >= (spec.min ?? 0) && n <= (spec.max ?? Number.MAX_SAFE_INTEGER) ? String(n) : null;
    }
    case 'version':
      return /^\d{1,3}\.\d{1,3}\.\d{1,4}$/.test(v) ? v : null;
    case 'url':
      try {
        const u = new URL(v);
        return u.protocol === 'https:' && v.length <= 500 ? u.toString() : null;
      } catch {
        return null;
      }
    case 'email':
      return EMAIL.test(v) && v.length <= 254 ? v.toLowerCase() : null;
    case 'emails': {
      const list = v.split(/[\s,]+/).filter(Boolean).map((e) => e.toLowerCase());
      if (spec.everyone && list.length === 1 && list[0] === '*') return '*';
      return list.length <= 50 && list.every((e) => EMAIL.test(e) && e.length <= 254) ? [...new Set(list)].join(',') : null;
    }
    case 'text':
      return v.length >= 1 && v.length <= 32 && /^[\w.-]+$/.test(v) ? v : null;
  }
}

export interface AdminSetting extends SettingSpec {
  /** The panel's value, or null when it sets none. */
  value: string | null;
  /** What the server uses now: the panel's value, else the server's environment, else the fallback. */
  effective: string;
  source: 'panel' | 'server' | 'default';
  updatedBy: string | null;
  updatedAt: string | null;
}

/** GET /v1/admin/settings (settings.manage); POST /v1/admin/settings { name, value: string | null } answers the same. */
export interface AdminSettingsResponse {
  settings: AdminSetting[];
  /** Seconds before every server instance uses a change. */
  appliesWithinSec: number;
}

export interface PromoCode {
  id: string;
  label: string | null;
  plan: 'monthly' | 'yearly' | 'lifetime';
  days: number | null; // null: lifetime
  uses: number;
  maxUses: number;
  until: string | null;
  active: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

/**
 * GET /v1/admin/promos (promo.manage). The changes answer the list again:
 *   POST /v1/admin/promos/create  { days: number | null, maxUses, label?, until? }  → also `code`, shown once
 *   POST /v1/admin/promos/active  { id, active }
 *   GET  /v1/admin/promos/uses?id=  → { uses: { at, expiresAt, platform, userId }[] }
 * Codes are redeemed on a phone, and only while the paywall is on (`paywallEnabled`).
 */
export interface PromoListResponse {
  promos: PromoCode[];
  paywallEnabled: boolean;
  code?: string;
}

export interface PromoUsesResponse {
  uses: { at: string; expiresAt: string | null; platform: string; userId: string | null }[];
}

// ───────────────────────────── Campaigns (plan/71, spec 77; promo.manage) ─────────────────────────────
// Every promo code belongs to a campaign. The codes made before campaigns sit in one pass campaign named
// "Before campaigns". The routes above (/v1/admin/promos*) keep working for the old screen and put a new code
// there.

/**
 * "Before campaigns" (the migration's fixed id). Only its name and note (`arrangement`) can change (spec 77 C2): an end
 * date there would stop every old code at once.
 */
export const BEFORE_CAMPAIGNS_ID = '00000000-0000-4000-8000-000000000071';

export type CampaignKind = 'pass' | 'discount';
/** Worked out by the server from `active` and the dates: not_started before startsAt, ended after endsAt. */
export type CampaignState = 'active' | 'not_started' | 'ended' | 'off';
/** The website's plans a discount may apply to. */
export type DiscountPlan = 'monthly' | 'half_year' | 'yearly';
export const DISCOUNT_PLANS: readonly DiscountPlan[] = ['monthly', 'half_year', 'yearly'];

/**
 * Codes only an owner or admin may make (the leader, 10 Dec): free Pro for anyone who has the code, with no limit on it.
 * Support gets 403 `forbidden` with `details.reason`; the first rule that applies is named.
 */
export type CodeNeedsAdmin = 'full_discount' | 'unlimited_uses' | 'long_pass';
/** The longest pass support may make, in days. */
export const SUPPORT_PASS_MAX_DAYS = 31;

/** Limits of the form (the server checks the same). */
export const CAMPAIGN_LIMITS = {
  name: 60,
  partner: 80,
  arrangement: 500,
  appleOffer: 120,
  /** A chosen word: 4–20 letters and digits, discounts only. */
  wordMin: 4,
  wordMax: 20,
  percentMin: 5,
  percentMax: 100,
  /** Uses of one code; a discount may also have no limit (`maxUses: null`), a pass may not. */
  maxUses: 100_000,
  /** A discount's "How many uses" starts here (the leader, 10 Dec). */
  defaultDiscountUses: 100,
} as const;

/** One row of the list. Figures are real counts; for a pass campaign the paid figures are null. */
export interface CampaignRow {
  id: string;
  name: string;
  partner: string | null;
  kind: CampaignKind;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  state: CampaignState;
  codes: number;
  /** Uses of all its codes. */
  uses: number;
  /** The sum of its codes' limits; null when any code has no limit. */
  maxUses: number | null;
  /** Discount: approved orders with its codes (refunded ones included). Null for a pass. */
  paidOrders: number | null;
  /** Discount: GEL received, refunds taken off. Null for a pass. */
  revenueGel: number | null;
  createdAt: string;
}

/**
 * GET /v1/admin/campaigns?q=&kind=&state=&cursor= → newest first, 25 a page, searched and filtered on the server.
 * `q` matches name or partner; `kind` pass|discount; `state` active|ended (ended = not_started, ended or off).
 * `nextCursor` goes back as `cursor` for the next page; null on the last one.
 */
export interface CampaignListResponse {
  campaigns: CampaignRow[];
  nextCursor: string | null;
  paywallEnabled: boolean;
}

/** A campaign's own fields (its page, Edit). */
export interface Campaign {
  id: string;
  name: string;
  kind: CampaignKind;
  partner: string | null;
  /** What was agreed: a note only, nothing is computed from it. */
  arrangement: string | null;
  /** Discount: the App Store offer's name and how many were issued, as a note. */
  appleOffer: string | null;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  state: CampaignState;
  createdAt: string;
  updatedAt: string;
}

/** What one code gives. A code's rule never changes after it is made; only `active` does. */
export type CodeRule =
  | { kind: 'pass'; days: number | null } // null: lifetime
  | {
    kind: 'discount';
    /** Exactly one of percent and priceGel. */
    percent: number | null;
    /** The price the member pays for the first period. */
    priceGel: number | null;
    plans: DiscountPlan[];
    /** Version 1 has first payment only; renewals charge the plan's price. */
    firstPaymentOnly: true;
  };

export interface CampaignCode {
  id: string;
  /** A chosen word, readable (as typed, in capitals). Null for a random code, which is never shown again. */
  word: string | null;
  rule: CodeRule;
  uses: number;
  maxUses: number | null;
  /** The code's own switch; the campaign's switch and dates stop all its codes as well. */
  active: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

/**
 * A new code's fields. Pass: `days` (7–3650, null = lifetime) and `maxUses` (1–100000, never null), random only.
 * Discount: `percent` (5–100, whole) or `priceGel` (below each chosen plan's price, at least Flitt's smallest
 * amount), `plans` (default all), `maxUses` (1–100000 or null for no limit) and an optional `word`.
 */
export type CodeInput =
  | { kind: 'pass'; days: number | null; maxUses: number }
  | { kind: 'discount'; percent?: number; priceGel?: number; plans?: DiscountPlan[]; maxUses: number | null; word?: string };

/**
 * POST /v1/admin/campaigns/create → CampaignCreateResponse: the campaign and its first code in one step. The code's
 * kind must be the campaign's. Dates are ISO times; empty = from now, no end.
 */
export interface CampaignCreateRequest {
  name: string;
  kind: CampaignKind;
  partner?: string;
  arrangement?: string;
  appleOffer?: string;
  startsAt?: string;
  endsAt?: string;
  code: CodeInput;
}

/** The new code's text: shown once for a random code; a word can be read again in its codes. */
export interface CampaignCreateResponse {
  campaign: Campaign;
  code: string;
}

/**
 * POST /v1/admin/campaigns/update { id, name?, partner?, arrangement?, appleOffer?, startsAt?, endsAt? } → { campaign }.
 * The kind never changes. A field sent as null or "" is cleared (name excepted). On "Before campaigns" any field but
 * name and arrangement is 400 `invalid_request` with `details.field`.
 * POST /v1/admin/campaigns/active { id, active } → { campaign }: off stops its codes at once; Pro already given stays.
 * GET  /v1/admin/campaigns/one?id= → { campaign }
 */
export interface CampaignResponse {
  campaign: Campaign;
}

/**
 * GET /v1/admin/campaigns/codes?id=<campaign> → { codes }, newest first.
 * POST /v1/admin/campaigns/codes/create { campaignId, code: CodeInput } → { codes, code }: `code` is the new code's text.
 * POST /v1/admin/campaigns/codes/active { id, active } → { codes }
 */
export interface CampaignCodesResponse {
  codes: CampaignCode[];
  code?: string;
}

/**
 * GET /v1/admin/campaigns/figures?id= → real numbers only; a figure the server can't give is absent, never 0.
 * `laterPaid` (pass): accounts that used a code and paid afterwards (website or App Store). Codes used on a phone
 * that was never signed in can't be followed, so it counts accounts only.
 * `usesByDay`: Tbilisi days with at least one use, oldest first.
 */
export interface CampaignFiguresResponse {
  uses: number;
  maxUses: number | null;
  codes: number;
  paidOrders?: number;
  revenueGel?: number;
  /** Discount: orders refunded after paying (counted in paidOrders too). */
  refunded?: number;
  /** Discount: the orders counted for partner pay, paid orders minus refunded ones (Legal 73 P1, agreement v0.2). */
  counted?: number;
  /** Discount: 100 % uses, which have no order. */
  freeUses?: number;
  laterPaid?: number;
  /** Discount: accounts whose subscription renewed at least once after the discounted payment. */
  renewed?: number;
  usesByDay: { day: string; uses: number }[];
}

/**
 * GET /v1/admin/campaigns/period?id=&from=&to= → a campaign's totals for Tbilisi days `from` to `to` (yyyy-mm-dd, both
 * included, at most a year), for the partner statement (Legal 73 P3, agreement v0.2 Schedule 2): totals only, never
 * single uses or orders. A use counts on its day, an order on the day it was paid. The paid figures are discount only.
 */
export interface CampaignPeriodResponse {
  from: string;
  to: string;
  uses: number;
  paidOrders?: number;
  refunded?: number;
  /** Paid orders minus refunded ones: what the partner's pay is counted on. */
  counted?: number;
  revenueGel?: number;
}

/** The longest period one statement may cover, in days (both ends included). */
export const CAMPAIGN_PERIOD_MAX_DAYS = 366;

/**
 * GET /v1/admin/campaigns/uses?id=&cursor= → newest first, 50 a page. No names or emails.
 * Pass: when, until when, kind of phone ('web' for a use on the website's account page). Discount: when, plan, amount
 * paid (0 for a 100 % use), refunded.
 */
export type CampaignUse =
  | { kind: 'pass'; at: string; expiresAt: string | null; platform: string }
  | { kind: 'discount'; at: string; plan: DiscountPlan; paidGel: number; refunded: boolean };

export interface CampaignUsesResponse {
  uses: CampaignUse[];
  nextCursor: string | null;
}

/**
 * POST /v1/admin/campaigns/preview { percent? | priceGel?, plans? } → what each chosen plan costs with that
 * discount, from the server's prices, before anything is made. `problem` says why a plan can't take it.
 */
export interface DiscountPreviewResponse {
  plans: {
    plan: DiscountPlan;
    listGel: number;
    /** The first payment; 0 with 100 % (one period free, no card, no renewal). */
    firstGel: number;
    months: number;
    problem: null | 'not_below_price' | 'below_minimum';
  }[];
  /** Flitt's smallest amount: a first payment between 0 and this is refused. */
  minimumGel: number;
}

export interface LeaderboardFlag {
  id: string;
  deviceId: string;
  pseudonym: string;
  city: string | null;
  exerciseId: string;
  exerciseName: { ka: string; en: string; ru?: string } | null;
  weight: number;
  reps: number;
  previousBest: number;
  achievedAt: string;
  createdAt: string;
}

export interface LeaderboardParticipant {
  deviceId: string;
  pseudonym: string;
  city: string | null;
  joinedAt: string;
  results: number;
  held: number;
  lastResultAt: string | null;
}

/**
 * GET /v1/admin/leaderboards (community.manage): results held as implausible and the participants.
 *   POST /v1/admin/leaderboards/resolve  { id, approve }   approve: the result goes on the boards
 *   POST /v1/admin/leaderboards/remove   { deviceId, note } the participant, their results and holds go
 */
export interface LeaderboardsResponse {
  flags: LeaderboardFlag[];
  participants: LeaderboardParticipant[];
  enabled: boolean;
}

/** GET /v1/admin/push?days= (dashboard.usage): the pushes of the last days; never a device or its token. */
export interface PushLogResponse {
  enabled: boolean;
  byDay: { day: string; kind: string; sent: number; failed: number }[];
  byKind: Record<string, { sent: number; failed: number; claimed: number }>;
  latest: { kind: string; status: string; ref: string; sentAt: string; platform: string }[];
}

/** GET /v1/admin/system (system.view): background jobs and payment notifications that failed. */
export interface SystemResponse {
  jobs: { name: string; schedule: string; active: boolean; lastStart: string | null; lastEnd: string | null; lastStatus: string | null; lastMessage: string | null; failed7d: number; runs7d: number }[];
  webhooks: { provider: string; type: string | null; receivedAt: string; processedAt: string | null; attempts: number; error: string | null }[];
  webhooks30d: number;
  /** The switches as the server reads them now. */
  switches: Record<string, boolean>;
  /** The AI coach (plan/45): spend in US dollars against the daily stop, and counts, never text. */
  ai: {
    todayUsd: number;
    monthUsd: number;
    dailyStopUsd: number;
    byPurpose: Record<string, { calls: number; tokensIn: number; tokensOut: number }>;
    members30d: number;
    scopes30d: Record<string, number>;
    strikes7d: number;
  };
  serverNow: string;
}


// ───────────────────────────── logs (system.view) ─────────────────────────────

export type LogSource = 'api' | 'job' | 'app';
export type LogLevel = 'error' | 'warning';
export type LogState = 'open' | 'fixed' | 'all';

/** One kind of problem: the same code in the same place, counted. */
export interface LogGroup {
  id: number;
  source: LogSource;
  level: LogLevel;
  code: string;
  place: string; // a route ("POST /v1/sync"), a job or an app screen
  message: string;
  count: number;
  firstAt: string;
  lastAt: string;
  resolvedAt: string | null; // marked fixed; it opens again by itself when it happens again
  resolvedBy: string | null;
  last24h: number; // kept occurrences in the last 24 hours (at most 20 are kept)
}

/** GET /v1/admin/logs?source=&level=&state=open|fixed|all&q=&page= : 50 groups a page, newest first. */
export interface AdminLogsResponse {
  total: number;
  open: number; // all open groups, whatever the filter
  groups: LogGroup[];
  page: number;
  pageSize: number;
}

/** GET /v1/admin/logs/group?id= : a group with its latest occurrences (at most 20). */
export interface AdminLogGroup extends Omit<LogGroup, 'last24h'> {
  events: { at: string; detail: Record<string, string | number | boolean | null> }[];
}

/** GET /v1/admin/logs/summary : occurrences per Tbilisi day for 30 days, and the space the logs use. */
export interface AdminLogSummary {
  days: { day: string; source: LogSource; level: LogLevel; count: number }[];
  groups: number;
  events: number;
  bytes: number;
  /** How long things are kept, for the page to say. */
  keep: { eventsDays: number; groupsDays: number; chartDays: number; perGroup: number; maxGroups: number };
}

/** POST /v1/admin/logs/resolve: mark a group fixed, or open it again. → AdminLogGroup */
export interface LogResolveRequest {
  id: number;
  fixed: boolean;
}

// ───────────────────────────── Coach instructions (plan/62 U4, Legal 16 §5) ─────────────────────────────

/** One saved version of the founder's instructions, as the panel lists them. */
export interface CoachInstructionsVersion {
  version: number;
  chars: number;
  createdAt: string;
  createdBy: string;
  /** The safety smoke set's result for this version; null until it ran. */
  checked: { passed: number; total: number; at: string } | null;
  publishedAt: string | null;
}

/** GET /v1/admin/coach/instructions (coach.instructions): the live text and the last versions. */
export interface CoachInstructionsResponse {
  live: { version: number; body: string } | null;
  versions: CoachInstructionsVersion[];
  maxChars: number;
}

/**
 * POST /v1/admin/coach/instructions { body, publish }: saves a version, runs the safety smoke set with it, and publishes
 * it when `publish` is true and every case passed. POST /v1/admin/coach/instructions/publish { version }: publishes an
 * earlier version that passed (the rollback); 409 'unchecked' when it didn't.
 */
export interface CoachInstructionsSaveResponse {
  version: number;
  smoke: { passed: number; total: number; failures: { id: string; got: string }[] } | null;
  published: boolean;
}
