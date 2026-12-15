'use client';

import { useEffect, useMemo, useState } from 'react';
import type { BipedData, BipedRow } from '@/lib/compare/bipeds';
import { COMPARE_LIMIT } from '@/lib/compare/limit';
import { FACT_GROUP, GROUP_ORDER, boundsOf, criterion, scoreAll, settingsToQuery, type GroupKey, type Missing, type Setting } from '@/lib/compare/score';
import { BIPED_TEXT } from '@/lib/i18n/bipeds';
import { localePath, type Lang } from '@/lib/i18n/config';
import { countEvent } from '@/lib/stats/events';
import { ui } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { BipedTable, type SortState } from './BipedTable';
import { bipedCsv } from './csv';
import { Ranking } from './Ranking';
import { ScorePanel } from './ScorePanel';
import './bipeds.css';

/** One colour per weighted criterion, in the order the reader added them; readable on the dark page. */
export const PALETTE = ['#fb923c', '#38bdf8', '#a3e635', '#f472b6', '#facc15', '#a78bfa', '#2dd4bf', '#f87171', '#60a5fa', '#fde68a', '#4ade80', '#e879f9', '#cbd5e1', '#fdba74'];

type StatusFilter = 'all' | 'buy_now' | 'quote' | 'preorder' | 'not_sold' | 'none';
type SizeFilter = 'all' | 'full' | 'small';

export function BipedExplorer({ data, lang, labels, initial }: {
  data: BipedData; lang: Lang; labels: Record<string, string>; initial: { settings: Setting[]; missing: Missing };
}) {
  const t = BIPED_TEXT[lang];
  const [settings, setSettings] = useState<Setting[]>(initial.settings);
  const [missing, setMissing] = useState<Missing>(initial.missing);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [size, setSize] = useState<SizeFilter>('all');
  const [query, setQuery] = useState('');
  const [hideFailed, setHideFailed] = useState(false);
  const [hiddenGroups, setHiddenGroups] = useState<Set<GroupKey>>(new Set());
  const [sort, setSort] = useState<SortState>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const bounds = useMemo(() => boundsOf(data.rows), [data.rows]);
  const scoredList = useMemo(() => scoreAll(data.rows, settings, missing, bounds), [data.rows, settings, missing, bounds]);
  const scored = useMemo(() => new Map(scoredList.map((item) => [item.id, item])), [scoredList]);
  const weighted = settings.filter((setting) => setting.weight > 0 && criterion(setting.key));
  const colors = useMemo(() => new Map(weighted.map((setting, index) => [setting.key, PALETTE[index % PALETTE.length]])), [weighted]);
  const active = weighted.length > 0;
  const hasMust = settings.some((setting) => setting.must !== null && setting.must !== undefined);

  // The address always holds the setup, so "Copy link" and the CSV both point at exactly this scoring.
  useEffect(() => {
    const search = settingsToQuery(settings, missing).toString();
    const next = window.location.pathname + (search ? '?' + search : '');
    if (next !== window.location.pathname + window.location.search) window.history.replaceState(null, '', next);
  }, [settings, missing]);

  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return data.rows.filter((row) => {
      if (status !== 'all' && (status === 'none' ? row.status !== null : row.status !== status)) return false;
      const height = row.values.height;
      if (size === 'full' && !(height !== undefined && height >= 1.5)) return false;
      if (size === 'small' && !(height !== undefined && height < 1.5)) return false;
      if (hideFailed && scored.get(row.id)?.fails.length) return false;
      const text = (row.name + ' ' + row.maker).toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [data.rows, status, size, query, hideFailed, scored]);

  const ordered = useMemo(() => {
    const list = [...filtered];
    const key = sort?.key;
    if (key) {
      const item = criterion(key) ?? (key === 'priceNet' ? criterion('price') : undefined);
      const numeric = (row: BipedRow) => (item ? row.values[item.key] : undefined);
      const text = (row: BipedRow) => (key === 'name' ? row.name : row.facts[key as keyof BipedRow['facts']]?.[0]?.t ?? '');
      list.sort((a, b) => {
        if (key === 'score') return ((scored.get(a.id)?.total ?? -1) - (scored.get(b.id)?.total ?? -1)) * sort.dir;
        const x = numeric(a), y = numeric(b);
        if (item) {
          if (x === undefined && y === undefined) return 0;
          if (x === undefined) return 1;
          if (y === undefined) return -1;
          return (x - y) * sort.dir;
        }
        const p = text(a), q = text(b);
        if (!p && !q) return 0;
        if (!p) return 1;
        if (!q) return -1;
        return p.localeCompare(q, lang) * sort.dir;
      });
    } else if (active) {
      list.sort((a, b) => {
        const x = scored.get(a.id)!, y = scored.get(b.id)!;
        return Number(x.fails.length > 0) - Number(y.fails.length > 0) || (y.total ?? 0) - (x.total ?? 0);
      });
    }
    return list;
  }, [filtered, sort, active, scored, lang]);

  const toggleSelected = (id: string) => setSelected((list) => (list.includes(id) ? list.filter((item) => item !== id) : list.length >= COMPARE_LIMIT ? list : [...list, id]));
  const compareHref = localePath('/compare?' + new URLSearchParams({ ids: selected.join(',') }).toString(), lang);

  const download = () => {
    countEvent('csv_download');
    const csv = bipedCsv({ data, rows: ordered, scored, settings, missing, labels, lang, url: window.location.href });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = (lang === 'de' ? 'zweibeiner-vergleich-' : 'biped-comparison-') + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the address bar still has it */ }
  };

  const chip = (on: boolean) => cn(ui.segmentItem, on && ui.segmentActive);
  const groupsPresent = GROUP_ORDER.filter((group) => data.columns.some((column) => FACT_GROUP[column.key] === group));

  return <div className="bp-root">
    <section className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <ScorePanel settings={settings} setSettings={setSettings} missing={missing} setMissing={setMissing} bounds={bounds} labels={labels} lang={lang} colors={colors} />
      <Ranking rows={data.rows} scored={scored} settings={weighted} colors={colors} labels={labels} lang={lang} />
    </section>

    <section className="mt-10" aria-label={t.filters}>
      <div className="bp-print-hide flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className={ui.segment} role="group" aria-label={t.filters}>
            {(['all', 'buy_now', 'quote', 'preorder', 'not_sold', 'none'] as const).filter((key) => key !== 'none' || data.rows.some((row) => row.status === null)).map((key) =>
              <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)} className={chip(status === key)}>{key === 'all' ? t.all : t.status[key]}</button>)}
          </div>
          <div className={ui.segment} role="group">
            {(['all', 'full', 'small'] as const).map((key) => <button key={key} type="button" aria-pressed={size === key} onClick={() => setSize(key)} className={chip(size === key)}>{t.size[key]}</button>)}
          </div>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} aria-label={t.search} className={cn(ui.input, 'max-w-xs')} />
          {hasMust ? <label className="inline-flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={hideFailed} onChange={(event) => setHideFailed(event.target.checked)} />{t.hideFailed}</label> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow mr-1">{t.groupsShown}</span>
          {groupsPresent.map((group) => {
            const on = !hiddenGroups.has(group);
            return <button key={group} type="button" aria-pressed={on} onClick={() => setHiddenGroups((set) => { const next = new Set(set); if (on) next.add(group); else next.delete(group); return next; })}
              className={cn('rounded-full border px-3 py-1 text-xs transition', on ? 'border-edge-strong bg-card text-foreground' : 'border-edge text-faint line-through')}>{t.groups[group]}</button>;
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">{t.shown(ordered.length, data.rows.length)}</p>
          <div className="flex flex-wrap items-center gap-2">
            {selected.length ? <>
              <a href={compareHref} className={cn(ui.btn, ui.sm)}>{t.compareSelected(selected.length)}</a>
              <button type="button" onClick={() => setSelected([])} className={cn(ui.btnGhost, ui.sm)}>{t.clearSelection}</button>
            </> : null}
            <button type="button" onClick={download} className={cn(ui.btnSecondary, ui.sm)}>{t.download}</button>
            <button type="button" onClick={() => { countEvent('print'); window.print(); }} className={cn(ui.btnSecondary, ui.sm)}>{t.print}</button>
            <button type="button" onClick={copyLink} className={cn(ui.btnGhost, ui.sm)}>{copied ? t.copied : t.copyLink}</button>
          </div>
        </div>
      </div>
      <BipedTable data={data} rows={ordered} scored={scored} active={active} colors={colors} settings={weighted} hiddenGroups={hiddenGroups}
        sort={sort} setSort={setSort} selected={selected} toggleSelected={toggleSelected} labels={labels} lang={lang} />
    </section>

    <details className="card mt-8 p-5 text-sm">
      <summary className="cursor-pointer font-medium">{t.method}</summary>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">{t.methodText.map((line) => <li key={line}>{line}</li>)}</ul>
    </details>
  </div>;
}
