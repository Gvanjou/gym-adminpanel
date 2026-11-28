/*
 * The panel's people parts: an avatar of initials and a status with a dot. Server components; a
 * person has no photo here on purpose (the panel never shows a customer's picture).
 */

/** Up to two initials: "Nino Beridze" → "NB", "ana@example.ge" → "A". */
export function initials(name: string): string {
  const words = name.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 1)).toUpperCase();
}

/** A round avatar with the person's initials. `size`: 36 in lists, 56 on a page's header. */
export function Avatar({ name, size = 36 }: { name: string; size?: 36 | 56 }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-iris-soft font-medium text-iris shadow-[inset_0_0_0_1px_rgba(154,156,255,0.25)] ${size === 56 ? 'size-14 text-lg' : 'size-9 text-[13px]'}`}>
      {initials(name)}
    </span>
  );
}

const DOT = { iris: 'bg-iris', warn: 'bg-danger', neutral: 'bg-faint', gold: 'bg-gold' } as const;

/** A state in words with a coloured dot before it: never colour alone. */
export function Status({ tone = 'neutral', children }: { tone?: keyof typeof DOT; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-baseline gap-2">
      <span aria-hidden="true" className={`size-1.5 shrink-0 translate-y-[-0.15em] rounded-full ${DOT[tone]}`} />
      {children}
    </span>
  );
}
