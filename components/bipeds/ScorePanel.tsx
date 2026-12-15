'use client';

import { CRITERIA, GROUP_ORDER, LEVEL_POINTS, PRESETS, criterion, scale, type Bounds, type CriterionKey, type Missing, type Setting } from '@/lib/compare/score';
import { BIPED_TEXT } from '@/lib/i18n/bipeds';
import type { Lang } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';
import { countEvent } from '@/lib/stats/events';
import { ui } from '@/lib/ui';
import { cn } from '@/lib/utils';

/** The reader's criteria: weight, which way is better, the 0- and 10-point ends, and an optional must-have. */
export function ScorePanel({ settings, setSettings, missing, setMissing, bounds, labels, lang, colors }: {
  settings: Setting[]; setSettings: (next: Setting[] | ((list: Setting[]) => Setting[])) => void; missing: Missing; setMissing: (value: Missing) => void;
  bounds: Bounds; labels: Record<string, string>; lang: Lang; colors: Map<string, string>;
}) {
  const t = BIPED_TEXT[lang];
  const label = (key: string) => t.criterionLabel[key] ?? labels[key] ?? key;
  const total = settings.reduce((sum, setting) => sum + setting.weight, 0);
  const update = (key: CriterionKey, change: Partial<Setting>) => setSettings((list) => list.map((setting) => (setting.key === key ? { ...setting, ...change } : setting)));
  const remove = (key: CriterionKey) => setSettings((list) => list.filter((setting) => setting.key !== key));
  const add = (key: CriterionKey) => setSettings((list) => (list.some((setting) => setting.key === key) ? list : [...list, { key, weight: 5, dir: criterion(key)!.dir, must: null }]));
  const preset = (name: keyof typeof PRESETS | 'clear') => {
    countEvent(`preset_${name}`);
    setSettings(name === 'clear' ? [] : Object.entries(PRESETS[name]).map(([key, weight]) => ({ key: key as CriterionKey, weight: weight!, dir: criterion(key)!.dir, must: null })));
  };
  const unused = CRITERIA.filter((item) => !settings.some((setting) => setting.key === item.key));
  const num = (value: number, digits = 2) => formatNumber(value, lang, digits);
  const parse = (raw: string) => (raw.trim() === '' ? undefined : Number(raw.replace(',', '.')));

  return <div className="card p-5" data-score-panel>
    <h2 className="text-lg font-semibold tracking-tight">{t.scoring}</h2>
    <p className="mt-1 text-sm text-muted">{t.scoringHint}</p>

    <div className="bp-print-hide mt-4 flex flex-wrap items-center gap-2">
      <span className="eyebrow mr-1">{t.presets}</span>
      {(['buyNow', 'research', 'site', 'clear'] as const).map((name) => <button key={name} type="button" onClick={() => preset(name)} className={cn(ui.btnSecondary, ui.sm)}>{t.presetNames[name]}</button>)}
    </div>

    {settings.length ? <ul className="mt-5 space-y-3">
      {settings.map((setting) => {
        const item = criterion(setting.key)!;
        const range = item.kind === 'number' ? scale(setting, bounds) : null;
        const share = total > 0 ? (setting.weight / total) * 100 : 0;
        const color = colors.get(setting.key);
        return <li key={setting.key} className="rounded-xl border border-edge bg-subtle/40 p-3" data-criterion={setting.key}>
          <div className="flex items-center gap-2">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color ?? 'var(--edge-strong)' }} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{label(setting.key)}</span>
            <span className="num text-xs text-muted">{setting.weight > 0 ? t.share(formatNumber(share, lang, 0) + ' %') : ''}</span>
            <button type="button" onClick={() => remove(setting.key)} className="bp-print-hide text-xs text-faint underline-offset-2 hover:text-foreground hover:underline" aria-label={t.remove + ' ' + label(setting.key)}>×</button>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <label className="text-xs text-muted" htmlFor={'w-' + setting.key}>{t.weight}</label>
            <input id={'w-' + setting.key} type="range" min={0} max={10} step={1} value={setting.weight} onChange={(event) => update(setting.key, { weight: Number(event.target.value) })} className="bp-range flex-1" style={{ accentColor: color ?? 'var(--accent)' }} />
            <span className="num w-5 text-right text-sm font-semibold">{setting.weight}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
            {item.kind === 'number' ? <>
              <span className="inline-flex items-center gap-1">{t.better}:
                <button type="button" onClick={() => update(setting.key, { dir: setting.dir === 'up' ? 'down' : 'up', zero: undefined, ten: undefined })} className="rounded-md border border-edge bg-card px-1.5 py-0.5 text-foreground hover:border-edge-strong">{setting.dir === 'up' ? '↑ ' + t.higher : '↓ ' + t.lower}</button>
              </span>
              <span className="inline-flex items-center gap-1">{t.zeroAt}
                <input type="number" step="any" value={setting.zero ?? ''} placeholder={range ? num(range.zero) : ''} onChange={(event) => update(setting.key, { zero: parse(event.target.value) })} className="bp-num" aria-label={t.zeroAt} />
              </span>
              <span className="inline-flex items-center gap-1">{t.tenAt}
                <input type="number" step="any" value={setting.ten ?? ''} placeholder={range ? num(range.ten) : ''} onChange={(event) => update(setting.key, { ten: parse(event.target.value) })} className="bp-num" aria-label={t.tenAt} />
              </span>
              {item.unit ? <span className="text-faint">{item.unit}</span> : null}
            </> : <span className="text-faint">{item.kind === 'bool' ? t.yesNo : t.levelNames[setting.key]}</span>}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-foreground">{t.mustHave}:</span>
            {item.kind === 'bool' ? <label className="inline-flex items-center gap-1.5 text-muted">
              <input type="checkbox" checked={!!setting.must} onChange={(event) => update(setting.key, { must: event.target.checked ? 1 : null })} />{t.mustYes}
            </label> : item.kind === 'level' && setting.key in LEVEL_POINTS ? <select value={setting.must ?? ''} onChange={(event) => update(setting.key, { must: parse(event.target.value) ?? null })} className="rounded-md border border-edge bg-card px-1.5 py-0.5 text-foreground" aria-label={t.mustHave}>
              <option value="">–</option>
              {[...new Set(Object.values(LEVEL_POINTS[setting.key as keyof typeof LEVEL_POINTS]))].filter((p) => p > 0).sort((a, b) => b - a).map((p) => <option key={p} value={p}>{t.atLeastLevel} {p}</option>)}
            </select> : <span className="inline-flex items-center gap-1 text-muted">
              {item.kind === 'level' ? t.atLeastLevel : setting.dir === 'down' ? t.atMost : t.atLeast}
              <input type="number" step="any" value={setting.must ?? ''} placeholder="–" onChange={(event) => update(setting.key, { must: parse(event.target.value) ?? null })} className="bp-num" aria-label={t.mustHave} />
              {item.unit ?? ''}
            </span>}
          </div>
        </li>;
      })}
    </ul> : <p className="mt-5 rounded-xl border border-dashed border-edge p-4 text-sm text-muted">{t.none}</p>}

    {unused.length ? <div className="bp-print-hide mt-4">
      <label className="label mb-1.5 block" htmlFor="bp-add">{t.addCriterion}</label>
      <select id="bp-add" value="" onChange={(event) => { if (event.target.value) add(event.target.value as CriterionKey); }} className={ui.select}>
        <option value="">{t.addCriterion} …</option>
        {GROUP_ORDER.map((group) => {
          const items = unused.filter((item) => item.group === group);
          return items.length ? <optgroup key={group} label={t.groups[group]}>{items.map((item) => <option key={item.key} value={item.key}>{label(item.key)}</option>)}</optgroup> : null;
        })}
      </select>
    </div> : null}

    <fieldset className="mt-5 text-sm">
      <legend className="text-muted">{t.missingLabel}</legend>
      <div className={cn(ui.segment, 'mt-1.5')}>
        {(['zero', 'skip'] as const).map((value) => <button key={value} type="button" aria-pressed={missing === value} onClick={() => setMissing(value)} className={cn(ui.segmentItem, 'text-xs', missing === value && ui.segmentActive)}>{value === 'zero' ? t.missingZero : t.missingSkip}</button>)}
      </div>
    </fieldset>
  </div>;
}
