'use client';

import { useEffect, useRef } from 'react';
import { countEvent, type StatEvent } from '@/lib/stats/events';

/** Counts that the page was opened, once per page load. Renders nothing. */
export function CountView({ event }: { event: StatEvent }) {
  // React runs effects twice while developing; the ref keeps it to one count.
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    countEvent(event);
  }, [event]);
  return null;
}
