import 'server-only';

import { cookies } from 'next/headers';

import { isTheme, type Theme } from '@/lib/theme';

/**
 * Light, dark or the device's own (founder, 28 Nov). Kept in a cookie so the server renders the chosen theme in
 * the first paint, with no flash; no cookie is System, which the stylesheet resolves with prefers-color-scheme.
 */
export const THEME_COOKIE = 'gsa_theme';

export async function readTheme(): Promise<Theme> {
  const saved = (await cookies()).get(THEME_COOKIE)?.value;
  return isTheme(saved) ? saved : 'system';
}

export async function writeTheme(theme: Theme): Promise<void> {
  const jar = await cookies();
  if (theme === 'system') jar.set(THEME_COOKIE, '', { path: '/', sameSite: 'lax', secure: true, maxAge: 0 });
  else jar.set(THEME_COOKIE, theme, { path: '/', sameSite: 'lax', secure: true, maxAge: 365 * 24 * 3600 });
}
