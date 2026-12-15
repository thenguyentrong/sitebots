import { describe, expect, it } from 'vitest';
import type { Account } from '@/lib/chat/accounts';
import type { Chat } from '@/lib/chat/store';
import type { ChatOption } from '@/lib/chat/tools';
import { compareStats, jobsLookedUp, lastDays, usageStats, weekStart } from './usage';

const now = new Date('2026-12-15T12:00:00Z'); // a Tuesday

const option = (name: string) => ({ name }) as ChatOption;
const chat = (id: string, startedAt: string, extra: Partial<Chat> = {}): Chat => ({
  id, title: 'secret question ' + id, startedAt, lastAt: startedAt, brief: [], options: null, leftOut: [],
  messages: [{ role: 'user', content: 'my email is a@b.de', at: startedAt }, { role: 'assistant', content: 'ok', at: startedAt, costUsd: 0.1 }],
  ...extra,
});
const account = (uid: string, createdAt: string, months: Record<string, number> = {}, chats: string[] = []): Account => ({ uid, provider: 'google', createdAt, months, chats });

describe('weekStart', () => {
  it('goes back to Monday, also from a Sunday', () => {
    expect(weekStart(now).toISOString()).toBe('2026-12-14T00:00:00.000Z');
    expect(weekStart(new Date('2026-12-20T23:59:00Z')).toISOString()).toBe('2026-12-14T00:00:00.000Z');
  });
});

describe('jobsLookedUp', () => {
  it('reads the job titles from both languages and nothing else', () => {
    expect(jobsLookedUp(['Checked Handle full OSB and gypsum boards: 2 robots to order', 'Handle full OSB and gypsum boards geprüft: 0 bestellbar', 'Checked Lay tiles: 1 robot to order', 'Checked the rules', 'Regeln geprüft', 'Aufgabe nachgeschlagen: boards']))
      .toEqual(['Handle full OSB and gypsum boards', 'Handle full OSB and gypsum boards', 'Lay tiles']);
  });
});

describe('usageStats', () => {
  const chats = [
    chat('a', '2026-12-15T08:00:00Z', { options: [option('Unitree A2'), option('Befard XC400')], messages: [{ role: 'user', content: 'x', at: '' }, { role: 'assistant', content: 'y', at: '', costUsd: 1, trace: ['Checked Lay tiles: 1 robot to order', 'Checked Lay tiles: 1 robot to order'] }] }),
    chat('b', '2026-12-10T08:00:00Z', { options: [option('Unitree A2')], paidBy: 'own_key', messages: [{ role: 'user', content: 'x', at: '', }, { role: 'assistant', content: 'y', at: '', costUsd: 5 }] }),
    chat('c', '2026-12-03T08:00:00Z'),
    chat('d', '2026-12-15T11:30:00Z'),
    chat('e', '2026-09-01T08:00:00Z'),
  ];
  const accounts = [account('1', '2026-12-14T09:00:00Z', { '2026-12': 3 }, ['a', 'b']), account('2', '2026-12-04T09:00:00Z', { '2026-12': 1 }, ['c']), account('3', '2026-11-01T09:00:00Z')];
  const stats = usageStats(chats, accounts, now);

  it('puts chats and new accounts into their weeks, newest week last', () => {
    expect(stats.weeks).toHaveLength(12);
    expect(stats.weeks.at(-1)).toEqual({ start: '2026-12-14', chats: 2, questions: 2, newAccounts: 1 });
    expect(stats.weeks.at(-2)).toMatchObject({ start: '2026-12-07', chats: 1 });
    expect(stats.weeks.at(-3)).toMatchObject({ start: '2026-11-30', chats: 1, newAccounts: 1 });
    // September is older than twelve weeks.
    expect(stats.weeks.reduce((sum, week) => sum + week.chats, 0)).toBe(4);
  });

  it('compares the last seven days with the seven before', () => {
    expect(stats.last7).toEqual({ chats: 3, chatsBefore: 1, newAccounts: 1, newAccountsBefore: 1, questions: 3 });
  });

  it('leaves out what visitors paid with their own key', () => {
    expect(stats.month.costUsd).toBeCloseTo(1 + 0.1 + 0.1);
    expect(stats.month.ownKeyChats).toBe(1);
    expect(stats.month.usedAllFree).toBe(1);
  });

  it('tells chats that ended without cards from ones still going', () => {
    expect(stats.outcome).toEqual({ withSuggestion: 2, withoutSuggestion: 2, open: 1 });
  });

  it('counts each robot and job once per chat', () => {
    expect(stats.robots).toEqual([{ name: 'Unitree A2', count: 2 }, { name: 'Befard XC400', count: 1 }]);
    expect(stats.jobs).toEqual([{ name: 'Lay tiles', count: 1 }]);
  });

  it('counts accounts that came back for a second chat', () => {
    expect(stats.accounts).toEqual({ total: 3, cameBack: 1 });
  });

  it('never carries what people wrote', () => {
    const text = JSON.stringify(stats);
    expect(text).not.toContain('secret question');
    expect(text).not.toContain('a@b.de');
  });
});

describe('compareStats', () => {
  it('adds up the days in order', () => {
    const stats = compareStats({ '2026-12-15': { bipeds_view: 3, csv_download: 1 }, '2026-12-14': { bipeds_view: 2, compare_view: 4, preset_site: 2 } });
    expect(stats.days).toEqual([{ day: '2026-12-14', views: 6 }, { day: '2026-12-15', views: 3 }]);
    expect(stats.totals).toMatchObject({ bipeds_view: 5, compare_view: 4, preset_site: 2, csv_download: 1, print: 0 });
  });
});

describe('lastDays', () => {
  it('ends today and runs oldest first', () => {
    expect(lastDays(3, now)).toEqual(['2026-12-13', '2026-12-14', '2026-12-15']);
  });
});
