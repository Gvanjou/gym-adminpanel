import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';

import { FocusFirstError } from '@/components/FocusFirstError';
import { BRAND_NAME } from '@/config';
import { fill } from '@/i18n';
import { getI18n } from '@/server/lang';
import { readTheme } from '@/server/theme';
import { fontVariables } from '@/styles/fonts';
import '@/styles/globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const name = fill((await getI18n()).d.brand, { brand: BRAND_NAME });
  return { title: { default: name, template: `%s · ${name}` }, robots: { index: false, follow: false } };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [{ lang }, theme] = await Promise.all([getI18n(), readTheme()]);
  return (
    // System leaves the attribute off, so the stylesheet follows the device; a choice is drawn from the first paint.
    <html lang={lang} className={fontVariables} data-theme={theme === 'system' ? undefined : theme}>
      <body className="min-h-dvh">
        {children}
        <FocusFirstError />
        {/* Finished actions are confirmed here; errors stay next to the form that failed. */}
        <Toaster theme={theme} position="bottom-right" toastOptions={{ classNames: { toast: 'rounded-xl! bg-elevated! text-text! border-edge!' } }} />
      </body>
    </html>
  );
}
