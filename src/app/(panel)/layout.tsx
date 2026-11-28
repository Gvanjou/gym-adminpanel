import { Suspense, type ReactNode } from 'react';

import { BRAND_NAME } from '@/config';
import { Nav } from '@/features/Nav';
import { fill, type Dict, type Lang } from '@/i18n';
import { requireMe } from '@/server/data';
import { getI18n } from '@/server/lang';
import { readTheme } from '@/server/theme';
import type { Theme } from '@/lib/theme';

/** The menu once the member is known: what their role opens, their name and role. */
async function MemberNav({ brand, lang, d, theme }: { brand: string; lang: Lang; d: Dict; theme: Theme }) {
  const { me } = await requireMe();
  return <Nav brand={brand} member={{ name: me.name, role: d.role[me.role], permissions: me.permissions }} lang={lang} d={d.nav} groups={d.ops.groups} theme={theme} themeNames={d.theme} />;
}

/**
 * Every screen behind sign-in: the menu, and the page beside it. Neither waits for the other: the menu
 * is drawn at once and fills in when the member is read, while the page's sections read their own data
 * at the same time (server/data.ts). No session, no panel: the first read sends to sign-in.
 */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const [{ lang, d }, theme] = await Promise.all([getI18n(), readTheme()]);
  const brand = fill(d.brand, { brand: BRAND_NAME });
  return (
    <>
      <Suspense fallback={<Nav brand={brand} member={null} lang={lang} d={d.nav} groups={d.ops.groups} theme={theme} themeNames={d.theme} />}>
        <MemberNav brand={brand} lang={lang} d={d} theme={theme} />
      </Suspense>
      <main id="main" className="lg:pl-64">
        {/* Each block of a page rises in after the one above it (globals.css, .stagger). */}
        <div className="stagger mx-auto grid w-full max-w-6xl gap-8 px-4 py-6 sm:px-8 lg:py-10">{children}</div>
      </main>
    </>
  );
}
