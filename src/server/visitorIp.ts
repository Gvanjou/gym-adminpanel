import 'server-only';

import { createHmac } from 'node:crypto';
import { headers } from 'next/headers';

/**
 * The visitor's IP, signed for the api (security review M3). The panel calls the api from its own server, so the api
 * sees this server's IP; with these headers it limits sign-ins per visitor instead of one cap for everyone. The api
 * checks an HMAC-SHA256 under CLIENT_IP_SIGNING_KEY over `v1.<ip>.<unix seconds>` (backend _shared/ip.ts). Without the
 * key nothing is sent and the api keeps its shared caps.
 *
 * Never log or store the IP here: the api keeps it only as a keyed hash in rate_limits for 24 hours (privacy §5; Legal
 * 43 makes this a condition of sending it).
 */
export function signVisitorIp(ip: string, key: string, nowMs: number): Record<string, string> {
  const ts = String(Math.floor(nowMs / 1000));
  const sig = createHmac('sha256', key).update(`v1.${ip}.${ts}`).digest('hex');
  return { 'x-gs-client-ip': ip, 'x-gs-client-ts': ts, 'x-gs-client-sig': sig };
}

/** Vercel sets x-real-ip and overwrites X-Forwarded-For with the visitor's address, so neither is the browser's word. */
export function visitorIpFrom(h: Pick<Headers, 'get'>): string | null {
  const ip = (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? '').trim();
  return ip.length > 0 && ip.length <= 45 && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : null;
}

/** Read per request: only sign-in calls ask for it, so no other page turns dynamic. */
export async function visitorIpHeaders(): Promise<Record<string, string>> {
  const key = process.env.CLIENT_IP_SIGNING_KEY;
  if (!key) return {};
  const ip = visitorIpFrom(await headers());
  return ip ? signVisitorIp(ip, key, Date.now()) : {};
}
