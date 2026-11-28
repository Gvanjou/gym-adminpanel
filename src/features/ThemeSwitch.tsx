import { Monitor, Moon, Sun } from 'lucide-react';

import { setTheme } from '@/server/actions';
import { THEMES, type Theme } from '@/lib/theme';

const ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/**
 * System, Light or Dark on sign-in and the authenticator step, as three plain icon buttons: works before any script
 * loads. Inside the panel the corner ThemeToggle flips instead (founder, 28 Nov).
 */
export function ThemeSwitch({ theme, label, names }: { theme: Theme; label: string; names: Record<Theme, string> }) {
  return (
    <form action={setTheme} role="group" aria-label={label} className="inline-flex rounded-xl bg-surface p-0.5">
      {THEMES.map((t) => {
        const Icon = ICON[t];
        return (
          <button
            key={t}
            type="submit"
            name="theme"
            value={t}
            title={names[t]}
            aria-label={names[t]}
            aria-pressed={t === theme}
            className={`flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] text-sm text-muted transition-colors hover:text-text aria-pressed:bg-elevated aria-pressed:text-text max-lg:min-h-11 min-w-9`}>
            <Icon aria-hidden="true" size={16} strokeWidth={2} className="shrink-0" />
          </button>
        );
      })}
    </form>
  );
}
