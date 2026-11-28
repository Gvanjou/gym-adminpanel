import { z } from 'zod';

import { STAFF_ROLES } from './api/types';

/*
 * One schema per form: the browser runs it before sending, the Server Action runs it again on the
 * FormData, and the api checks a third time. Field names are the forms' input names.
 */

const email = z.string().trim().toLowerCase().max(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
const role = z.enum(STAFF_ROLES as [string, ...string[]]);

export const emailSchema = z.object({ email });
export const codeSchema = z.object({ email, code: z.string().trim().regex(/^\d{6}$/) });
export const inviteSchema = z.object({ email, name: z.string().trim().min(1).max(80), role });
export const roleSchema = z.object({ staffId: uuid, role });
/** The authenticator app's 6 digits. */
export const appCodeSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/) });
/** At the second step: the app's 6 digits, or a recovery code ("XXXXX-XXXXX", dash and case free). */
export const secondCodeSchema = z.object({ code: z.string().trim().regex(/^(\d{6}|[0-9A-Za-z]{5}-?[0-9A-Za-z]{5})$/) });
export const staffIdSchema = z.object({ staffId: uuid });
export const activeSchema = z.object({ staffId: uuid, active: z.enum(['true', 'false']).transform((v) => v === 'true') });

const note = z.string().trim().min(3).max(300);
export const grantProSchema = z.object({ userId: uuid, days: z.coerce.number().int().min(1).max(366), note });
export const revokeProSchema = z.object({ userId: uuid, entitlementId: uuid, note });
export const renewSchema = z.object({ userId: uuid, renew: z.enum(['true', 'false']).transform((v) => v === 'true') });
export const customerSchema = z.object({ userId: uuid });
/** plan/44 D11: a typed confirmation and a reason, like every other change that takes something away. */
export const deleteCustomerSchema = z.object({ userId: uuid, confirmEmail: email, note });

export type Field = 'email' | 'code' | 'name' | 'role' | 'staffId' | 'active' | 'userId' | 'days' | 'note' | 'entitlementId' | 'renew' | 'confirmEmail';

/** A FormData as a plain object of strings (files never appear in these forms). */
export function formObject(data: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of data) if (typeof v === 'string') out[k] = v;
  return out;
}

/** Parses a form; on failure, the fields that are wrong (the first segment of each issue path). */
export function check<S extends z.ZodType>(schema: S, values: Record<string, string>): { ok: true; data: z.output<S> } | { ok: false; wrong: Field[] } {
  const r = schema.safeParse(values);
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, wrong: [...new Set(r.error.issues.map((i) => String(i.path[0]) as Field))] };
}
