'use client';

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

/*
 * The panel's charts, drawn by hand so they wear its tokens and weigh nothing: a line for a count
 * over days, columns for months. Every label and number arrives already formatted by the server (a
 * browser may lack Georgian formats); the charts only place them.
 *
 * Shared behaviour: round gridlines behind the marks, one tooltip that follows the pointer or the
 * arrow keys, and the same numbers in a table for screen readers.
 */

export interface ChartPoint {
  /** The point's place on the x axis, in full: "24 Nov 2026". Leads the tooltip and the table. */
  label: string;
  /** A short form for under the axis: "24 Nov". */
  short: string;
  value: number;
  /** The tooltip's lines, value first: [{ text: '42', name: 'workouts' }]. */
  rows: { text: string; name: string }[];
}

export interface ChartTick {
  value: number;
  text: string;
}

interface ChartProps {
  /** What is plotted, for screen readers and the table's caption. */
  name: string;
  points: ChartPoint[];
  /** Axis values from 0 up; the last one is the top of the plot. */
  ticks: ChartTick[];
  className?: string;
}

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;

/** The plot's frame: axis numbers on the left, gridlines behind whatever is drawn in it. */
function Frame({ ticks, children }: { ticks: ChartTick[]; children: ReactNode }) {
  const top = ticks.at(-1)?.value || 1;
  return (
    <div className="relative h-full pl-10">
      {ticks.map((t) => (
        <span key={t.value} aria-hidden="true" className="num absolute left-0 w-8 translate-y-1/2 text-right text-xs font-normal text-faint" style={{ bottom: pct(t.value / top) }}>
          {t.text}
        </span>
      ))}
      <div className="relative h-full">
        {ticks.map((t) => (
          <span key={t.value} aria-hidden="true" className="absolute inset-x-0 border-t border-grid" style={{ bottom: pct(t.value / top) }} />
        ))}
        {children}
      </div>
    </div>
  );
}

function Tooltip({ point, x, y }: { point: ChartPoint; x: number; y: number }) {
  // Past the middle the box opens to the left of the point, so it never leaves the card.
  const left = x > 0.55;
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 grid min-w-28 gap-0.5 rounded-xl bg-elevated px-3 py-2 text-sm shadow-[inset_0_0_0_1px_var(--color-hairline),0_8px_24px_var(--color-shadow)]"
      style={{ left: pct(x), bottom: `min(calc(${pct(y)} + 12px), calc(100% - 4.5rem))`, transform: `translateX(${left ? 'calc(-100% - 12px)' : '12px'})` }}>
      <span className="whitespace-nowrap text-faint">{point.label}</span>
      {point.rows.map((r) => (
        <span key={r.name} className="flex items-baseline justify-between gap-4 whitespace-nowrap">
          <span className="num text-text">{r.text}</span>
          <span className="text-muted">{r.name}</span>
        </span>
      ))}
    </div>
  );
}

/** The same numbers as a table, for a screen reader: a chart is never the only way to a value. */
function DataTable({ name, points }: { name: string; points: ChartPoint[] }) {
  // Wrapped: a table ignores the 1px box of sr-only and would widen the page on a phone.
  return (
    <div className="sr-only">
    <table>
      <caption>{name}</caption>
      <tbody>
        {points.map((p) => (
          <tr key={p.label}>
            <th scope="row">{p.label}</th>
            {p.rows.map((r) => (
              <td key={r.name}>
                {r.text} {r.name}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

/** Which point the pointer or the arrow keys are on; none until the chart is touched. */
function useActive(count: number) {
  const [active, setActive] = useState<number | null>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Escape') return setActive(null);
    if (!step) return;
    e.preventDefault();
    setActive((i) => Math.min(count - 1, Math.max(0, (i ?? (step > 0 ? -1 : count)) + step)));
  };
  return { active, setActive, onKeyDown };
}

/** Which column labels show: all of a few, every second of a dozen (all on a wide screen), every fifth of a month. */
function labelClass(i: number, count: number): string {
  if (count <= 6) return '';
  const last = count - 1;
  if (count <= 14) return (last - i) % 2 ? 'max-sm:invisible' : '';
  const step = Math.ceil(count / 6);
  return (last - i) % step ? 'invisible' : (last - i) % (step * 2) ? 'max-sm:invisible' : '';
}

/** A few evenly spread x labels: the first, the last, and what fits between. */
function axisLabels(points: ChartPoint[], want: number): number[] {
  if (points.length <= want) return points.map((_, i) => i);
  return Array.from({ length: want }, (_, i) => Math.round((i * (points.length - 1)) / (want - 1)));
}

/**
 * One count over time as a line with a light wash under it. The pointer finds the day (a hairline
 * snaps to the nearest one); the arrow keys do the same once the chart has focus.
 */
export function LineChart({ name, points, ticks, className }: ChartProps) {
  const { active, setActive, onKeyDown } = useActive(points.length);
  const top = ticks.at(-1)?.value || 1;
  const last = points.length - 1;
  const x = (i: number) => (last > 0 ? i / last : 0.5);
  const y = (v: number) => Math.min(1, v / top);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${(x(i) * 100).toFixed(2)} ${(100 - y(p.value) * 100).toFixed(2)}`).join(' ');
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.min(last, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * last))));
  };
  const shown = active === null ? null : points[active];
  const labels = axisLabels(points, 4);

  return (
    <figure className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${className ?? ''}`}>
      <div className="h-48">
        <Frame ticks={ticks}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="chart-reveal absolute inset-0 size-full overflow-visible">
            <path d={`${line} L100 100 L0 100 Z`} fill="var(--color-chart-1)" fillOpacity={0.1} />
            <path d={line} fill="none" stroke="var(--color-chart-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {shown && active !== null ? (
            <>
              <span aria-hidden="true" className="absolute inset-y-0 w-px bg-edge" style={{ left: pct(x(active)) }} />
              <span aria-hidden="true" className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-chart-1 ring-2 ring-surface" style={{ left: pct(x(active)), bottom: pct(y(shown.value)) }} />
              <Tooltip point={shown} x={x(active)} y={y(shown.value)} />
            </>
          ) : last >= 0 ? (
            <span aria-hidden="true" className="chart-dot absolute size-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-chart-1 ring-2 ring-surface" style={{ left: pct(x(last)), bottom: pct(y(points[last].value)) }} />
          ) : null}
          <div role="img" aria-label={name} tabIndex={0} onPointerMove={onMove} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onKeyDown={onKeyDown} className="absolute -inset-x-2 inset-y-0 cursor-crosshair rounded-lg" />
        </Frame>
      </div>
      <div aria-hidden="true" className="relative ml-10 h-4 text-xs text-faint">
        {labels.map((i, n) => (
          <span key={i} className={`absolute whitespace-nowrap ${n === 0 ? '' : n === labels.length - 1 ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: pct(x(i)) }}>
            {points[i].short}
          </span>
        ))}
      </div>
      <DataTable name={name} points={points} />
    </figure>
  );
}

/**
 * One amount per period as columns growing from the baseline: thin, round at the data end, with air
 * between them. Each column answers the pointer and the arrow keys with its own numbers.
 */
export function ColumnChart({ name, points, ticks, className }: ChartProps) {
  const { active, setActive, onKeyDown } = useActive(points.length);
  const top = ticks.at(-1)?.value || 1;
  const y = (v: number) => Math.min(1, Math.max(0, v) / top);
  const x = (i: number) => (i + 0.5) / points.length;
  const shown = active === null ? null : points[active];

  return (
    <figure className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${className ?? ''}`}>
      <div className="h-48">
        <Frame ticks={ticks}>
          <div role="img" aria-label={name} tabIndex={0} onKeyDown={onKeyDown} onBlur={() => setActive(null)} onPointerLeave={() => setActive(null)} className="absolute inset-0 flex items-end rounded-lg">
            {points.map((p, i) => (
              <div key={p.label} onPointerEnter={() => setActive(i)} className="flex h-full min-w-0 flex-1 items-end justify-center px-[2px] sm:px-1">
                <span
                  className={`chart-bar w-full max-w-6 rounded-t transition-colors ${active === null || active === i ? 'bg-chart-1' : 'bg-chart-1/45'}`}
                  // A month with any income stays visible beside a much larger one.
                  style={{ height: p.value > 0 ? `max(${pct(y(p.value))}, 2px)` : 0, animationDelay: `${i * 30}ms` }}
                />
              </div>
            ))}
          </div>
          {shown && active !== null ? <Tooltip point={shown} x={x(active)} y={y(shown.value)} /> : null}
        </Frame>
      </div>
      <div aria-hidden="true" className="ml-10 flex text-xs text-faint">
        {points.map((p, i) => (
          // On a phone every second label, so twelve months never collide.
          <span key={p.label} className={`min-w-0 flex-1 overflow-visible text-center whitespace-nowrap ${labelClass(i, points.length)}`}>
            {p.short}
          </span>
        ))}
      </div>
      <DataTable name={name} points={points} />
    </figure>
  );
}

export interface StackedPoint extends ChartPoint {
  /** The column's parts from the baseline up, in the order of `series`. */
  parts: number[];
}

/**
 * Columns of two or more parts stacked from the baseline (website and App Store income), with a 2px gap
 * between the parts and a legend above, so no part is told by colour alone. Like ColumnChart, each
 * column answers the pointer and the arrow keys with all its numbers.
 */
export function StackedColumnChart({ name, points, ticks, series, className }: Omit<ChartProps, 'points'> & { points: StackedPoint[]; series: { label: string; color: string }[] }) {
  const { active, setActive, onKeyDown } = useActive(points.length);
  const top = ticks.at(-1)?.value || 1;
  const x = (i: number) => (i + 0.5) / points.length;
  const shown = active === null ? null : points[active];

  return (
    <figure className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${className ?? ''}`}>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        {series.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </li>
        ))}
      </ul>
      <div className="h-52">
        <Frame ticks={ticks}>
          <div role="img" aria-label={name} tabIndex={0} onKeyDown={onKeyDown} onBlur={() => setActive(null)} onPointerLeave={() => setActive(null)} className="absolute inset-0 flex items-end rounded-lg">
            {points.map((p, i) => (
              <div key={p.label} onPointerEnter={() => setActive(i)} className="flex h-full min-w-0 flex-1 flex-col-reverse items-center justify-start gap-0.5 px-[2px] sm:px-1">
                {p.parts.map((v, k) =>
                  v > 0 ? (
                    <span
                      key={k}
                      className={`chart-bar w-full max-w-6 transition-opacity ${k === p.parts.length - 1 || p.parts.slice(k + 1).every((n) => n <= 0) ? 'rounded-t' : ''} ${active === null || active === i ? '' : 'opacity-45'}`}
                      style={{ height: `max(${pct(Math.min(1, v / top))}, 2px)`, background: series[k]?.color, animationDelay: `${i * 30}ms` }}
                    />
                  ) : null,
                )}
              </div>
            ))}
          </div>
          {shown && active !== null ? <Tooltip point={shown} x={x(active)} y={Math.min(1, shown.value / top)} /> : null}
        </Frame>
      </div>
      <div aria-hidden="true" className="ml-10 flex text-xs text-faint">
        {points.map((p, i) => (
          // Many columns: a label every few, so they never crowd; on a phone half as many again.
          <span key={p.label} className={`min-w-0 flex-1 overflow-visible text-center whitespace-nowrap ${labelClass(i, points.length)}`}>
            {p.short}
          </span>
        ))}
      </div>
      <DataTable name={name} points={points} />
    </figure>
  );
}
