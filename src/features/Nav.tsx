'use client';

import { Activity, BellRing, Bug, ChartPie, Contact, CreditCard, Dumbbell, LayoutDashboard, LoaderCircle, Settings, Ticket, Trophy, LogOut, Menu, ScrollText, Users, X, type LucideIcon } from 'lucide-react';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import type { Dict, Lang } from '@/i18n';
import type { Permission } from '@/lib/api/types';
import { signOut } from '@/server/actions';

import { LanguageSwitch } from './LanguageSwitch';
import { ThemeSwitch } from './ThemeSwitch';
import type { Theme } from '@/lib/theme';

/** Every screen of the panel, in menu order, with the permission that opens it. */
type Group = 'business' | 'content' | 'community' | 'team';
const GROUPS: readonly Group[] = ['business', 'content', 'community', 'team'];
const ITEMS: { href: string; label: keyof Dict['nav']; icon: LucideIcon; needs: Permission; group: Group }[] = [
  { href: '/', label: 'dashboard', icon: LayoutDashboard, needs: 'dashboard.usage', group: 'business' },
  { href: '/analytics', label: 'analytics', icon: ChartPie, needs: 'dashboard.money', group: 'business' },
  { href: '/customers', label: 'customers', icon: Contact, needs: 'customers.view', group: 'business' },
  { href: '/payments', label: 'payments', icon: CreditCard, needs: 'payments.view', group: 'business' },
  { href: '/promos', label: 'promos', icon: Ticket, needs: 'promo.manage', group: 'business' },
  { href: '/exercises', label: 'exercises', icon: Dumbbell, needs: 'content.view', group: 'content' },
  { href: '/leaderboards', label: 'boards', icon: Trophy, needs: 'community.manage', group: 'community' },
  { href: '/notifications', label: 'push', icon: BellRing, needs: 'dashboard.usage', group: 'community' },
  { href: '/staff', label: 'staff', icon: Users, needs: 'staff.view', group: 'team' },
  { href: '/activity', label: 'activity', icon: ScrollText, needs: 'audit.view', group: 'team' },
  { href: '/settings', label: 'settings', icon: Settings, needs: 'settings.manage', group: 'team' },
  { href: '/system', label: 'system', icon: Activity, needs: 'system.view', group: 'team' },
  { href: '/logs', label: 'logs', icon: Bug, needs: 'system.view', group: 'team' },
];

/** A spinner beside a menu item while its page is on the way (shown only if that takes a moment). */
function Arriving() {
  const { pending } = useLinkStatus();
  return <LoaderCircle aria-hidden="true" size={15} className={`ml-auto shrink-0 animate-spin text-faint transition-opacity delay-150 duration-200 motion-reduce:animate-none ${pending ? 'opacity-100' : 'opacity-0'}`} />;
}

export type Member = { name: string; role: string; permissions: Permission[] };

/**
 * The panel's menu: a fixed column on a wide screen, a bar with a drawer on a phone. It lists only what
 * the member's role opens; the api refuses the rest whatever the menu shows. While the member is still
 * being read (`member` null) the column is drawn with placeholders, so the page beside it never waits.
 */
export function Nav({ brand, member, lang, d, groups, theme, themeNames }: { brand: string; member: Member | null; lang: Lang; d: Dict['nav']; groups: Dict['ops']['groups']; theme: Theme; themeNames: Dict['theme'] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = member ? ITEMS.filter((i) => member.permissions.includes(i.needs)) : [];
  const current = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  const links = (
    <nav aria-label={d.sections} className="grid">
      {GROUPS.map((group) => {
        const mine = items.filter((i) => i.group === group);
        return mine.length ? (
          <div key={group} className="grid gap-0.5 [&+&]:mt-3">
            <p className="px-3 pb-1 text-xs font-medium tracking-wide text-faint uppercase">{groups[group]}</p>
            {mine.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={() => setOpen(false)}
          aria-current={current(href) ? 'page' : undefined}
          className="group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-muted transition-colors hover:bg-surface hover:text-text aria-[current=page]:bg-iris-soft aria-[current=page]:text-text">
          {/* The mark of the open section: a short Iris bar on the menu's edge. */}
          <span aria-hidden="true" className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 scale-y-0 rounded-full bg-iris transition-transform duration-200 group-aria-[current=page]:scale-y-100" />
          <Icon aria-hidden="true" size={18} strokeWidth={2} className="shrink-0 transition-colors group-aria-[current=page]:text-iris" />
          {d[label]}
          <Arriving />
        </Link>
            ))}
          </div>
        ) : null;
      })}
      {member
        ? null
        : Array.from({ length: 6 }, (_, i) => (
            <div key={i} aria-hidden="true" className="flex min-h-11 items-center gap-3 px-3">
              <span className="shimmer size-[18px] rounded-md" />
              <span className="shimmer h-3.5 rounded" style={{ width: `${46 + ((i * 17) % 34)}%` }} />
            </div>
          ))}
    </nav>
  );
  const footer = (
    <div className="grid gap-3 border-t border-hairline pt-4">
      <div className="flex items-center justify-between gap-2 px-3">
        {member ? (
          <div className="min-w-0">
            <p className="truncate">{member.name}</p>
            <p className="text-sm text-faint">{member.role}</p>
          </div>
        ) : (
          <div aria-hidden="true" className="grid flex-1 gap-1.5">
            <span className="shimmer h-4 w-28 rounded" />
            <span className="shimmer h-3 w-16 rounded" />
          </div>
        )}
        <LanguageSwitch lang={lang} label={d.language} />
        <ThemeSwitch theme={theme} label={themeNames.label} names={themeNames} />
      </div>
      <form action={signOut}>
        <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-muted transition-colors hover:bg-surface hover:text-text">
          <LogOut aria-hidden="true" size={18} strokeWidth={2} />
          {d.signOut}
        </button>
      </form>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col justify-between gap-4 overflow-y-auto border-r border-hairline p-4 lg:flex">
        <div className="grid gap-6">
          <div className="px-3 pt-2 font-medium">{brand}</div>
          {links}
        </div>
        {footer}
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-hairline bg-ground px-4 lg:hidden">
        <div className="font-medium">{brand}</div>
        <button type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className="-mr-2 inline-flex size-11 items-center justify-center rounded-xl text-muted hover:text-text">
          {open ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
          <span className="sr-only">{open ? d.closeMenu : d.menu}</span>
        </button>
      </header>
      {open ? (
        <div id="menu" className="fixed inset-x-0 top-14 bottom-0 z-10 grid content-between overflow-y-auto bg-ground p-4 lg:hidden">
          {links}
          {footer}
        </div>
      ) : null}
    </>
  );
}
