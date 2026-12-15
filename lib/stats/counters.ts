import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { get, put } from '@vercel/blob';
import { counted, setCount } from '@/lib/chat/store';
import { STAT_EVENTS, type StatEvent } from './events';

// Daily totals for the comparison pages. Live, a count first goes to the runtime cache (no file write per
// click), and a nightly job copies yesterday's totals into one private file per month. On the owner's own
// machine the count goes straight into a file under .cache/stats.

export type DayCounts = Partial<Record<StatEvent, number>>;
export type MonthFile = { days: Record<string, DayCounts> };

export type CounterStore = {
  readMonth(month: string): Promise<MonthFile>;
  writeMonth(month: string, file: MonthFile): Promise<void>;
};

const blobPath = (month: string) => 'stats/' + month + '.json';

export const blobCounterStore: CounterStore = {
  async readMonth(month) {
    const found = await get(blobPath(month), { access: 'private', useCache: false }).catch(() => null);
    return found?.statusCode === 200 ? JSON.parse(await new Response(found.stream).text()) as MonthFile : { days: {} };
  },
  async writeMonth(month, file) {
    await put(blobPath(month), JSON.stringify(file), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60 });
  },
};

export function diskCounterStore(folder: string): CounterStore {
  const file = (month: string) => join(folder, month + '.json');
  return {
    async readMonth(month) { return JSON.parse(await readFile(file(month), 'utf8').catch(() => '{"days":{}}')) as MonthFile; },
    async writeMonth(month, data) { await mkdir(folder, { recursive: true }); await writeFile(file(month), JSON.stringify(data)); },
  };
}

const live = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const counterStore = () => live() ? blobCounterStore : diskCounterStore(join(process.cwd(), '.cache', 'stats'));

export const dayOf = (now: Date) => now.toISOString().slice(0, 10);
const cacheKey = (day: string, event: StatEvent) => 'stat-' + day + '-' + event;
// A script hammering the route cannot push a day past this, so a fake spike stays visible as one.
const DAILY_CAP = 100_000;
const THREE_DAYS = 3 * 24 * 3600;

/** One more of this event today. Not atomic: two clicks in the same instant can count as one. */
export async function bump(event: StatEvent, now = new Date(), store = counterStore(), cache = live()): Promise<void> {
  const day = dayOf(now);
  if (cache) {
    const key = cacheKey(day, event);
    const current = await counted(key);
    if (current < DAILY_CAP) await setCount(key, current + 1, THREE_DAYS);
    return;
  }
  const month = day.slice(0, 7);
  const file = await store.readMonth(month);
  const counts = file.days[day] ?? {};
  counts[event] = Math.min(DAILY_CAP, (counts[event] ?? 0) + 1);
  file.days[day] = counts;
  await store.writeMonth(month, file);
}

async function cachedDay(day: string): Promise<DayCounts> {
  const values = await Promise.all(STAT_EVENTS.map(async (event) => [event, await counted(cacheKey(day, event))] as const));
  return Object.fromEntries(values.filter(([, count]) => count > 0));
}

/** The higher of two counts per event, so running the copy twice, or reading both places, never adds up twice. */
export function mergeCounts(a: DayCounts = {}, b: DayCounts = {}): DayCounts {
  const out: DayCounts = { ...a };
  for (const event of STAT_EVENTS) if (b[event] !== undefined) out[event] = Math.max(out[event] ?? 0, b[event]!);
  return out;
}

/** The nightly copy from the runtime cache into the month file. Safe to run more than once. */
export async function flushDay(day: string, store = counterStore(), read: (day: string) => Promise<DayCounts> = cachedDay): Promise<DayCounts> {
  const counts = await read(day);
  if (!Object.keys(counts).length) return counts;
  const month = day.slice(0, 7);
  const file = await store.readMonth(month);
  file.days[day] = mergeCounts(file.days[day], counts);
  await store.writeMonth(month, file);
  return counts;
}

/** Totals for the given days. Live, today and yesterday also come from the cache, where they may not be copied yet. */
export async function readDays(days: string[], store = counterStore(), cache = live()): Promise<Record<string, DayCounts>> {
  const months = [...new Set(days.map((day) => day.slice(0, 7)))];
  const files = new Map(await Promise.all(months.map(async (month) => [month, await store.readMonth(month)] as const)));
  const recent = cache ? new Set(days.slice(-2)) : new Set<string>();
  return Object.fromEntries(await Promise.all(days.map(async (day) => {
    const stored = files.get(day.slice(0, 7))?.days[day] ?? {};
    return [day, recent.has(day) ? mergeCounts(stored, await cachedDay(day)) : stored] as const;
  })));
}
