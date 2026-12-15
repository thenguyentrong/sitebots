import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FOCUSED_FORM_FACTORS } from '@/lib/browse-scope';
import { getSql } from '@/lib/db';
import type { Lang } from '@/lib/i18n/config';
import { loadMarket, type MarketRobot } from '@/lib/market/load';
import { cataloguePathFor } from '@/lib/market/links';
import { germanyBuyingRoutes } from '@/lib/purchasing';
import type { AvailabilityCurrent, PriceCurrent, RobotCard } from '@/lib/spec/types';
import { coerceRows } from '@/lib/queries/coerce';
import { FACT_ROWS, catalogueFacts, factLabel, marketFacts, type FactKey, type Facts } from './facts';
import { catalogueValues, marketValues } from './numbers';
import type { Values } from './score';

// Every two-legged humanoid on the site, for /compare/bipeds: the checked market records whose body has
// legs and no wheels, plus the world-catalogue humanoids that research classified as walking on two legs
// (data/market/catalogue-bipeds.json; duplicates of market records are left out there). The words come
// from lib/compare/facts.ts, the numbers for the scoring from lib/compare/numbers.ts, so this page, the
// side-by-side comparison and the robot pages say the same thing.

export type Cell = { t: string; n?: string; s?: number; m?: 1 }[];
export type BipedRow = {
  id: string;
  name: string;
  maker: string;
  country: string | null;
  href: string;
  picture: string | null;
  /** Germany status of a market record; catalogue robots have none. */
  status: MarketRobot['germany']['status'] | null;
  origin: 'market' | 'catalogue';
  facts: Partial<Record<FactKey, Cell>>;
  values: Values;
};
export type BipedData = { rows: BipedRow[]; sources: { url: string; label: string }[]; columns: { key: FactKey; label: string }[]; checkedAt: string | null };

/** Rows that say the same for every biped (all are humanoids that walk), so they would only take room. */
const SAME_FOR_ALL = new Set<FactKey>(['type', 'job', 'moves']);

export const isBiped = (robot: Pick<MarketRobot, 'robotType' | 'capabilities'>) => robot.robotType === 'humanoid' && robot.capabilities.legs && !robot.capabilities.wheels;

type CatalogueBiped = { catalogueId: string; name: string; maker: string };
function catalogueBipeds(): CatalogueBiped[] {
  const file = join(process.cwd(), 'data', 'market', 'catalogue-bipeds.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
}

async function catalogueRows(ids: string[]) {
  if (!ids.length) return [];
  const sql = await getSql();
  const [cards, prices, availability] = await Promise.all([
    sql.query(`select * from robot_cards where id = any($1::uuid[]) and form_factor = any($2::text[])`, [ids, FOCUSED_FORM_FACTORS]),
    sql.query(`select * from price_current where robot_id = any($1::uuid[]) order by tier, region`, [ids]),
    sql.query(`select * from availability_current where robot_id = any($1::uuid[])`, [ids]),
  ]);
  const p = coerceRows<PriceCurrent>(prices);
  const a = coerceRows<AvailabilityCurrent>(availability);
  return coerceRows<RobotCard>(cards).map((card) => ({ card, prices: p.filter((x) => x.robot_id === card.id), availability: a.filter((x) => x.robot_id === card.id) }));
}

export async function loadBipeds(lang: Lang = 'en'): Promise<BipedData> {
  const sources: BipedData['sources'] = [];
  const sourceIndex = new Map<string, number>();
  const compact = (facts: Facts): BipedRow['facts'] => {
    const out: BipedRow['facts'] = {};
    for (const { key } of FACT_ROWS) {
      if (SAME_FOR_ALL.has(key) || !facts[key].length) continue;
      out[key] = facts[key].map((value) => {
        const cell: Cell[number] = { t: value.text };
        if (value.note) cell.n = value.note;
        if (value.muted) cell.m = 1;
        if (value.source) {
          const id = value.source.url + ' ' + value.source.label;
          if (!sourceIndex.has(id)) { sourceIndex.set(id, sources.length); sources.push(value.source); }
          cell.s = sourceIndex.get(id);
        }
        return cell;
      });
    }
    return out;
  };

  const market = loadMarket().filter(isBiped);
  const rows: BipedRow[] = market.map((robot) => ({
    id: robot.id,
    name: robot.name,
    maker: robot.maker,
    country: robot.makerCountry,
    href: cataloguePathFor(robot.id) ?? '/market/' + robot.id,
    picture: (robot.picture ?? robot.gallery[0])?.src ?? null,
    status: robot.germany.status,
    origin: 'market',
    facts: compact(marketFacts(robot, lang)),
    values: marketValues(robot),
  }));

  const listed = catalogueBipeds();
  const known = new Set(market.flatMap((robot) => cataloguePathFor(robot.id) ?? []));
  for (const { card, prices, availability } of await catalogueRows(listed.map((item) => item.catalogueId)).catch(() => [])) {
    const path = '/robots/' + card.manufacturer_slug + '/' + card.model_slug;
    if (known.has(path)) continue;
    const routes = germanyBuyingRoutes(card.manufacturer_slug, card.model_slug, card.variant, prices).map(({ name, url, region }) => ({ name, url, region }));
    rows.push({
      id: card.id,
      name: card.name,
      maker: card.manufacturer_name,
      country: card.manufacturer_country ?? null,
      href: path + (card.variant === 'base' ? '' : '?variant=' + card.variant),
      picture: card.image_url ?? null,
      status: null,
      origin: 'catalogue',
      facts: compact(catalogueFacts(card, prices, availability, routes, lang)),
      values: catalogueValues(card),
    });
  }

  const columns = FACT_ROWS.filter(({ key }) => !SAME_FOR_ALL.has(key) && rows.some((row) => row.facts[key]?.some((cell) => !cell.m)))
    .map(({ key }) => ({ key, label: factLabel(key, lang) }));
  const checked = market.flatMap((robot) => [robot.germany.checkedAt, ...robot.sources.map((source) => source.checkedAt)]).filter(Boolean).sort().at(-1) ?? null;
  rows.sort((a, b) => a.maker.localeCompare(b.maker) || a.name.localeCompare(b.name));
  return { rows, sources, columns, checkedAt: checked };
}
