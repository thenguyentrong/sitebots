import type { FactKey } from './facts';

// Weighted scoring (German: Nutzwertanalyse) for the big comparison. The site holds no opinion: the
// reader picks the criteria, their weights and any must-have limits, and this file only does the sums.
// Every criterion gives 0 to 10 points: numbers linearly between a value worth 0 and a value worth 10
// (by default the worst and the best published value of all compared robots), yes/no as 10 or 0, and
// levels (status, proof, product stage) as fixed points. Total = sum of weight × points, scaled to 0-100.
// A value nobody published counts 0 points, or, if the reader says so, leaves that criterion out for
// that robot. Pure functions, used by the page in the browser and by the tests.

export type CriterionKind = 'number' | 'bool' | 'level';
export type Direction = 'up' | 'down';
export type GroupKey = 'body' | 'strength' | 'energy' | 'movement' | 'brain' | 'robust' | 'buying' | 'proof';

export type Criterion = {
  key: FactKey | 'price' | 'sellers';
  /** The table column that shows the published value behind the number. */
  fact: FactKey;
  kind: CriterionKind;
  dir: Direction;
  group: GroupKey;
  unit?: string;
  decimals?: number;
};

export const CRITERIA: readonly Criterion[] = [
  { key: 'height', fact: 'height', kind: 'number', dir: 'up', group: 'body', unit: 'm', decimals: 2 },
  { key: 'weight', fact: 'weight', kind: 'number', dir: 'down', group: 'body', unit: 'kg', decimals: 0 },
  { key: 'dofTotal', fact: 'dofTotal', kind: 'number', dir: 'up', group: 'body', decimals: 0 },
  { key: 'dofArm', fact: 'dofArm', kind: 'number', dir: 'up', group: 'body', decimals: 0 },
  { key: 'dofLeg', fact: 'dofLeg', kind: 'number', dir: 'up', group: 'body', decimals: 0 },
  { key: 'hands', fact: 'hands', kind: 'level', dir: 'up', group: 'body' },
  { key: 'payloadArm', fact: 'payloadArm', kind: 'number', dir: 'up', group: 'strength', unit: 'kg', decimals: 1 },
  { key: 'payloadBoth', fact: 'payloadBoth', kind: 'number', dir: 'up', group: 'strength', unit: 'kg', decimals: 1 },
  { key: 'torque', fact: 'torque', kind: 'number', dir: 'up', group: 'strength', unit: 'Nm', decimals: 0 },
  { key: 'reach', fact: 'reach', kind: 'number', dir: 'up', group: 'strength', unit: 'm', decimals: 2 },
  { key: 'runtime', fact: 'runtime', kind: 'number', dir: 'up', group: 'energy', unit: 'h', decimals: 1 },
  { key: 'charging', fact: 'charging', kind: 'number', dir: 'down', group: 'energy', unit: 'h', decimals: 1 },
  { key: 'battery', fact: 'battery', kind: 'number', dir: 'up', group: 'energy', unit: 'Wh', decimals: 0 },
  { key: 'swap', fact: 'swap', kind: 'bool', dir: 'up', group: 'energy' },
  { key: 'speed', fact: 'speed', kind: 'number', dir: 'up', group: 'movement', unit: 'm/s', decimals: 2 },
  { key: 'stairs', fact: 'stairs', kind: 'bool', dir: 'up', group: 'movement' },
  { key: 'rough', fact: 'rough', kind: 'bool', dir: 'up', group: 'movement' },
  { key: 'outdoors', fact: 'outdoors', kind: 'bool', dir: 'up', group: 'movement' },
  { key: 'slope', fact: 'slope', kind: 'number', dir: 'up', group: 'movement', unit: '°', decimals: 0 },
  { key: 'step', fact: 'step', kind: 'number', dir: 'up', group: 'movement', unit: 'cm', decimals: 0 },
  { key: 'tops', fact: 'tops', kind: 'number', dir: 'up', group: 'brain', unit: 'TOPS', decimals: 0 },
  { key: 'lidar', fact: 'lidar', kind: 'bool', dir: 'up', group: 'brain' },
  { key: 'sdk', fact: 'sdk', kind: 'bool', dir: 'up', group: 'brain' },
  { key: 'ros2', fact: 'ros2', kind: 'bool', dir: 'up', group: 'brain' },
  { key: 'lowLevel', fact: 'lowLevel', kind: 'bool', dir: 'up', group: 'brain' },
  { key: 'sim', fact: 'sim', kind: 'bool', dir: 'up', group: 'brain' },
  { key: 'ip', fact: 'ip', kind: 'level', dir: 'up', group: 'robust' },
  { key: 'noise', fact: 'noise', kind: 'number', dir: 'down', group: 'robust', unit: 'dB', decimals: 0 },
  { key: 'germany', fact: 'germany', kind: 'level', dir: 'up', group: 'buying' },
  { key: 'price', fact: 'price', kind: 'number', dir: 'down', group: 'buying', unit: '€', decimals: 0 },
  { key: 'sellers', fact: 'sellers', kind: 'number', dir: 'up', group: 'buying', decimals: 0 },
  { key: 'warranty', fact: 'warranty', kind: 'number', dir: 'up', group: 'buying', unit: 'mo', decimals: 0 },
  { key: 'ce', fact: 'ce', kind: 'bool', dir: 'up', group: 'buying' },
  { key: 'lifecycle', fact: 'lifecycle', kind: 'level', dir: 'up', group: 'proof' },
  { key: 'proof', fact: 'proof', kind: 'level', dir: 'up', group: 'proof' },
];

export type CriterionKey = Criterion['key'];

/** Where each table column sits, so the reader can fold groups of columns away. */
export const FACT_GROUP: Partial<Record<FactKey, GroupKey>> = {
  height: 'body', weight: 'body', arms: 'body', hands: 'body', dofTotal: 'body', dofArm: 'body', dofLeg: 'body', dofHand: 'body',
  payloadArm: 'strength', payloadBoth: 'strength', carry: 'strength', reach: 'strength', torque: 'strength',
  runtime: 'energy', charging: 'energy', battery: 'energy', swap: 'energy',
  speed: 'movement', stairs: 'movement', rough: 'movement', outdoors: 'movement', slope: 'movement', step: 'movement',
  compute: 'brain', tops: 'brain', sensors: 'brain', lidar: 'brain', sdk: 'brain', ros2: 'brain', lowLevel: 'brain', sim: 'brain',
  ip: 'robust', temperature: 'robust', noise: 'robust',
  germany: 'buying', price: 'buying', sellers: 'buying', warranty: 'buying', ce: 'buying',
  lifecycle: 'proof', proof: 'proof',
};
export const GROUP_ORDER: GroupKey[] = ['body', 'strength', 'energy', 'movement', 'brain', 'robust', 'buying', 'proof'];
export const criterion = (key: string) => CRITERIA.find((item) => item.key === key);

/** Fixed points of the level criteria, so "Buy now" is worth the same on every visit. */
export const LEVEL_POINTS = {
  germany: { buy_now: 10, quote: 7, preorder: 5, not_sold: 0 },
  lifecycle: { shipping: 10, preorder: 6, pilot_only: 4, prototype: 2, discontinued: 0 },
  proof: { deployment: 10, pilot: 7, demo: 4, claim: 1, none: 0 },
  hands: { dexterous: 10, gripper: 5, tool: 5, optional: 2, none: 0 },
} as const;

/** IP code to points: dust and water digits together, IP68 and above = 10. "IPX4" counts the water digit only. */
export function ipPoints(code: string | null | undefined): number | null {
  const match = String(code ?? '').toUpperCase().match(/IP\s?([0-6X])([0-9X])/);
  if (!match) return null;
  const solid = match[1] === 'X' ? 0 : Number(match[1]);
  const liquid = match[2] === 'X' ? 0 : Number(match[2]);
  return Math.min(10, Math.round(((solid + liquid) / 14) * 100) / 10);
}

/** One robot's comparable numbers: a number, a boolean as 1/0, a level as its points. Missing = absent. */
export type Values = Partial<Record<CriterionKey, number>>;

export type Setting = {
  key: CriterionKey;
  /** 0 to 10; 0 keeps the criterion visible but without effect. */
  weight: number;
  dir: Direction;
  /** The value worth 0 points and the value worth 10 points (numbers only). */
  zero?: number;
  ten?: number;
  /** Must-have: numbers "at least" (up) or "at most" (down), yes/no "must be yes", levels "at least these points". */
  must?: number | null;
};

export type Missing = 'zero' | 'skip';

export type Bounds = Record<string, { min: number; max: number; count: number }>;

/** The lowest and highest published value of each criterion among these robots. */
export function boundsOf(rows: { values: Values }[]): Bounds {
  const out: Bounds = {};
  for (const { key } of CRITERIA) {
    const list = rows.map((row) => row.values[key]).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
    if (list.length) out[key] = { min: Math.min(...list), max: Math.max(...list), count: list.length };
  }
  return out;
}

/** The 0-points and 10-points values of a number criterion: the reader's, else worst and best published. */
export function scale(setting: Setting, bounds: Bounds): { zero: number; ten: number } | null {
  const range = bounds[setting.key];
  const worst = range ? (setting.dir === 'up' ? range.min : range.max) : undefined;
  const best = range ? (setting.dir === 'up' ? range.max : range.min) : undefined;
  const zero = setting.zero ?? worst;
  const ten = setting.ten ?? best;
  return zero === undefined || ten === undefined ? null : { zero, ten };
}

/** Points 0-10 for one value, or null when nothing was published. */
export function points(setting: Setting, value: number | undefined, bounds: Bounds): number | null {
  if (value === undefined || !Number.isFinite(value)) return null;
  const item = criterion(setting.key);
  if (!item) return null;
  if (item.kind === 'bool') return (setting.dir === 'up' ? value > 0 : value <= 0) ? 10 : 0;
  if (item.kind === 'level') return Math.max(0, Math.min(10, value));
  const range = scale(setting, bounds);
  if (!range) return null;
  if (range.ten === range.zero) return value === range.ten ? 10 : value > range.ten === (setting.dir === 'up') ? 10 : 0;
  return Math.max(0, Math.min(10, (10 * (value - range.zero)) / (range.ten - range.zero)));
}

/** Does the value meet the must-have? A missing value never does: a buyer cannot accept what nobody published. */
export function meets(setting: Setting, value: number | undefined): boolean {
  if (setting.must === null || setting.must === undefined) return true;
  if (value === undefined || !Number.isFinite(value)) return false;
  const item = criterion(setting.key);
  if (item?.kind === 'bool') return setting.must > 0 ? value > 0 : true;
  if (item?.kind === 'level') return value >= setting.must;
  return setting.dir === 'down' ? value <= setting.must : value >= setting.must;
}

export type Scored = {
  id: string;
  /** 0-100, or null when no criterion has weight. */
  total: number | null;
  /** Each criterion's share of the total (weight × points, already scaled), for the stacked bar. */
  parts: { key: CriterionKey; points: number | null; share: number }[];
  /** Criteria with weight but no published value. */
  missing: CriterionKey[];
  /** Must-haves this robot fails, with "not published" counted as a fail. */
  fails: CriterionKey[];
  rank: number | null;
};

export function scoreAll(rows: { id: string; values: Values }[], settings: Setting[], missing: Missing = 'zero', bounds: Bounds = boundsOf(rows)): Scored[] {
  const weighted = settings.filter((setting) => setting.weight > 0 && criterion(setting.key));
  const scored = rows.map((row): Scored => {
    const fails = settings.filter((setting) => !meets(setting, row.values[setting.key])).map((setting) => setting.key);
    const each = weighted.map((setting) => ({ setting, points: points(setting, row.values[setting.key], bounds) }));
    const counted = missing === 'skip' ? each.filter((item) => item.points !== null) : each;
    const sum = counted.reduce((total, item) => total + item.setting.weight, 0);
    const parts = each.map(({ setting, points: p }) => ({
      key: setting.key,
      points: p,
      share: sum > 0 && (p !== null || missing === 'zero') ? ((p ?? 0) * setting.weight * 10) / sum : 0,
    }));
    return {
      id: row.id,
      total: weighted.length && sum > 0 ? Math.round(parts.reduce((total, part) => total + part.share, 0) * 10) / 10 : weighted.length ? 0 : null,
      parts,
      missing: each.filter((item) => item.points === null).map((item) => item.setting.key),
      fails,
      rank: null,
    };
  });
  const ranked = scored.filter((row) => !row.fails.length && row.total !== null).sort((a, b) => b.total! - a.total!);
  ranked.forEach((row, index) => { row.rank = index > 0 && ranked[index - 1].total === row.total ? ranked[index - 1].rank : index + 1; });
  return scored;
}

/** Ready-made starting points. They only fill the weights; the reader changes anything. */
export const PRESETS: Record<'buyNow' | 'research' | 'site', Partial<Record<CriterionKey, number>>> = {
  buyNow: { germany: 10, price: 8, sellers: 5, warranty: 3, ce: 3, lifecycle: 5, proof: 4 },
  research: { dofArm: 6, hands: 6, payloadArm: 6, runtime: 4, tops: 5, sdk: 4, lowLevel: 8, ros2: 5, sim: 5, germany: 6, price: 6 },
  site: { payloadArm: 8, runtime: 8, ip: 8, outdoors: 6, stairs: 6, rough: 6, speed: 3, proof: 8, germany: 5, price: 4 },
};

// The page keeps the whole setup in its address, so a scored view can be sent and opened again exactly.
//   w=payloadArm:8,runtime:5  must=height:1.5,germany:7  dir=weight:up  zero=price:200000  ten=price:20000  missing=skip
export function settingsToQuery(settings: Setting[], missing: Missing): URLSearchParams {
  const query = new URLSearchParams();
  const pairs = (pick: (setting: Setting) => number | string | null | undefined) =>
    settings.flatMap((setting) => { const value = pick(setting); return value === null || value === undefined ? [] : [setting.key + ':' + value]; }).join(',');
  const put = (name: string, value: string) => { if (value) query.set(name, value); };
  put('w', pairs((setting) => setting.weight));
  put('must', pairs((setting) => setting.must));
  put('dir', pairs((setting) => (setting.dir !== criterion(setting.key)?.dir ? setting.dir : null)));
  put('zero', pairs((setting) => setting.zero));
  put('ten', pairs((setting) => setting.ten));
  if (missing === 'skip') query.set('missing', 'skip');
  return query;
}

export function settingsFromQuery(query: URLSearchParams): { settings: Setting[]; missing: Missing } {
  const read = (name: string) => new Map((query.get(name) ?? '').split(',').flatMap((pair) => {
    const [key, raw] = pair.split(':');
    return key && raw !== undefined && criterion(key) ? [[key, raw] as const] : [];
  }));
  const weights = read('w'), musts = read('must'), dirs = read('dir'), zeros = read('zero'), tens = read('ten');
  const num = (raw: string | undefined) => (raw !== undefined && raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : undefined);
  const keys = [...new Set([...weights.keys(), ...musts.keys()])];
  const settings = keys.map((key): Setting => ({
    key: key as CriterionKey,
    weight: Math.max(0, Math.min(10, num(weights.get(key)) ?? 0)),
    dir: dirs.get(key) === 'up' || dirs.get(key) === 'down' ? (dirs.get(key) as Direction) : criterion(key)!.dir,
    zero: num(zeros.get(key)),
    ten: num(tens.get(key)),
    must: num(musts.get(key)) ?? null,
  }));
  return { settings, missing: query.get('missing') === 'skip' ? 'skip' : 'zero' };
}
