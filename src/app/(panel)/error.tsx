'use client';

import { RotateCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect, useSyncExternalStore } from 'react';

import { Button, Notice } from '@/components/ui';
import { DEFAULT_LANG, dict, isLang } from '@/i18n';
import { captureError } from '@/lib/monitor/monitor';

/** The page's language as the server rendered it (<html lang>): an error screen gets no props from it. */
const pageLang = () => document.documentElement.lang;
const never = () => () => undefined;

/**
 * A screen whose read failed (the api down, or an answer we can't use), and "try again", which re-runs
 * the server read and re-renders. One message: a production build hides the server's error text.
 */
export default function PanelError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  useEffect(() => captureError(error, { place: window.location.pathname, side: 'browser' }), [error]);
  const lang = useSyncExternalStore(never, pageLang, () => DEFAULT_LANG);
  const d = dict(isLang(lang) ? lang : DEFAULT_LANG);
  return (
    <div className="grid max-w-xl gap-4">
      <Notice tone="error">{d.error.screen}</Notice>
      <Button
        kind="secondary"
        className="justify-self-start"
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }>
        <RotateCw aria-hidden="true" size={18} />
        {d.common.tryAgain}
      </Button>
    </div>
  );
}
