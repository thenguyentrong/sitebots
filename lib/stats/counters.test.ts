import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { bump, diskCounterStore, flushDay, mergeCounts, readDays } from './counters';

describe('day counters on disk', () => {
  const folder = mkdtempSync(join(tmpdir(), 'sitebots-stats-'));
  const store = diskCounterStore(folder);
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it('adds one per event and day, in one file per month', async () => {
    const day = new Date('2026-12-15T10:00:00Z');
    await bump('bipeds_view', day, store, false);
    await bump('bipeds_view', day, store, false);
    await bump('csv_download', day, store, false);
    await bump('bipeds_view', new Date('2026-11-30T10:00:00Z'), store, false);
    expect(await readDays(['2026-11-30', '2026-12-14', '2026-12-15'], store, false)).toEqual({
      '2026-11-30': { bipeds_view: 1 },
      '2026-12-14': {},
      '2026-12-15': { bipeds_view: 2, csv_download: 1 },
    });
  });

  it('copies a day from the cache without counting it twice when run again', async () => {
    const fromCache = async () => ({ preset_site: 4, print: 1 });
    await flushDay('2026-12-10', store, fromCache);
    await flushDay('2026-12-10', store, fromCache);
    expect((await readDays(['2026-12-10'], store, false))['2026-12-10']).toEqual({ preset_site: 4, print: 1 });
  });
});

describe('mergeCounts', () => {
  it('keeps the higher count per event', () => {
    expect(mergeCounts({ bipeds_view: 5, print: 1 }, { bipeds_view: 3, csv_download: 2 })).toEqual({ bipeds_view: 5, print: 1, csv_download: 2 });
  });
});
