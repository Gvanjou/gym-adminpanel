import { Suspense, type ReactNode } from 'react';

import { BRAND_NAME } from '@/config';
import { AiBudgetBanner } from '@/features/AiBudgetBanner';
import { Nav } from '@/features/Nav';
import { ThemeToggle } from '@/features/ThemeToggle';
import { fill, type Dict, type Lang } from '@/i18n';
import { requireMe } from '@/server/data';
import { getI18n } from '@/server/lang';

/** The menu once the member is known: what their role opens, their name and role. */
async function MemberNav({ brand, lang, d }: { brand: string; lang: Lang; d: Dict }) {
  const { me } = await requireMe();
  return <Nav brand={brand} member={{ name: me.name, role: d.role[me.role], permissions: me.permissions }} lang={lang} d={d.nav} groups={d.ops.groups} themeNames={d.theme} />;
}

/**
 * Every screen behind sign-in: the menu, and the page beside it. Neither waits for the other: the menu
 * is drawn at once and fills in when the member is read, while the page's sections read their own data
 * at the same time (server/data.ts). No session, no panel: the first read sends to sign-in.
 */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { lang, d } = await getI18n();
  const brand = fill(d.brand, { brand: BRAND_NAME });
  return (
    <>
      <Suspense fallback={<Nav brand={brand} member={null} lang={lang} d={d.nav} groups={d.ops.groups} themeNames={d.theme} />}>
        <MemberNav brand={brand} lang={lang} d={d} />
      </Suspense>
      {/* Desktop: the theme switch in the content's top-right; the page starts below it, so it never covers a title or an action. */}
      <div className="fixed top-4 right-6 z-20 hidden lg:flex">
        <ThemeToggle names={d.theme} />
      </div>
      <main id="main" className="lg:pl-64">
        {/* Each block of a page rises in after the one above it (globals.css, .stagger). */}
        <div className="stagger mx-auto grid w-full max-w-6xl gap-8 px-4 py-6 sm:px-8 lg:pt-[72px] lg:pb-10">
          <Suspense fallback={null}>
            <AiBudgetBanner lang={lang} d={d} />
          </Suspense>
          {children}
        </div>
      </main>
    </>
  );
}
