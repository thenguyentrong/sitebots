import type { BipedData, BipedRow, Cell } from '@/lib/compare/bipeds';
import { BIPED_TEXT } from '@/lib/i18n/bipeds';
import type { Lang } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';
import { criterion, type Missing, type Scored, type Setting } from '@/lib/compare/score';

// The download for a buying office: one CSV that Excel opens directly. German Excel reads ";" and
// decimal commas, English Excel ","; a byte-order mark makes both read the umlauts. The file repeats
// the setup (criteria, weights, must-haves) above the table, so it documents how the ranking came about.

const quote = (value: string) => (/[";,\n\r]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value);

export function bipedCsv(options: {
  data: BipedData; rows: BipedRow[]; scored: Map<string, Scored>; settings: Setting[]; missing: Missing;
  labels: Record<string, string>; lang: Lang; url: string;
}): string {
  const { data, rows, scored, settings, missing, labels, lang, url } = options;
  const t = BIPED_TEXT[lang];
  const sep = lang === 'de' ? ';' : ',';
  const num = (value: number, digits = 1) => formatNumber(value, lang, digits).replace(/[  ]/g, ' ');
  const line = (cells: string[]) => cells.map(quote).join(sep);
  const cellText = (cell: Cell | undefined) => (cell ?? []).filter((value) => !value.m).map((value) => value.t + (value.n ? ' (' + value.n + ')' : '')).join(' | ');
  const weighted = settings.filter((setting) => setting.weight > 0);
  const label = (key: string) => t.criterionLabel[key] ?? labels[key] ?? key;

  const out: string[] = [];
  out.push(line([t.csvTitle]));
  out.push(line([t.csvDate, new Date().toISOString().slice(0, 10)]));
  if (data.checkedAt) out.push(line([t.csvChecked, data.checkedAt]));
  out.push(line([url]));
  out.push(line([t.csvWeights]));
  for (const setting of settings) {
    const item = criterion(setting.key);
    const must = setting.must === null || setting.must === undefined ? ''
      : item?.kind === 'bool' ? t.csvMust + ': ' + t.mustYes
        : t.csvMust + ': ' + (item?.kind === 'number' ? (setting.dir === 'down' ? t.atMost : t.atLeast) : t.atLeastLevel) + ' ' + num(setting.must, 2);
    const scale = [setting.zero !== undefined ? t.zeroAt + ' ' + num(setting.zero, 2) : '', setting.ten !== undefined ? t.tenAt + ' ' + num(setting.ten, 2) : ''].filter(Boolean).join(', ');
    out.push(line([label(setting.key), t.weight + ' ' + setting.weight, item?.kind === 'number' ? t.better + ': ' + (setting.dir === 'up' ? t.higher : t.lower) : '', must, scale]));
  }
  out.push(line([t.csvMissing, missing === 'zero' ? t.missingZero : t.missingSkip]));
  out.push('');

  const header = [t.rank, t.score, t.robot, labels.maker ?? 'Maker', ...weighted.map((setting) => label(setting.key) + ' [' + t.points + ']'), t.csvFails,
    ...data.columns.filter((column) => column.key !== 'maker').map((column) => column.label), t.priceNet, t.csvSources];
  out.push(line(header));
  for (const row of rows) {
    const score = scored.get(row.id);
    const sources = [...new Set(Object.values(row.facts).flatMap((cell) => (cell ?? []).flatMap((value) => (value.s === undefined ? [] : [data.sources[value.s].url]))))];
    out.push(line([
      score?.rank ? String(score.rank) : '',
      score?.total !== null && score?.total !== undefined ? num(score.total) : '',
      row.name,
      row.maker,
      ...weighted.map((setting) => { const part = score?.parts.find((p) => p.key === setting.key); return part?.points === null || part?.points === undefined ? '' : num(part.points); }),
      (score?.fails ?? []).map(label).join(', '),
      ...data.columns.filter((column) => column.key !== 'maker').map((column) => cellText(row.facts[column.key])),
      row.values.price !== undefined ? num(row.values.price, 0) : '',
      sources.join(' '),
    ]));
  }
  return '﻿' + out.join('\r\n');
}
