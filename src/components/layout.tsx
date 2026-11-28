import Link from 'next/link';
import type { ReactNode } from 'react';

/* The panel's page furniture, shared by every screen so headings, cards and tables line up. */

export function PageHeader({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="grid gap-1">
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">{title}</h1>
        {lead ? <p className="max-w-[70ch] text-pretty text-muted">{lead}</p> : null}
      </div>
      {children}
    </header>
  );
}

export function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="flex items-center gap-3 text-sm font-medium text-muted">
        <span>
          {title}
          {aside ? <span className="font-normal text-faint"> · {aside}</span> : null}
        </span>
        <span aria-hidden="true" className="h-px flex-1 bg-hairline" />
      </h2>
      {children}
    </section>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={`panel p-4 ${className ?? ''}`}>{children}</div>;
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'iris' | 'warn'; children: ReactNode }) {
  const look = tone === 'iris' ? 'bg-iris-soft text-iris' : tone === 'warn' ? 'bg-danger/10 text-danger' : 'bg-elevated text-muted';
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-sm whitespace-nowrap ${look}`}>{children}</span>;
}

/**
 * A table that scrolls sideways inside its card on a narrow screen instead of widening the page.
 * `label` names it for screen readers.
 */
export function Table({ label, head, children }: { label: string; head: string[]; children: ReactNode }) {
  return (
    <div className="panel overflow-x-auto">
      <table aria-label={label} className="w-full min-w-[640px] border-collapse text-left text-[15px]">
        <thead>
          <tr className="border-b border-hairline bg-white/[0.02] text-[13px] text-faint">
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-hairline [&>tr]:transition-colors [&>tr:hover]:bg-white/[0.03] [&>tr:last-child]:border-0 [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle">{children}</tbody>
      </table>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="panel px-4 py-8 text-center text-muted">{children}</p>;
}

/** One grey block that shimmers while its content loads. */
export function Skeleton({ className }: { className: string }) {
  return <div aria-hidden="true" className={`shimmer rounded-lg ${className}`} />;
}

/**
 * A section still loading, shaped like what replaces it so nothing jumps when it arrives. Screen
 * readers hear `label` once (the section's own name, in the member's language).
 */
export function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="grid gap-3">
      {children}
    </div>
  );
}

/** A table still loading: its header band and `rows` lines. */
export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="panel overflow-hidden">
      <div className="flex gap-6 border-b border-hairline bg-white/[0.02] px-4 py-3">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="h-3.5 w-16" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-6 border-b border-hairline px-4 py-3.5 last:border-0">
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Stat tiles still loading. */
export function TilesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="panel grid gap-3 p-4">
          <Skeleton className="h-3.5 w-1/2" />
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

/** A chart card still loading: its title and the plot area. */
export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div className={`panel grid gap-4 p-4 sm:p-5 ${className ?? ''}`}>
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}

/** Previous / next links under a paged list, and where you are; nothing when everything fits on one page. */
export function Pager({ page, pages, href, d }: { page: number; pages: number; href: (page: number) => string; d: { previous: string; next: string; page: string } }) {
  if (pages <= 1) return null;
  const here = d.page.replace('{page}', String(page)).replace('{pages}', String(pages));
  const link = 'inline-flex min-h-11 items-center rounded-xl px-4 shadow-[inset_0_0_0_1px_var(--color-edge)] transition-colors hover:bg-elevated';
  return (
    <nav aria-label={here} className="flex flex-wrap items-center gap-3">
      {page > 1 ? (
        <Link href={href(page - 1)} className={link} scroll={false}>
          {d.previous}
        </Link>
      ) : null}
      <span className="num px-1 text-sm font-normal text-faint">{here}</span>
      {page < pages ? (
        <Link href={href(page + 1)} className={link} scroll={false}>
          {d.next}
        </Link>
      ) : null}
    </nav>
  );
}
