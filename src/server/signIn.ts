import 'server-only';

import { cache } from 'react';

import { apiBase, EDGE_REGION } from './api';

/**
 * Which sign-in buttons work (the api's public GET /v1/config, `signIn`; plan/54): a provider that's off isn't drawn,
 * so no button leads to the api's 404. An api without the field, or one that doesn't answer in 5 s, draws none.
 */
export const enabledSignIn = cache(async (): Promise<{ google: boolean; apple: boolean }> => {
  try {
    const res = await fetch(`${apiBase()}/v1/config`, { headers: { Accept: 'application/json', 'x-region': EDGE_REGION }, signal: AbortSignal.timeout(5000), next: { revalidate: 300 } });
    const data = (res.ok ? await res.json() : null) as { signIn?: { google?: boolean; apple?: boolean } } | null;
    return { google: data?.signIn?.google === true, apple: data?.signIn?.apple === true };
  } catch {
    return { google: false, apple: false };
  }
});
