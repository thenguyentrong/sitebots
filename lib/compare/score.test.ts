import { describe, expect, it } from 'vitest';
import { loadMarket } from '@/lib/market/load';
import { isBiped } from './bipeds';
import { marketValues, netEuro, numberIn } from './numbers';
import { boundsOf, ipPoints, meets, points, scoreAll, settingsFromQuery, settingsToQuery, type Setting } from './score';

const rows = [
  { id: 'a', values: { payloadArm: 3, price: 60000, ros2: 1 } },
  { id: 'b', values: { payloadArm: 5, price: 40000, ros2: 0 } },
  { id: 'c', values: { payloadArm: 1 } },
];
const set = (key: Setting['key'], weight: number, extra: Partial<Setting> = {}): Setting => ({ key, weight, dir: key === 'price' ? 'down' : 'up', must: null, ...extra });

describe('weighted scoring', () => {
  it('gives 0 to 10 points linearly between the worst and the best published value', () => {
    const bounds = boundsOf(rows);
    expect(points(set('payloadArm', 1), 1, bounds)).toBe(0);
    expect(points(set('payloadArm', 1), 3, bounds)).toBe(5);
    expect(points(set('payloadArm', 1), 5, bounds)).toBe(10);
    // Lower is better for price: the cheapest gets 10.
    expect(points(set('price', 1), 40000, bounds)).toBe(10);
    expect(points(set('price', 1), 60000, bounds)).toBe(0);
    // The reader's own ends win, and values beyond them stay at 0 or 10.
    expect(points(set('payloadArm', 1, { zero: 0, ten: 2 }), 5, bounds)).toBe(10);
  });

  it('turns weights and points into a total of 0 to 100 and ranks', () => {
    const scored = scoreAll(rows, [set('payloadArm', 3), set('ros2', 1)]);
    const byId = Object.fromEntries(scored.map((row) => [row.id, row]));
    // b: payload 10 pts × 3 + ros2 0 × 1 → 30 of 40 → 75
    expect(byId.b.total).toBe(75);
    // a: payload 5 × 3 + ros2 10 × 1 → 25 of 40 → 62.5
    expect(byId.a.total).toBe(62.5);
    expect(byId.b.rank).toBe(1);
    expect(byId.c.missing).toEqual(['ros2']);
  });

  it('counts a value nobody published as 0, or leaves it out when asked', () => {
    const zero = scoreAll(rows, [set('payloadArm', 1), set('ros2', 1)], 'zero').find((row) => row.id === 'c')!;
    const skip = scoreAll(rows, [set('payloadArm', 1), set('ros2', 1)], 'skip').find((row) => row.id === 'c')!;
    expect(zero.total).toBe(0);
    expect(skip.total).toBe(0);
    const skipB = scoreAll([{ id: 'x', values: { payloadArm: 5 } }, ...rows], [set('payloadArm', 1), set('ros2', 1)], 'skip').find((row) => row.id === 'x')!;
    expect(skipB.total).toBe(100);
  });

  it('fails a must-have on a missing value and keeps the robot out of the ranking', () => {
    expect(meets(set('ros2', 1, { must: 1 }), undefined)).toBe(false);
    expect(meets(set('price', 1, { must: 50000 }), 40000)).toBe(true);
    expect(meets(set('price', 1, { must: 50000 }), 60000)).toBe(false);
    const scored = scoreAll(rows, [set('payloadArm', 1), set('ros2', 0, { must: 1 })]);
    expect(scored.find((row) => row.id === 'b')!.fails).toEqual(['ros2']);
    expect(scored.find((row) => row.id === 'b')!.rank).toBeNull();
    expect(scored.find((row) => row.id === 'a')!.rank).toBe(1);
  });

  it('keeps the whole setup in the address', () => {
    const settings = [set('payloadArm', 8, { must: 2 }), set('price', 5, { zero: 200000, ten: 20000 }), set('weight', 3, { dir: 'up' })];
    const back = settingsFromQuery(settingsToQuery(settings, 'skip'));
    expect(back.missing).toBe('skip');
    expect(back.settings).toEqual(settings.map((setting) => ({ zero: undefined, ten: undefined, ...setting })));
  });

  it('reads IP codes as points', () => {
    expect(ipPoints('IP68')).toBe(10);
    expect(ipPoints('IP54')).toBeCloseTo(6.4, 1);
    expect(ipPoints('IPX4')).toBeCloseTo(2.9, 1);
    expect(ipPoints('none')).toBeNull();
  });
});

describe('numbers from the records', () => {
  it('converts only printed numbers and stated units', () => {
    expect(numberIn({ value: 5, unit: 'km/h' }, 'speed')).toBeCloseTo(1.389, 3);
    expect(numberIn({ value: '120', unit: 'min' }, 'h')).toBe(2);
    expect(numberIn({ value: 'about 2', unit: 'h' }, 'h')).toBeNull();
    expect(numberIn({ value: '0-40', unit: 'C' }, 'plain')).toBeNull();
  });

  it('compares prices without VAT', () => {
    expect(netEuro({ germany: { priceEur: { amount: 119000, basis: 'gross' } } } as never)).toBe(100000);
    expect(netEuro({ germany: { priceEur: { amount: 50000, basis: 'net' } } } as never)).toBe(50000);
  });

  it('has comparable numbers for every two-legged market robot', () => {
    const bipeds = loadMarket().filter(isBiped);
    expect(bipeds.length).toBeGreaterThan(100);
    for (const robot of bipeds) {
      const values = marketValues(robot);
      expect(values.germany).toBeTypeOf('number');
      for (const value of Object.values(values)) expect(Number.isFinite(value)).toBe(true);
    }
    const heights = bipeds.map((robot) => marketValues(robot).height).filter((value) => value !== undefined) as number[];
    expect(Math.min(...heights)).toBeGreaterThan(0.2);
    expect(Math.max(...heights)).toBeLessThan(2.5);
  });
});
