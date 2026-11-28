import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';

import { BRAND_NAME } from '@/config';
import { fill } from '@/i18n';
import { getI18n } from '@/server/lang';
import { fontVariables } from '@/styles/fonts';
import '@/styles/globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const name = fill((await getI18n()).d.brand, { brand: BRAND_NAME });
  return { title: { default: name, template: `%s · ${name}` }, robots: { index: false, follow: false } };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { lang } = await getI18n();
  return (
    <html lang={lang} className={fontVariables}>
      <body className="min-h-dvh">
        {children}
        {/* Finished actions are confirmed here; errors stay next to the form that failed. */}
        <Toaster theme="dark" position="bottom-right" toastOptions={{ classNames: { toast: 'rounded-xl! bg-elevated! text-text! border-edge!' } }} />
      </body>
    </html>
  );
}
