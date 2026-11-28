import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import type { Change } from '@/lib/chart';

/*
 * The panel's figures that need no script: a stat tile with its trend, a split of a whole, a ranked
 * list of bars, a meter. Server components; the two charts with a pointer layer are in charts.tsx.
 */

/** A small line of the last values under a number: shape only, no axis. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const top = Math.max(...values, 1);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * 100).toFixed(2)} ${(100 - (v / top) * 92 - 4).toFixed(2)}`).join(' ');
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className={`chart-reveal h-9 w-full overflow-visible ${className ?? ''}`}>
      <path d={`${line} L100 100 L0 100 Z`} fill="var(--color-chart-1)" fillOpacity={0.1} />
      <path d={line} fill="none" stroke="var(--color-chart-1)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * How a number moved against the period before, as an arrow with a percent and the words that name
 * the comparison. Up is Iris, down the orange `danger`: the panel has no green or red.
 */
export function Delta({ change, text }: { change: Change; text: string }) {
  const Icon = change.direction === 'up' ? ArrowUpRight : change.direction === 'down' ? ArrowDownRight : Minus;
  const tone = change.direction === 'up' ? 'text-iris' : change.direction === 'down' ? 'text-danger' : 'text-faint';
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-faint">
      <span className={`inline-flex items-center gap-0.5 ${tone}`}>
        <Icon aria-hidden="true" size={15} strokeWidth={2.25} />
        {change.percent === null ? null : <span className="num">{change.percent}%</span>}
      </span>
      {text}
    </p>
  );
}

/** One number with its label; under it a comparison, a note, a sparkline or any figure. */
export function StatTile({ label, value, icon: Icon, children }: { label: string; value: string; icon?: LucideIcon; children?: ReactNode }) {
  return (
    <div className="panel grid min-w-0 content-start gap-1.5 p-4">
      <p className="flex items-center justify-between gap-2 text-sm text-muted">
        {label}
        {Icon ? <Icon aria-hidden="true" size={16} strokeWidth={2} className="shrink-0 text-faint" /> : null}
      </p>
      <p className="text-[28px] leading-tight font-semibold tracking-tight [font-family:var(--font-number)]">{value}</p>
      {children}
    </div>
  );
}

export interface Part {
  label: string;
  value: number;
  /** The value as shown: "590", "41 %". */
  text: string;
  /** A chart token: chart-1, chart-2, chart-deep, chart-pale. */
  color: 'chart-1' | 'chart-2' | 'chart-deep' | 'chart-pale';
}

const FILL: Record<Part['color'], string> = { 'chart-1': 'bg-chart-1', 'chart-2': 'bg-chart-2', 'chart-deep': 'bg-chart-deep', 'chart-pale': 'bg-chart-pale' };

/**
 * Parts of a whole as one bar with a gap between the parts, and every part named with its number
 * beside its colour, so nothing is told by colour alone.
 */
export function SplitBar({ parts, label }: { parts: Part[]; label: string }) {
  const shown = parts.filter((p) => p.value > 0);
  return (
    <div className="grid gap-3">
      <div role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.text}`).join(', ')}`} className="chart-fill flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {shown.length ? shown.map((p) => <span key={p.label} className={FILL[p.color]} style={{ flexGrow: p.value, flexBasis: 0 }} />) : <span className="flex-1 bg-elevated" />}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-2 rounded-full ${FILL[p.color]}`} />
            <span className="text-muted">{p.label}</span>
            <span className="num">{p.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ranked rows, each a name, a bar to scale and its number: the largest value sets the full width. */
export function BarList({ rows, max }: { rows: { label: string; value: number; text: string; note?: string }[]; max?: number }) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.label} className="grid gap-1.5">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[15px]">
            <span className="min-w-0 text-pretty">{r.label}</span>
            <span className="ml-auto shrink-0 whitespace-nowrap">
              <span className="num">{r.text}</span>
              {r.note ? <span className="ml-2 text-sm text-faint">{r.note}</span> : null}
            </span>
          </p>
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-elevated">
            <div className="chart-fill h-full rounded-full bg-chart-1" style={{ width: `${Math.min(100, (r.value / top) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A share of a whole as a thin filled track; the words beside it carry the number. */
export function Meter({ value, label }: { value: number; label: string }) {
  const part = Math.min(1, Math.max(0, value));
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)} className="h-1.5 overflow-hidden rounded-full bg-elevated">
      <div className="chart-fill h-full rounded-full bg-chart-1" style={{ width: `${part * 100}%` }} />
    </div>
  );
}

/** A card with its own heading line: a chart's title on the left, its total or a link on the right. */
export function ChartCard({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel grid min-w-0 content-start gap-4 p-4 sm:p-5 ${className ?? ''}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-medium">{title}</h3>
        {aside ? <div className="text-sm text-faint">{aside}</div> : null}
      </header>
      {children}
    </section>
  );
}
