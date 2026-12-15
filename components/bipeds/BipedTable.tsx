'use client';

import type { BipedData, BipedRow, Cell } from '@/lib/compare/bipeds';
import { FACT_GROUP, GROUP_ORDER, criterion, type GroupKey, type Scored, type Setting } from '@/lib/compare/score';
import { BIPED_TEXT } from '@/lib/i18n/bipeds';
import { localePath, type Lang } from '@/lib/i18n/config';
import { formatEur, formatNumber } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

export type SortState = { key: string; dir: 1 | -1 } | null;

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www[.]/, ''); } catch { return url; } };

/** Robots as rows, every published fact as a column, grouped. The header and the robot column stay put while the rest scrolls. */
export function BipedTable({ data, rows, scored, active, colors, hiddenGroups, sort, setSort, selected, toggleSelected, labels, lang }: {
  data: BipedData; rows: BipedRow[]; scored: Map<string, Scored>; active: boolean; colors: Map<string, string>; settings: Setting[]; hiddenGroups: Set<GroupKey>;
  sort: SortState; setSort: (sort: SortState) => void; selected: string[]; toggleSelected: (id: string) => void; labels: Record<string, string>; lang: Lang;
}) {
  const t = BIPED_TEXT[lang];
  const columns = GROUP_ORDER.flatMap((group) => hiddenGroups.has(group) ? [] : data.columns.filter((column) => FACT_GROUP[column.key] === group).flatMap((column) =>
    column.key === 'price' ? [column, { key: 'priceNet' as const, label: t.priceNet }] : [column]));
  const lead = new Set(GROUP_ORDER.map((group) => columns.find((column) => column.key === 'priceNet' ? false : FACT_GROUP[column.key as keyof typeof FACT_GROUP] === group)?.key));
  const toggleSort = (key: string, numeric: boolean) => setSort(sort?.key === key ? (sort.dir === (numeric ? -1 : 1) ? { key, dir: numeric ? 1 : -1 } : null) : { key, dir: numeric ? -1 : 1 });
  const arrow = (key: string) => (sort?.key === key ? (sort.dir === 1 ? ' ↑' : ' ↓') : '');

  const cell = (values: Cell | undefined) => {
    if (!values?.length) return <span className="text-faint">–</span>;
    return <div className="space-y-1.5">{values.map((value, index) => <div key={index}>
      <p className={cn(value.m ? 'text-faint' : 'num font-medium text-foreground', value.t.length > 60 && 'bp-long')} title={value.t.length > 60 ? value.t : undefined}>{value.t}</p>
      {value.n ? <p className="bp-note text-[11px] leading-snug text-muted" title={value.n}>{value.n}</p> : null}
      {value.s !== undefined ? <a href={data.sources[value.s].url} target="_blank" rel="nofollow noopener noreferrer" title={data.sources[value.s].label}
        className="block truncate text-[10px] leading-snug text-faint hover:text-foreground hover:underline">{data.sources[value.s].label.split(' · ')[0]} · {host(data.sources[value.s].url)} ↗</a> : null}
    </div>)}</div>;
  };

  return <div className="bp-table-wrap card mt-4 overflow-auto" data-biped-table>
    <table className="bp-table border-collapse text-sm">
      <thead>
        <tr>
          <th scope="col" className="bp-sticky-col bp-head bp-robot-col z-30 px-3 py-2 text-left">
            <button type="button" onClick={() => toggleSort('name', false)} className="text-xs font-medium text-muted hover:text-foreground">{t.robot}{arrow('name')}</button>
          </th>
          {active ? <th scope="col" className="bp-head min-w-[9rem] px-3 py-2 text-left">
            <button type="button" onClick={() => toggleSort('score', true)} className="text-xs font-medium text-muted hover:text-foreground">{t.score}{arrow('score')}</button>
          </th> : null}
          {columns.map((column) => {
            const group = FACT_GROUP[(column.key === 'priceNet' ? 'price' : column.key) as keyof typeof FACT_GROUP];
            const numeric = !!criterion(column.key === 'priceNet' ? 'price' : column.key) && criterion(column.key === 'priceNet' ? 'price' : column.key)!.kind !== 'bool';
            const weightColor = colors.get(column.key === 'priceNet' ? 'price' : column.key);
            return <th key={column.key} scope="col" className={cn('bp-head min-w-[9.5rem] max-w-[14rem] px-3 py-2 text-left align-bottom', lead.has(column.key) && 'bp-group-start')}>
              {lead.has(column.key) && group ? <span className="block text-[10px] font-semibold uppercase tracking-wider text-faint">{t.groups[group]}</span> : null}
              <button type="button" onClick={() => toggleSort(column.key, numeric)} className="inline-flex items-center gap-1 text-left text-xs font-medium text-muted hover:text-foreground">
                {weightColor ? <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: weightColor }} /> : null}
                {column.label}{arrow(column.key)}
              </button>
            </th>;
          })}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const score = scored.get(row.id);
          const failed = !!score?.fails.length;
          return <tr key={row.id} id={'bp-row-' + row.id} className={cn('border-t border-edge/60 align-top', failed && 'bp-failed')}>
            <th scope="row" className="bp-sticky-col bp-robot-col z-10 px-3 py-2.5 text-left font-normal">
              <div className="flex items-start gap-2.5">
                <input type="checkbox" checked={selected.includes(row.id)} onChange={() => toggleSelected(row.id)} aria-label={t.select + ' ' + row.name} className="bp-print-hide mt-1" />
                <span className="block h-11 w-11 shrink-0 overflow-hidden rounded-md bg-[#f4f4f5] p-0.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small local or catalogue thumbnail */}
                  {row.picture ? <img src={row.picture} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-full w-full object-contain" /> : null}
                </span>
                <span className="min-w-0">
                  <a href={localePath(row.href, lang)} className="block font-semibold leading-tight hover:underline">{row.name}</a>
                  <span className="block text-xs text-muted">{row.maker}{row.country ? ' · ' + row.country : ''}</span>
                  {row.origin === 'catalogue' ? <span className="mt-0.5 block text-[10px] text-faint" title={t.catalogueNote}>{t.catalogue}</span> : null}
                </span>
              </div>
            </th>
            {active ? <td className="px-3 py-2.5">
              {score?.total !== null && score?.total !== undefined ? <>
                <p className="num font-semibold">{score.rank ? '#' + score.rank + ' · ' : ''}{formatNumber(score.total, lang, 0)}</p>
                <span className="mt-1 flex h-1.5 w-full overflow-hidden rounded-full bg-subtle" aria-hidden>
                  {score.parts.filter((part) => part.share > 0).map((part) => <span key={part.key} className="bp-seg h-full" style={{ width: part.share + '%', background: colors.get(part.key) }} />)}
                </span>
                {failed ? <p className="mt-1 text-[11px] leading-snug text-safety">{t.failsOn} {score.fails.map((key) => t.criterionLabel[key] ?? labels[key] ?? key).join(', ')}</p> : null}
              </> : null}
            </td> : null}
            {columns.map((column) => <td key={column.key} className={cn('max-w-[14rem] px-3 py-2.5', lead.has(column.key) && 'bp-group-start')}>
              {column.key === 'priceNet'
                ? row.values.price !== undefined ? <><p className="num font-medium">{formatEur(row.values.price, lang)}</p>{row.facts.price?.[0]?.t.match(/incl|inkl|gross|brutto/i) ? <p className="text-[11px] text-muted">{t.fromGross}</p> : null}</> : <span className="text-faint">–</span>
                : cell(row.facts[column.key as keyof BipedRow['facts']])}
            </td>)}
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}
