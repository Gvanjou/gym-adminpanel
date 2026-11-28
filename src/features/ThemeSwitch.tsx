import { Monitor, Moon, Sun } from 'lucide-react';

import { setTheme } from '@/server/actions';
import { THEMES, type Theme } from '@/lib/theme';

const ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/**
 * System, Light or Dark, as three plain submit buttons: works before any script loads. Icons only on sign-in; in the
 * account menu (`wide`, spec 23) full width with each option's word, which the bare icons didn't make clear.
 */
export function ThemeSwitch({ theme, label, names, wide }: { theme: Theme; label: string; names: Record<Theme, string>; wide?: boolean }) {
  return (
    <form action={setTheme} role="group" aria-label={label} className={`${wide ? 'grid grid-cols-3' : 'inline-flex'} rounded-xl bg-surface p-0.5`}>
      {THEMES.map((t) => {
        const Icon = ICON[t];
        return (
          <button
            key={t}
            type="submit"
            name="theme"
            value={t}
            title={wide ? undefined : names[t]}
            aria-label={wide ? undefined : names[t]}
            aria-pressed={t === theme}
            className={`flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] text-sm text-muted transition-colors hover:text-text aria-pressed:bg-elevated aria-pressed:text-text max-lg:min-h-11 ${wide ? 'px-2' : 'min-w-9'}`}>
            <Icon aria-hidden="true" size={16} strokeWidth={2} className="shrink-0" />
            {wide ? <span className="truncate">{names[t]}</span> : null}
          </button>
        );
      })}
    </form>
  );
}
