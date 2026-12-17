'use client';

import { ChevronDown, ChevronsUpDown, ChevronUp, LogOut, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import type { Dict, Lang } from '@/i18n';
import { signOut } from '@/server/actions';

import { LanguageSwitch } from './LanguageSwitch';
import type { Member } from './Nav';

/** Up to two initials from the member's name, for the disc. */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0]!.toUpperCase())
    .join('');

/**
 * The account row and its menu (spec 23): the member, and inside the menu the language and sign-out, out of the
 * sidebar's way (the theme has its own corner button, ThemeToggle). Desktop: a menu above the row. Phone (`inline`): the same blocks expand under the row in the drawer.
 * Changing the language keeps it open (the forms re-render the page; this state stays), so the change shows.
 */
export function AccountMenu({ member, lang, d, inline }: { member: Member | null; lang: Lang; d: Dict['nav']; inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Focus starts on the selected language, so Tab runs Language → Sign out.
    box.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      row.current?.focus();
    };
    const outside = (e: PointerEvent) => {
      if (inline) return;
      const t = e.target as Node;
      if (!box.current?.contains(t) && !row.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', outside);
    };
  }, [open, inline]);

  if (!member) {
    return (
      <div aria-hidden="true" className="flex min-h-13 items-center gap-3 px-3">
        <span className="shimmer size-8 shrink-0 rounded-full" />
        <span className="grid flex-1 gap-1.5">
          <span className="shimmer h-4 w-28 rounded" />
          <span className="shimmer h-3 w-16 rounded" />
        </span>
      </div>
    );
  }

  const Chevron = inline ? (open ? ChevronUp : ChevronDown) : ChevronsUpDown;
  const label = (text: string) => <p className="px-1 text-xs font-medium tracking-wide text-faint uppercase">{text}</p>;
  const blocks = (
    <div className="grid gap-3">
      <div className="grid gap-1.5">
        {label(d.language)}
        <LanguageSwitch lang={lang} label={d.language} wide />
      </div>
      <div className="h-px bg-hairline" />
      <Link href="/staff-privacy" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-muted transition-colors hover:bg-surface hover:text-text">
        <ShieldCheck aria-hidden="true" size={18} strokeWidth={2} />
        {d.staffPrivacy}
      </Link>
      <form action={signOut}>
        <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-muted transition-colors hover:bg-surface hover:text-text">
          <LogOut aria-hidden="true" size={18} strokeWidth={2} />
          {d.signOut}
        </button>
      </form>
    </div>
  );

  return (
    <div className="relative">
      {open ? (
        <div
          ref={box}
          className={
            inline
              ? 'mb-3 animate-[menu-in_150ms_ease-out]'
              : 'absolute bottom-full left-0 z-30 mb-2 w-full animate-[menu-in_150ms_ease-out] rounded-2xl bg-elevated p-2 shadow-[inset_0_0_0_1px_var(--color-hairline),0_16px_48px_var(--color-shadow)]'
          }>
          {blocks}
        </div>
      ) : null}
      <button
        ref={row}
        type="button"
        aria-haspopup={inline ? undefined : 'menu'}
        aria-expanded={open}
        aria-label={`${d.account}: ${member.name}`}
        onClick={() => setOpen(!open)}
        className="flex min-h-13 w-full items-center gap-3 rounded-xl px-3 text-left transition-colors hover:bg-surface">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-elevated text-sm font-medium">
          {initials(member.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate">{member.name}</span>
          <span className="block truncate text-sm text-faint">{member.role}</span>
        </span>
        <Chevron aria-hidden="true" size={16} strokeWidth={2} className="shrink-0 text-muted" />
      </button>
    </div>
  );
}
