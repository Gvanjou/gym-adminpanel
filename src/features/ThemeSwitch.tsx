import { Monitor, Moon, Sun } from 'lucide-react';

import { setTheme } from '@/server/actions';
import { THEMES, type Theme } from '@/lib/theme';

const ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/** System, Light or Dark, as three plain submit buttons beside the language switch: works before any script loads. */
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
            className="grid min-h-9 min-w-9 place-items-center rounded-[10px] text-muted transition-colors hover:text-text aria-pressed:bg-elevated aria-pressed:text-text">
            <Icon aria-hidden="true" size={16} strokeWidth={2} />
          </button>
        );
      })}
    </form>
  );
}
