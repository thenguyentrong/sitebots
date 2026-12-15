'use client';

import { useState } from 'react';

// The owner's charts. One series each, in the site's orange (#ea580c passes the colour checks on the
// dark card; the lighter #fb923c is too light for a mark there). Every value is also in the table under
// the chart or written next to its bar, so the hover box only adds, it never hides anything.

const MARK = '#ea580c';
const MARK_HOVER = '#f97316';

export type Point = { label: string; long: string; value: number };

/** A round top for the axis: 1, 2 or 5 times a power of ten, at least 4 so a quiet week still reads. */
function niceMax(value: number): number {
  const target = Math.max(4, value);
  const power = 10 ** Math.floor(Math.log10(target));
  return [1, 2, 5, 10].map((step) => step * power).find((step) => step >= target)!;
}

const fmt = (value: number) => value.toLocaleString('en-GB');

/** Centred over its column, except near the edges, where it lines up with the edge so it is never cut off. */
function edgeSafe(index: number, count: number): React.CSSProperties {
  const at = (index + 0.5) / count;
  if (at < 0.2) return { left: 0 };
  if (at > 0.8) return { right: 0 };
  return { left: at * 100 + '%', transform: 'translateX(-50%)' };
}

export function ColumnChart({ points, unit, height = 150, labelEvery = 3 }: { points: Point[]; unit: [string, string]; height?: number; labelEvery?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const top = niceMax(Math.max(0, ...points.map((point) => point.value)));
  const ticks = [top, top / 2, 0];
  const last = points.length - 1;
  const word = (value: number) => (value === 1 ? unit[0] : unit[1]);

  return <figure className="m-0">
    <div className="flex gap-2">
      <div className="num relative w-7 shrink-0 text-right text-[11px] text-faint" style={{ height }} aria-hidden>
        {ticks.map((tick, index) => <span key={index} className="absolute right-0 -translate-y-1/2" style={{ top: (index / 2) * height }}>{fmt(tick)}</span>)}
      </div>
      <div className="relative min-w-0 flex-1">
        <div className="relative" style={{ height }}>
          {ticks.map((_, index) => <div key={index} className="absolute inset-x-0 border-t border-edge" style={{ top: (index / 2) * height }} aria-hidden />)}
          <ul className="absolute inset-0 m-0 flex list-none p-0" onPointerLeave={() => setActive(null)}>
            {points.map((point, index) => {
              const size = (point.value / top) * height;
              return <li key={point.long} tabIndex={0} aria-label={point.long + ': ' + fmt(point.value) + ' ' + word(point.value)}
                onPointerEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)}
                className="relative flex h-full flex-1 cursor-default items-end justify-center outline-none focus-visible:bg-subtle">
                {point.value > 0 ? <span className="block w-[60%] max-w-6 rounded-t-[4px] transition-colors" style={{ height: size, background: active === index ? MARK_HOVER : MARK }} /> : null}
                {index === last && active === null ? <span className="num absolute left-1/2 -translate-x-1/2 text-xs font-medium text-foreground" style={{ bottom: size + 4 }}>{fmt(point.value)}</span> : null}
              </li>;
            })}
          </ul>
          {active !== null ? <div role="tooltip" className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-edge-strong bg-background px-2.5 py-1.5 shadow-lg"
            style={{ bottom: (points[active].value / top) * height + 8, ...edgeSafe(active, points.length) }}>
            <span className="num block text-sm font-semibold">{fmt(points[active].value)} {word(points[active].value)}</span>
            <span className="block text-xs text-muted">{points[active].long}</span>
          </div> : null}
        </div>
        <div className="num mt-1.5 flex text-[11px] text-faint" aria-hidden>
          {points.map((point, index) => <span key={point.long} className="flex flex-1 justify-center whitespace-nowrap">{index === last || (last - index) % labelEvery === 0 ? point.label : ''}</span>)}
        </div>
      </div>
    </div>
    <details className="mt-3 text-xs text-muted">
      <summary className="cursor-pointer select-none hover:text-foreground">Show as table</summary>
      <table className="num mt-2 w-full border-collapse">
        <tbody>{points.map((point) => <tr key={point.long} className="border-t border-edge/60"><td className="py-1">{point.long}</td><td className="py-1 text-right text-foreground">{fmt(point.value)}</td></tr>)}</tbody>
      </table>
    </details>
  </figure>;
}

/** Longest first. Every bar carries its number at the tip, so this is its own table. */
export function RankedBars({ items, of, unit, empty }: { items: { name: string; count: number }[]; of: number; unit: [string, string]; empty: string }) {
  const [active, setActive] = useState<number | null>(null);
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  const top = Math.max(...items.map((item) => item.count));
  const word = (value: number) => (value === 1 ? unit[0] : unit[1]);

  return <ol className="m-0 list-none space-y-2.5 p-0" onPointerLeave={() => setActive(null)}>
    {items.map((item, index) => <li key={item.name} tabIndex={0} aria-label={item.name + ': ' + fmt(item.count) + ' ' + word(item.count)}
      onPointerEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)}
      className="relative grid cursor-default grid-cols-[minmax(0,11rem)_minmax(0,1fr)] items-center gap-3 rounded-md outline-none focus-visible:bg-subtle sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
      <span className="truncate text-sm" title={item.name}>{item.name}</span>
      <span className="flex items-center gap-2">
        <span className="block h-2.5 rounded-r-[4px] transition-colors" style={{ width: `calc((100% - 2.5rem) * ${item.count / top})`, minWidth: 2, background: active === index ? MARK_HOVER : MARK }} />
        <span className="num text-xs text-muted">{fmt(item.count)}</span>
      </span>
      {active === index ? <span role="tooltip" className={(index === 0 ? 'top-7' : '-top-9') + ' pointer-events-none absolute right-0 z-10 whitespace-nowrap rounded-lg border border-edge-strong bg-background px-2.5 py-1 text-xs shadow-lg'}>
        <span className="num font-semibold text-foreground">{fmt(item.count)} {word(item.count)}</span>
        <span className="text-muted"> · {of ? Math.round((item.count / of) * 100) : 0}% of all {unit[1]}</span>
      </span> : null}
    </li>)}
  </ol>;
}
