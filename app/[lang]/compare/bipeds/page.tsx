import type { Metadata } from 'next';
import Link from '@/components/LocaleLink';
import { BipedExplorer } from '@/components/bipeds/BipedExplorer';
import { CountView } from '@/components/stats/CountView';
import { loadBipeds } from '@/lib/compare/bipeds';
import { FACT_ROWS, factLabel } from '@/lib/compare/facts';
import { settingsFromQuery } from '@/lib/compare/score';
import { BIPED_TEXT } from '@/lib/i18n/bipeds';
import { formatNumber } from '@/lib/i18n/format';
import { pageLang } from '@/lib/i18n/server';
import { publicMetadata } from '@/lib/seo';
import { ui } from '@/lib/ui';

export const dynamic = 'force-dynamic';

type Params = Promise<{ lang: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const lang = await pageLang(params);
  const t = BIPED_TEXT[lang];
  return publicMetadata({ title: t.title, description: t.metaDescription, path: '/compare/bipeds', lang });
}

export default async function BipedsPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const lang = await pageLang(params);
  const t = BIPED_TEXT[lang];
  const raw = await searchParams;
  const query = new URLSearchParams(Object.entries(raw).flatMap(([key, value]) => (typeof value === 'string' ? [[key, value]] : [])));
  const initial = settingsFromQuery(query);
  const data = await loadBipeds(lang);
  const labels = Object.fromEntries(FACT_ROWS.map((row) => [row.key, factLabel(row.key, lang)]));
  const num = (n: number) => formatNumber(n, lang);
  const makers = new Set(data.rows.map((row) => row.maker)).size;
  const buyNow = data.rows.filter((row) => row.status === 'buy_now').length;
  const priced = data.rows.filter((row) => row.values.price !== undefined).length;
  const strip = data.rows.filter((row) => row.picture && row.origin === 'market' && row.values.height !== undefined && row.values.height >= 1.2).slice(0, 14);

  return (
    <main className="mx-auto w-full max-w-[1600px] px-4 pb-28 sm:px-6">
      <header className="py-10">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-5xl">{t.heading}</h1>
        <p className="mt-3 max-w-3xl text-muted">{t.lead}</p>
        <dl className="mt-8 grid max-w-4xl grid-cols-2 gap-6 sm:grid-cols-4">
          {[[data.rows.length, t.robots], [makers, t.makers], [buyNow, t.buyNow], [priced, t.withPrice]].map(([value, label]) =>
            <div key={String(label)}><dt className="sr-only">{label}</dt><dd><span className="num block text-4xl font-semibold tracking-tight">{num(value as number)}</span><span className="text-sm text-muted">{label}</span></dd></div>)}
        </dl>
        {strip.length ? <div className="bp-print-hide mt-8 flex gap-2 overflow-hidden" aria-hidden>
          {strip.map((row) => <span key={row.id} className="block h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-[#f4f4f5] p-1">
            {/* eslint-disable-next-line @next/next/no-img-element -- local product photo */}
            <img src={row.picture!} alt="" loading="lazy" className="h-full w-full object-contain" />
          </span>)}
        </div> : null}
        <div className="bp-print-hide mt-6 flex flex-wrap gap-3">
          <Link href="/compare" className={ui.btnSecondary}>{lang === 'de' ? 'Einzelvergleich nebeneinander' : 'Side-by-side comparison'}</Link>
          <Link href="/robots" className={ui.btnGhost}>{lang === 'de' ? 'Alle Roboter' : 'All robots'}</Link>
        </div>
      </header>
      <CountView event="bipeds_view" />
      <BipedExplorer data={data} lang={lang} labels={labels} initial={initial} />
    </main>
  );
}
