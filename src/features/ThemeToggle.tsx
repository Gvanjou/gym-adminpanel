import { Moon, Sun } from 'lucide-react';

import type { Dict } from '@/i18n';
import { setTheme } from '@/server/actions';

/**
 * The panel's light/dark switch (founder, 28 Nov): one icon button in the page's top-right corner that flips to the
 * other theme. Both buttons are drawn and the stylesheet shows the one for the theme on screen (globals.css,
 * .theme-to-*), so System, which only the device knows, still flips the right way, with no script.
 */
export function ThemeToggle({ names, bare }: { names: Dict['theme']; /** The phone header's: 44 pt, no surface (spec 23). */ bare?: boolean }) {
  const button = (to: 'light' | 'dark') => {
    const Icon = to === 'light' ? Sun : Moon;
    return (
      <button
        type="submit"
        name="theme"
        value={to}
        aria-label={to === 'light' ? names.toLight : names.toDark}
        title={to === 'light' ? names.toLight : names.toDark}
        className={`theme-to-${to} items-center justify-center rounded-xl text-muted transition-colors hover:text-text motion-reduce:transition-none ${bare ? 'size-11' : 'size-10 border border-hairline bg-surface'}`}>
        <Icon aria-hidden="true" size={bare ? 22 : 18} strokeWidth={2} />
      </button>
    );
  };
  return (
    <form action={setTheme} className="contents">
      {button('light')}
      {button('dark')}
    </form>
  );
}
