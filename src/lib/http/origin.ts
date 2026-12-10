/**
 * The origin the browser used to reach this site. Next derives `nextUrl` from its own listen address, so
 * behind a proxy (Vercel, a tunnel) it reads http://localhost:3100. That made every POST fail the Origin
 * check and sent redirects to localhost. The proxy's x-forwarded-* headers, then Host, say what the browser
 * asked for; `fallback` (nextUrl.origin) covers a direct request with neither.
 *
 * Trusting these headers is safe for the CSRF check: a cross-site page can't set Host, and setting
 * x-forwarded-host on a cross-origin request needs a CORS preflight, which our routes never grant.
 */
export function requestOrigin(headers: Headers, fallback: string): string {
  const first = (name: string) => headers.get(name)?.split(',')[0]?.trim() || null;
  const host = first('x-forwarded-host') ?? first('host');
  if (!host || !/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host)) return fallback;
  const proto = first('x-forwarded-proto') ?? new URL(fallback).protocol.replace(':', '');
  if (proto !== 'https' && proto !== 'http') return fallback;
  return `${proto}://${host.toLowerCase()}`;
}
