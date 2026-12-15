import { NextResponse } from 'next/server';
import { sameSecret } from '@/lib/chat/admin';
import { dayOf, flushDay } from '@/lib/stats/counters';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAY = 24 * 3600 * 1000;

/** Runs every night. Copies the last two days' counts from the runtime cache, where they stay three
 *  days, into the month file. Copying a day twice changes nothing. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !sameSecret(request.headers.get('authorization') ?? '', 'Bearer ' + secret)) return NextResponse.json({ error: 'forbidden' }, { status: 401 });
  const now = Date.now();
  const days = [dayOf(new Date(now - 2 * DAY)), dayOf(new Date(now - DAY))];
  const copied: Record<string, unknown> = {};
  for (const day of days) copied[day] = await flushDay(day);
  return NextResponse.json({ copied });
}
