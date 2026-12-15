import type { MarketRobot } from '@/lib/market/load';
import { configurationSpecifications, type MarketValueRow } from '@/lib/market/display';
import type { RobotCard } from '@/lib/spec/types';
import { bestEvidence } from './facts';
import { LEVEL_POINTS, ipPoints, type Values } from './score';

// The numbers behind the scoring, read from the same rows the table shows (lib/compare/facts.ts), in
// one unit per criterion. Only printed values count: a number written in words stays out, a range
// stays out, nothing is estimated. Yes/no becomes 1/0, a level its fixed points (LEVEL_POINTS).

const TO: Record<string, Record<string, (value: number) => number>> = {
  kg: { kg: (v) => v, lb: (v) => v * 0.45359237, g: (v) => v / 1000 },
  m: { m: (v) => v, mm: (v) => v / 1000, cm: (v) => v / 100, ft: (v) => v * 0.3048 },
  cm: { cm: (v) => v, mm: (v) => v / 10, m: (v) => v * 100, in: (v) => v * 2.54 },
  h: { h: (v) => v, min: (v) => v / 60 },
  speed: { 'm/s': (v) => v, 'km/h': (v) => v / 3.6 },
  slope: { '°': (v) => v, deg: (v) => v, '%': (v) => (Math.atan(v / 100) * 180) / Math.PI },
  wh: { wh: (v) => v, kwh: (v) => v * 1000 },
  plain: {},
};

/** A printed number in the row's unit, converted; null for words, ranges and units we cannot convert. */
export function numberIn(row: Pick<MarketValueRow, 'value' | 'unit'> | undefined, measure: keyof typeof TO, defaultUnit?: string): number | null {
  if (!row || row.value === null || typeof row.value === 'boolean') return null;
  const raw = typeof row.value === 'number' ? row.value : /^\s*-?\d+([.,]\d+)?\s*$/.test(row.value) ? Number(row.value.replace(',', '.')) : null;
  if (raw === null || !Number.isFinite(raw)) return null;
  if (measure === 'plain') return raw;
  const unit = (row.unit ?? defaultUnit ?? '').trim().replace(/^deg$/, '°');
  const convert = TO[measure][unit] ?? TO[measure][unit.toLowerCase()];
  if (!unit) return raw;
  return convert ? convert(raw) : null;
}

const bool = (row: Pick<MarketValueRow, 'value'> | undefined) => (typeof row?.value === 'boolean' ? (row.value ? 1 : 0) : undefined);
const put = (values: Values, key: keyof Values, value: number | null | undefined) => {
  if (value !== null && value !== undefined && Number.isFinite(value)) values[key] = value;
};

/** Price in euro without VAT, the basis a buying office compares. A gross German price loses its 19 %. */
export function netEuro(robot: Pick<MarketRobot, 'germany'>): number | null {
  const price = robot.germany.priceEur;
  if (!price) return null;
  return price.basis === 'gross' ? Math.round(price.amount / 1.19) : price.amount;
}

export function marketValues(robot: MarketRobot): Values {
  const { specs, capabilities } = configurationSpecifications(robot);
  const c = robot.capabilities;
  const spec = (key: string) => specs.find((row) => row.key === key && row.value !== null);
  const capability = (key: string) => capabilities.find((row) => row.key === key && row.value !== null);
  const first = (...rows: (MarketValueRow | undefined)[]) => rows.find((row) => row && row.value !== null);
  const v: Values = {};
  put(v, 'height', numberIn(first(spec('height_m'), spec('height_mm')), 'm', 'm'));
  put(v, 'weight', numberIn(first(spec('weight_kg'), spec('weight_lb')), 'kg', 'kg'));
  put(v, 'dofTotal', numberIn(spec('dof_total'), 'plain'));
  put(v, 'dofArm', numberIn(spec('dof_per_arm'), 'plain'));
  put(v, 'dofLeg', numberIn(first(spec('dof_per_leg'), spec('legs_dof')), 'plain'));
  if (c.arms > 0) put(v, 'hands', c.handsIncluded === false && c.hands !== 'none' ? LEVEL_POINTS.hands.optional : LEVEL_POINTS.hands[c.hands]);
  const armRow = first(spec('arm_payload_kg'), capability('armPayloadKg'));
  put(v, 'payloadArm', numberIn(armRow, 'kg', 'kg'));
  put(v, 'payloadBoth', numberIn(spec('both_arms_payload_kg'), 'kg', 'kg'));
  put(v, 'torque', numberIn(first(spec('peak_torque_nm'), spec('peak_joint_torque_nm'), spec('max_joint_torque_nm'), spec('actuator_peak_torque_nm')), 'plain'));
  put(v, 'reach', numberIn(spec('reach_m'), 'm', 'm'));
  put(v, 'runtime', numberIn(first(spec('runtime_h'), capability('runtimeH')), 'h', 'h'));
  put(v, 'charging', numberIn(spec('charging_time_h'), 'h', 'h'));
  put(v, 'battery', numberIn(spec('battery_wh'), 'wh', 'wh'));
  put(v, 'swap', bool(spec('swappable_battery')));
  put(v, 'speed', numberIn(first(spec('max_speed_ms'), spec('max_speed_kmh')), 'speed', spec('max_speed_ms') ? 'm/s' : 'km/h'));
  put(v, 'stairs', c.stairs === null ? null : c.stairs ? 1 : 0);
  put(v, 'rough', c.roughGround === null ? null : c.roughGround ? 1 : 0);
  put(v, 'outdoors', c.outdoor === null ? null : c.outdoor ? 1 : 0);
  put(v, 'slope', numberIn(first(spec('max_slope_deg'), spec('max_slope_pct')), 'slope', spec('max_slope_deg') ? '°' : '%'));
  put(v, 'step', numberIn(first(spec('max_step_cm'), spec('max_obstacle_cm')), 'cm', 'cm'));
  put(v, 'tops', numberIn(spec('compute_tops'), 'plain'));
  put(v, 'lidar', bool(spec('lidar')));
  if (c.sdk) v.sdk = 1;
  put(v, 'ros2', bool(spec('ros2')));
  put(v, 'lowLevel', bool(spec('low_level_api')));
  put(v, 'sim', bool(first(spec('simulation_model'), spec('simulation_assets'))));
  const ip = first(spec('ip_rating'), capability('ipRating'));
  put(v, 'ip', ipPoints(typeof ip?.value === 'string' ? ip.value : null));
  put(v, 'noise', numberIn(spec('noise_db'), 'plain'));
  put(v, 'germany', LEVEL_POINTS.germany[robot.germany.status]);
  put(v, 'price', netEuro(robot));
  put(v, 'sellers', new Set(robot.germany.sellers.map((seller) => seller.name)).size);
  put(v, 'warranty', numberIn(spec('warranty_months'), 'plain'));
  put(v, 'ce', bool(spec('ce_marking')));
  put(v, 'lifecycle', LEVEL_POINTS.lifecycle[robot.lifecycle]);
  put(v, 'proof', LEVEL_POINTS.proof[bestEvidence(robot)?.stage ?? 'none']);
  return v;
}

/** The catalogue row's numbers. Its columns are already in one unit each. */
export function catalogueValues(card: RobotCard): Values {
  const specs = card.specs ?? {};
  const n = (key: string) => {
    const value = specs[key]?.value;
    return typeof value === 'number' ? value : null;
  };
  const yes = (key: string) => (typeof specs[key]?.value === 'boolean' ? (specs[key]!.value ? 1 : 0) : null);
  const v: Values = {};
  put(v, 'height', n('height_m'));
  put(v, 'weight', n('weight_kg'));
  put(v, 'dofTotal', n('dof_total'));
  put(v, 'payloadArm', n('payload_kg:rated') ?? n('payload_kg'));
  put(v, 'payloadBoth', n('payload_kg:rated_dual'));
  put(v, 'reach', n('reach_m'));
  put(v, 'runtime', n('runtime_h:walking') ?? n('runtime_h:unstated') ?? n('runtime_h'));
  put(v, 'charging', n('charge_time_h'));
  put(v, 'battery', n('battery_wh'));
  put(v, 'speed', n('max_speed_ms') ?? n('walk_speed_ms'));
  put(v, 'stairs', yes('stair_capable'));
  put(v, 'outdoors', yes('outdoor_rated'));
  put(v, 'slope', n('max_slope_deg'));
  const step = n('step_height_m');
  put(v, 'step', step === null ? null : step * 100);
  put(v, 'tops', n('compute_tops'));
  put(v, 'lidar', yes('has_lidar'));
  const ip = specs.ip_rating?.value;
  put(v, 'ip', ipPoints(typeof ip === 'string' ? ip : null));
  put(v, 'noise', n('noise_db'));
  const status = card.status === 'pre_order' ? 'preorder' : card.status === 'concept' || card.status === 'unknown' ? null : card.status;
  if (status) put(v, 'lifecycle', LEVEL_POINTS.lifecycle[status as keyof typeof LEVEL_POINTS.lifecycle]);
  return v;
}
