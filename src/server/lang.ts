import 'server-only';

import { cookies } from 'next/headers';
import { cache } from 'react';

import { DEFAULT_LANG, dict, isLang, type Dict, type Lang } from '@/i18n';

/** The member's language choice; not a secret, and it outlives the session. */
export const LANG_COOKIE = 'gsa_lang';

/** The request's language and words: the cookie's choice, Georgian without one. */
export const getI18n = cache(async (): Promise<{ lang: Lang; d: Dict }> => {
  const saved = (await cookies()).get(LANG_COOKIE)?.value;
  const lang = isLang(saved) ? saved : DEFAULT_LANG;
  return { lang, d: dict(lang) };
});

export async function writeLang(lang: Lang): Promise<void> {
  (await cookies()).set(LANG_COOKIE, lang, { path: '/', sameSite: 'lax', secure: true, maxAge: 365 * 24 * 3600 });
}
