import { LANGS, type Lang } from '@/i18n';
import { setLanguage } from '@/server/actions';

const SHORT: Record<Lang, string> = { ka: 'ქარ', en: 'EN' };

/**
 * Georgian or English, as two plain submit buttons: it works before the page's scripts load. `wide`: full width with
 * equal options, as in the account menu (spec 23).
 */
export function LanguageSwitch({ lang, label, wide }: { lang: Lang; label: string; wide?: boolean }) {
  return (
    <form action={setLanguage} role="group" aria-label={label} className={`${wide ? 'grid grid-cols-2' : 'inline-flex'} rounded-xl bg-surface p-0.5`}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="submit"
          name="lang"
          value={l}
          lang={l}
          aria-pressed={l === lang}
          className="min-h-9 rounded-[10px] px-3 text-sm text-muted transition-colors hover:text-text aria-pressed:bg-elevated aria-pressed:text-text max-lg:min-h-11">
          {SHORT[l]}
        </button>
      ))}
    </form>
  );
}
