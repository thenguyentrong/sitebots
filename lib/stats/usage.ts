import { FREE_CHATS_PER_MONTH, type Account } from '@/lib/chat/accounts';
import type { Chat } from '@/lib/chat/store';
import type { DayCounts } from './counters';

// The owner's numbers: how much the adviser is used, what it suggests and what it costs. Only counts and
// names from the database leave this file, never what a person wrote.

const DAY = 24 * 3600 * 1000;
// A chat without cards after this long has ended without a suggestion, not paused.
const OPEN_FOR = DAY;

export type Week = { start: string; chats: number; questions: number; newAccounts: number };
export type Ranked = { name: string; count: number };
export type UsageStats = {
  weeks: Week[];
  last7: { chats: number; chatsBefore: number; newAccounts: number; newAccountsBefore: number; questions: number };
  month: { chats: number; costUsd: number; ownKeyChats: number; usedAllFree: number };
  outcome: { withSuggestion: number; withoutSuggestion: number; open: number };
  medianQuestions: number;
  accounts: { total: number; cameBack: number };
  robots: Ranked[];
  jobs: Ranked[];
  chatsRead: number;
};

/** Monday 00:00 UTC of the week the moment falls in. */
export function weekStart(at: Date): Date {
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  return new Date(day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY);
}

const isoDay = (at: Date) => at.toISOString().slice(0, 10);

/** The job titles the adviser checked, read back from its lookup lines in either language. */
export function jobsLookedUp(trace: string[]): string[] {
  return trace.flatMap((line) => {
    const found = /^Checked (.+): \d+ robots? to order$/.exec(line) ?? /^(.+) geprüft: \d+ bestellbar$/.exec(line);
    return found ? [found[1]] : [];
  });
}

function ranked(counts: Map<string, number>, limit: number): Ranked[] {
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, limit);
}

/** Each chat counts a robot or a job once, however often it came up in that chat. */
function tally(chats: Chat[], names: (chat: Chat) => string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const chat of chats) for (const name of new Set(names(chat))) counts.set(name, (counts.get(name) ?? 0) + 1);
  return counts;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const questionsIn = (chat: Chat) => chat.messages.filter((message) => message.role === 'user').length;
const costOf = (chat: Chat) => chat.messages.reduce((sum, message) => sum + (message.costUsd ?? 0), 0);

export function usageStats(chats: Chat[], accounts: Account[], now = new Date(), weekCount = 12): UsageStats {
  const thisWeek = weekStart(now).getTime();
  const weeks: Week[] = Array.from({ length: weekCount }, (_, index) => ({ start: isoDay(new Date(thisWeek - (weekCount - 1 - index) * 7 * DAY)), chats: 0, questions: 0, newAccounts: 0 }));
  const weekOf = (at: string) => {
    const index = weekCount - 1 - Math.round((thisWeek - weekStart(new Date(at)).getTime()) / (7 * DAY));
    return index >= 0 && index < weekCount ? weeks[index] : null;
  };
  const within = (at: string, fromDays: number, toDays: number) => {
    const age = now.getTime() - new Date(at).getTime();
    return age >= fromDays * DAY && age < toDays * DAY;
  };

  for (const chat of chats) {
    const week = weekOf(chat.startedAt);
    if (week) { week.chats += 1; week.questions += questionsIn(chat); }
  }
  for (const account of accounts) {
    const week = weekOf(account.createdAt);
    if (week) week.newAccounts += 1;
  }

  const month = now.toISOString().slice(0, 7);
  const monthChats = chats.filter((chat) => chat.startedAt.startsWith(month));
  const recent = chats.filter((chat) => within(chat.startedAt, 0, 7));
  const suggested = (chat: Chat) => (chat.options?.length ?? 0) > 0;
  const open = (chat: Chat) => !suggested(chat) && now.getTime() - new Date(chat.lastAt).getTime() < OPEN_FOR;

  return {
    weeks,
    last7: {
      chats: recent.length,
      chatsBefore: chats.filter((chat) => within(chat.startedAt, 7, 14)).length,
      newAccounts: accounts.filter((account) => within(account.createdAt, 0, 7)).length,
      newAccountsBefore: accounts.filter((account) => within(account.createdAt, 7, 14)).length,
      questions: recent.reduce((sum, chat) => sum + questionsIn(chat), 0),
    },
    month: {
      chats: monthChats.length,
      // What visitors' own keys paid is theirs, as on the chats page.
      costUsd: chats.filter((chat) => chat.lastAt.startsWith(month) && chat.paidBy !== 'own_key').reduce((sum, chat) => sum + costOf(chat), 0),
      ownKeyChats: monthChats.filter((chat) => chat.paidBy === 'own_key').length,
      usedAllFree: accounts.filter((account) => (account.months[month] ?? 0) >= FREE_CHATS_PER_MONTH).length,
    },
    outcome: {
      withSuggestion: chats.filter(suggested).length,
      withoutSuggestion: chats.filter((chat) => !suggested(chat) && !open(chat)).length,
      open: chats.filter(open).length,
    },
    medianQuestions: median(chats.map(questionsIn)),
    accounts: { total: accounts.length, cameBack: accounts.filter((account) => account.chats.length > 1).length },
    robots: ranked(tally(chats, (chat) => (chat.options ?? []).map((option) => option.name)), 10),
    jobs: ranked(tally(chats, (chat) => jobsLookedUp(chat.messages.flatMap((message) => message.trace ?? []))), 10),
    chatsRead: chats.length,
  };
}

export type CompareStats = { days: { day: string; views: number }[]; totals: Required<Record<keyof DayCounts, number>> };

/** The comparison pages' daily totals, oldest day first. */
export function compareStats(days: Record<string, DayCounts>): CompareStats {
  const ordered = Object.keys(days).sort();
  const totals = { bipeds_view: 0, compare_view: 0, preset_buyNow: 0, preset_research: 0, preset_site: 0, preset_clear: 0, csv_download: 0, print: 0 };
  for (const day of ordered) for (const [event, count] of Object.entries(days[day])) totals[event as keyof typeof totals] += count ?? 0;
  return { days: ordered.map((day) => ({ day, views: (days[day].bipeds_view ?? 0) + (days[day].compare_view ?? 0) })), totals };
}

/** The last n days up to today, oldest first, as YYYY-MM-DD. */
export const lastDays = (count: number, now = new Date()) => Array.from({ length: count }, (_, index) => isoDay(new Date(now.getTime() - (count - 1 - index) * DAY)));
