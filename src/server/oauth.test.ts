import { describe, expect, it } from 'vitest';

import { onward, parseNotInvited, signInNotice } from './oauth';

describe('Google sign-in to the panel (plan/54 G4)', () => {
  it('knows only its own notices', () => {
    expect(signInNotice('not_invited')).toBe('not_invited');
    expect(signInNotice('<script>')).toBeNull();
    expect(signInNotice(undefined)).toBeNull();
  });

  it('reads a not-invited result only when complete', () => {
    expect(parseNotInvited(JSON.stringify({ email: 'x@gmail.com', relay: false }))).toEqual({ email: 'x@gmail.com', relay: false });
    expect(parseNotInvited(JSON.stringify({ email: 'x@gmail.com' }))).toBeNull();
    expect(parseNotInvited('nope')).toBeNull();
  });

  it('moves on from a page of its own (the strict session cookie), escaping what it prints, never cached', async () => {
    const res = onward('/sign-in/verify', 'Signing <you> in…');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    const html = await res.text();
    expect(html).toContain('<meta http-equiv="refresh" content="0;url=/sign-in/verify">');
    expect(html).toContain('Signing &#60;you&#62; in…');
  });

  it('draws in the chosen theme, and follows the device for System', async () => {
    expect(await onward('/', 'x', 'light').text()).toContain('body{background:#f6f6fb');
    expect(await onward('/', 'x', 'dark').text()).not.toContain('prefers-color-scheme');
    expect(await onward('/', 'x').text()).toContain('@media (prefers-color-scheme:light)');
  });
});
