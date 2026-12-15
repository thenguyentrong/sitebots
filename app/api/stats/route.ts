import { NextResponse } from 'next/server';
import { bump } from '@/lib/stats/counters';
import { isStatEvent } from '@/lib/stats/events';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Crawlers and test browsers say what they are in the user agent. It is read here and not kept.
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|python|curl|wget/i;

/** One count from the comparison pages: an event name and nothing else. Nothing about the visitor is
 *  stored, not even for a moment, so there is nothing to delete either. */
export async function POST(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return new NextResponse(null, { status: 403 });
  if (ROBOT.test(request.headers.get('user-agent') ?? '')) return new NextResponse(null, { status: 204 });
  const event = (await request.text()).trim().slice(0, 40);
  if (!isStatEvent(event)) return new NextResponse(null, { status: 400 });
  // A count that fails must never show as an error on the page.
  await bump(event).catch((error) => console.warn('count not saved', error));
  return new NextResponse(null, { status: 204 });
}
