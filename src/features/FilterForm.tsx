'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useRef, useTransition, type FormEvent, type ReactNode } from 'react';

/**
 * A list's filters that apply as you choose them: a select at once, the search box a moment after you
 * stop typing. The address changes (so a link or "back" shows the same list) and the server sends the
 * new rows, while the old ones stay on screen, dimmed, with a thin bar moving over them. Without
 * scripts it is the plain GET form it is built on.
 *
 * Empty fields are left out of the address, and any change starts again from page 1.
 */
export function FilterForm({ children, results, label }: { children: ReactNode; results: ReactNode; label: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  function apply(form: HTMLFormElement) {
    clearTimeout(typing.current);
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (typeof v === 'string' && v.trim() !== '') params.set(k, v.trim());
    startTransition(() => router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false }));
  }

  function onChange(e: FormEvent<HTMLFormElement>) {
    const form = e.currentTarget;
    if ((e.target as HTMLElement).tagName === 'INPUT') {
      clearTimeout(typing.current);
      typing.current = setTimeout(() => apply(form), 350);
    } else {
      apply(form);
    }
  }

  return (
    <>
      <form
        method="get"
        role="search"
        aria-label={label}
        onChange={onChange}
        onSubmit={(e) => {
          e.preventDefault();
          apply(e.currentTarget);
        }}
        className="flex flex-wrap items-end gap-3">
        {children}
      </form>
      <div aria-busy={pending} className="relative grid gap-3">
        <div aria-hidden="true" className={`absolute inset-x-0 -top-2 h-0.5 overflow-hidden rounded-full transition-opacity duration-200 ${pending ? 'opacity-100' : 'opacity-0'}`}>
          <div className="progress h-full w-1/3 rounded-full bg-iris" />
        </div>
        <div className={`grid gap-3 transition-opacity duration-200 ${pending ? 'opacity-55' : ''}`}>{results}</div>
      </div>
    </>
  );
}
