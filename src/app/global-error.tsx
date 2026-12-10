'use client';

import { useEffect } from 'react';

import { captureError } from '@/lib/monitor/monitor';

/**
 * The last net: an error in the root layout itself, which replaces the whole page, so it brings its own <html> and
 * no stylesheet. Georgian first, then English, as the page's language is unknown here. The error goes through the
 * error seam (plan/55).
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => captureError(error, { place: window.location.pathname, side: 'browser' }), [error]);
  return (
    <html lang="ka">
      <body style={{ margin: 0, minHeight: '100dvh', display: 'grid', placeContent: 'center', gap: 16, padding: 24, background: '#f6f6fb', color: '#0d0f11', fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
        {/* ka draft: Gemini pass */}
        <p style={{ margin: 0, fontSize: 18 }}>რაღაც შეფერხდა. სცადე თავიდან.</p>
        <p style={{ margin: 0, fontSize: 15, opacity: 0.7 }}>Something went wrong. Try again.</p>
        <button type="button" onClick={reset} style={{ justifySelf: 'center', minHeight: 48, padding: '0 24px', border: 0, borderRadius: 12, background: '#4b44d6', color: '#ffffff', font: 'inherit', fontWeight: 600, cursor: 'pointer' }}>
          {/* ka draft: Gemini pass */}
          თავიდან · Try again
        </button>
      </body>
    </html>
  );
}
