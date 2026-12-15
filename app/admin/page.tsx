import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { ColumnChart, RankedBars, type Point } from '@/components/admin/Charts';
import { FREE_CHATS_PER_MONTH, allAccounts } from '@/lib/chat/accounts';
import { ADMIN_COOKIE, isAdmin } from '@/lib/chat/admin';
import { recentChats } from '@/lib/chat/store';
import { readDays } from '@/lib/stats/counters';
import { compareStats, lastDays, usageStats } from '@/lib/stats/usage';
import { PRIVATE_METADATA } from '@/lib/seo';
import { ui } from '@/lib/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin', ...PRIVATE_METADATA };

type Search = Promise<{ failed?: string }>;

// Each chat and each account is one read from the store, so the page reads at most this many.
const CHATS_READ = 500;
const ACCOUNTS_READ = 2000;
const COST_LIMIT_USD = 50;

function Login({ failed }: { failed: boolean }) {
  return <main className="mx-auto w-full max-w-sm px-4 py-20 sm:px-6">
    <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
    <form method="post" action="/api/admin/login" className="mt-6 grid gap-2">
      <label htmlFor="password" className="text-sm font-medium">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required className={ui.input} />
      {failed ? <p role="alert" className="text-sm text-destructive">That password is not right.</p> : null}
      <button type="submit" className={ui.btn + ' mt-2'}>Log in</button>
    </form>
  </main>;
}

const fmt = (value: number) => value.toLocaleString('en-GB');
const money = (usd: number) => '$' + usd.toFixed(2);
const short = (day: string) => new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0) + '%';

function Change({ now, before }: { now: number; before: number }) {
  const diff = now - before;
  return <p className="num mt-1 text-xs text-muted">{diff === 0 ? 'same as' : (diff > 0 ? '↑ ' : '↓ ') + fmt(Math.abs(diff)) + (diff > 0 ? ' more than' : ' fewer than')} the 7 days before</p>;
}

function Tile({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return <div className="card p-5">
    <p className="label">{label}</p>
    <p className="mt-1 text-3xl font-semibold tracking-tight">{value}</p>
    {children}
  </div>;
}

function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return <section className="card p-5 sm:p-6">
    <h2 className="font-semibold">{title}</h2>
    {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
    <div className="mt-5">{children}</div>
  </section>;
}

const PRESET_NAMES = { preset_buyNow: 'Buy now in Germany', preset_research: 'Research and teaching', preset_site: 'Work on site', preset_clear: 'Clear' } as const;

/** The owner's way in, and the numbers first: how much the site is used, without anyone's words.
 *  Private: behind a password, out of the sitemap, not indexed. */
export default async function AdminPage({ searchParams }: { searchParams: Search }) {
  const { failed } = await searchParams;
  const store = await cookies();
  if (!isAdmin(store.get(ADMIN_COOKIE)?.value)) return <Login failed={failed === '1'} />;

  const now = new Date();
  const [{ chats, total }, accounts, days] = await Promise.all([recentChats(CHATS_READ), allAccounts(ACCOUNTS_READ), readDays(lastDays(28, now)).catch(() => ({}))]);
  const stats = usageStats(chats, accounts, now);
  const compare = compareStats(days);
  const monthName = now.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  const weekPoints = (pick: (week: (typeof stats.weeks)[number]) => number): Point[] => stats.weeks.map((week) => ({ label: short(week.start), long: 'Week of ' + short(week.start), value: pick(week) }));
  const ended = stats.outcome.withSuggestion + stats.outcome.withoutSuggestion;
  const presets = (Object.keys(PRESET_NAMES) as (keyof typeof PRESET_NAMES)[]).map((key) => ({ name: PRESET_NAMES[key], count: compare.totals[key] })).filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
  const presetClicks = presets.reduce((sum, item) => sum + item.count, 0);
  const opens = compare.totals.bipeds_view + compare.totals.compare_view;

  return <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
    <header className="flex flex-wrap items-baseline justify-between gap-4">
      <h1 className="text-3xl font-semibold tracking-tight">Numbers</h1>
      <nav className="flex items-baseline gap-5 text-sm">
        <Link href="/admin/chats" className="underline underline-offset-4">Chats</Link>
        <Link href="/admin/graph" className="underline underline-offset-4">Knowledge graph</Link>
        <form method="post" action="/api/admin/logout"><button type="submit" className="underline underline-offset-4">Log out</button></form>
      </nav>
    </header>
    <p className="mt-3 max-w-2xl text-muted">How much the adviser and the comparison pages are used. Counts and robot names only: no chat text on this page.</p>

    <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]">
      <div className="card p-5">
        <p className="label">Consultations in {monthName}</p>
        <p className="mt-1 text-6xl font-semibold tracking-tight">{fmt(stats.month.chats)}</p>
        <p className="mt-2 text-xs text-muted">Half of all consultations have {fmt(stats.medianQuestions)} questions or fewer.</p>
      </div>
      <Tile label="Consultations, last 7 days" value={fmt(stats.last7.chats)}><Change now={stats.last7.chats} before={stats.last7.chatsBefore} /></Tile>
      <Tile label="New accounts, last 7 days" value={fmt(stats.last7.newAccounts)}><Change now={stats.last7.newAccounts} before={stats.last7.newAccountsBefore} /></Tile>
      <Tile label={'AI cost in ' + monthName} value={money(stats.month.costUsd)}><p className="mt-1 text-xs text-muted">of the ${COST_LIMIT_USD} limit, without own keys</p></Tile>
    </div>

    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
      <Panel title="Consultations per week" note="Started in that week, last 12 weeks."><ColumnChart points={weekPoints((week) => week.chats)} unit={['consultation', 'consultations']} /></Panel>
      <Panel title="New accounts per week" note="Signed in with Google for the first time."><ColumnChart points={weekPoints((week) => week.newAccounts)} unit={['account', 'accounts']} /></Panel>
    </div>

    <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
      <Tile label="Ended with robot cards" value={fmt(stats.outcome.withSuggestion)}><p className="mt-1 text-xs text-muted">{percent(stats.outcome.withSuggestion, ended)} of ended consultations</p></Tile>
      <Tile label="Ended without cards" value={fmt(stats.outcome.withoutSuggestion)}><p className="mt-1 text-xs text-muted">No new message for a day</p></Tile>
      <Tile label="Came back for more" value={fmt(stats.accounts.cameBack)}><p className="mt-1 text-xs text-muted">of {fmt(stats.accounts.total)} accounts had 2+ consultations</p></Tile>
      <Tile label={'Used all ' + FREE_CHATS_PER_MONTH + ' free'} value={fmt(stats.month.usedAllFree)}><p className="mt-1 text-xs text-muted">accounts in {monthName}; {fmt(stats.month.ownKeyChats)} {stats.month.ownKeyChats === 1 ? 'chat' : 'chats'} on own key</p></Tile>
    </div>

    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
      <Panel title="Robots the adviser suggests most" note="Robot cards shown at the end, counted once per consultation.">
        <RankedBars items={stats.robots} of={stats.chatsRead} unit={['consultation', 'consultations']} empty="No robot cards shown yet." />
      </Panel>
      <Panel title="Jobs people ask about" note="Jobs from the database the adviser checked, once per consultation.">
        <RankedBars items={stats.jobs} of={stats.chatsRead} unit={['consultation', 'consultations']} empty="No jobs checked yet." />
      </Panel>
    </div>

    <h2 className="mt-12 text-xl font-semibold tracking-tight">Comparison pages, last 28 days</h2>
    <p className="mt-1 text-sm text-muted">Daily totals only: no cookie, no IP address. Crawlers are left out.</p>
    <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
      <Tile label="Page opens" value={fmt(opens)}><p className="mt-1 text-xs text-muted">{fmt(compare.totals.bipeds_view)} biped table, {fmt(compare.totals.compare_view)} side by side</p></Tile>
      <Tile label="Preset clicks" value={fmt(presetClicks)} />
      <Tile label="Table downloads" value={fmt(compare.totals.csv_download)}><p className="mt-1 text-xs text-muted">CSV file</p></Tile>
      <Tile label="Printed" value={fmt(compare.totals.print)} />
    </div>
    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Panel title="Page opens per day"><ColumnChart points={compare.days.map((day) => ({ label: short(day.day), long: short(day.day), value: day.views }))} unit={['open', 'opens']} labelEvery={7} /></Panel>
      <Panel title="Presets chosen"><RankedBars items={presets} of={presetClicks} unit={['click', 'clicks']} empty="No preset chosen yet." /></Panel>
    </div>

    <p className="mt-10 text-xs text-faint">
      From the saved chats ({total > chats.length ? 'the newest ' + fmt(chats.length) + ' of ' + fmt(total) : fmt(total)}, kept 6 months) and {fmt(stats.accounts.total)} account files. The Claude Console shows the exact cost.
      To read whole chats, open <Link href="/admin/chats" className="underline underline-offset-2">Chats</Link>; email addresses and phone numbers are hidden there.
    </p>
  </main>;
}
