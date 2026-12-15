'use client';

import { useState } from 'react';
import type { BipedRow } from '@/lib/compare/bipeds';
import type { Scored, Setting } from '@/lib/compare/score';
import { BIPED_TEXT } from '@/lib/i18n/bipeds';
import type { Lang } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

const TOP = 25;

/** Total score as one bar per robot, split into what each criterion brought, so the reason for a rank is visible. */
export function Ranking({ rows, scored, settings, colors, labels, lang }: {
  rows: BipedRow[]; scored: Map<string, Scored>; settings: Setting[]; colors: Map<string, string>; labels: Record<string, string>; lang: Lang;
}) {
  const t = BIPED_TEXT[lang];
  const [all, setAll] = useState(false);
  const label = (key: string) => t.criterionLabel[key] ?? labels[key] ?? key;
  const byId = new Map(rows.map((row) => [row.id, row]));
  const list = [...scored.values()].filter((item) => item.total !== null);
  const passing = list.filter((item) => !item.fails.length).sort((a, b) => b.total! - a.total!);
  const failing = list.filter((item) => item.fails.length);
  const shown = all ? passing : passing.slice(0, TOP);
  const jump = (id: string) => document.getElementById('bp-row-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return <div className="card p-5" data-ranking>
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-semibold tracking-tight">{t.ranking}</h2>
      {settings.length ? <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {settings.map((setting) => <li key={setting.key} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: colors.get(setting.key) }} />{label(setting.key)}
        </li>)}
      </ul> : null}
    </div>

    {!settings.length ? <p className="mt-6 rounded-xl border border-dashed border-edge p-6 text-center text-sm text-muted">{t.rankingEmpty}</p> : <>
      <ol className="mt-5 space-y-1.5">
        {shown.map((item) => {
          const row = byId.get(item.id)!;
          return <li key={item.id}>
            <button type="button" onClick={() => jump(item.id)} className="group grid w-full grid-cols-[2rem_2.25rem_minmax(0,11rem)_minmax(0,1fr)_3rem] items-center gap-2 rounded-lg px-1 py-1 text-left transition hover:bg-subtle">
              <span className="num text-right text-sm text-muted">{item.rank}</span>
              <span className="block h-9 w-9 overflow-hidden rounded-md bg-[#f4f4f5] p-0.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- small local or catalogue thumbnail */}
                {row.picture ? <img src={row.picture} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-full w-full object-contain" /> : null}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium group-hover:underline">{row.name}</span>
                <span className="block truncate text-[11px] text-faint">{item.missing.length ? t.missingValues(item.missing.length, settings.length) : row.maker}</span>
              </span>
              <span className="flex h-4 overflow-hidden rounded-full bg-subtle" aria-hidden>
                {item.parts.filter((part) => part.share > 0).map((part) => <span key={part.key} className="bp-seg h-full" style={{ width: part.share + '%', background: colors.get(part.key) }}
                  title={label(part.key) + ': ' + formatNumber(part.points ?? 0, lang, 1) + ' ' + t.points} />)}
              </span>
              <span className="num text-right text-sm font-semibold">{formatNumber(item.total!, lang, 0)}</span>
            </button>
          </li>;
        })}
      </ol>
      {passing.length > TOP ? <button type="button" onClick={() => setAll((value) => !value)} className="bp-print-hide mt-3 text-sm text-muted underline underline-offset-4 hover:text-foreground">{all ? t.showTop : t.showAll(passing.length)}</button> : null}
      {failing.length ? <details className="mt-5 rounded-xl border border-edge p-3 text-sm">
        <summary className="cursor-pointer text-muted">{t.excluded(failing.length)}</summary>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {failing.map((item) => <li key={item.id} className={cn('truncate text-xs text-muted')}>
            <span className="text-foreground">{byId.get(item.id)?.name}</span> · {t.failsOn} {item.fails.map(label).join(', ')}
          </li>)}
        </ul>
      </details> : null}
    </>}
  </div>;
}
