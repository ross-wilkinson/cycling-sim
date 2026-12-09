import { airDensityAt } from './constants';
import { mechanicalPowerOutput } from './power';
import { simulateRoute, toRiderPhysicalParams, type SimulateOptions } from './simulate';
import { solveGroundVelocity } from './solver';
import type { RiderConfig, RiderPhysicalParams } from './types';
import type { Route } from '../parsers/types';

export interface EquivalenceResult {
  trailingRider: 'rider1' | 'rider2' | null;
  targetTimeS: number;
  trailingTimeS: number;
  gapS: number;
  /** Additional mechanical watts at the rear wheel needed for the trailing rider to tie. */
  deltaPowerW: number | null;
  /** Additional mechanical W/kg needed for the trailing rider to tie. */
  deltaPowerWkg: number | null;
  /** Mass change in kg (within [-25, 0]) needed to tie, or null if physically unachievable. */
  deltaMassKg: number | null;
  /** Frontal area CdA change in m^2 (negative = reduction, within [0.15, 0.50]) needed to tie, or null if unachievable. */
  deltaCdaM2: number | null;
  /** Percentage change in CdA needed to tie, or null if unachievable. */
  deltaCdaPct: number | null;
}

const BISECTION_ITERATIONS = 20;
const MIN_MASS_DELTA_KG = -25;
const MIN_CDA_M2 = 0.15;
const MAX_CDA_M2 = 0.5;
const TIE_EPSILON_S = 1e-3;
const CONVERGENCE_TOLERANCE_S = 1.0;

interface PrecomputedSegment {
  distanceStepM: number;
  slopePct: number;
  airDensityKgM3: number;
}

function precomputeSegments(route: Route, baseAirDensity: number, useAltitudeAir: boolean): PrecomputedSegment[] {
  const segments: PrecomputedSegment[] = [];
  for (let i = 0; i < route.points.length; i++) {
    const point = route.points[i]!;
    if (point.distanceStepM <= 0) continue;
    const prev = i > 0 ? route.points[i - 1]! : point;
    segments.push({
      distanceStepM: point.distanceStepM,
      slopePct: point.gradientPct,
      airDensityKgM3: useAltitudeAir ? airDensityAt((prev.elevationM + point.elevationM) / 2) : baseAirDensity,
    });
  }
  return segments;
}

function soloRouteTimeS(
  targetPowerW: number,
  physical: RiderPhysicalParams,
  conditions: RiderConfig['conditions'],
  segments: PrecomputedSegment[],
): number {
  let time = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!;
    const v = solveGroundVelocity(
      targetPowerW,
      { ...conditions, airDensityKgM3: seg.airDensityKgM3, slopePct: seg.slopePct },
      physical,
    ).velocityMs;
    if (v <= 0) return Infinity;
    time += seg.distanceStepM / v;
  }
  return time;
}

function solvePowerDelta(
  baseMechW: number,
  physical: RiderPhysicalParams,
  conditions: RiderConfig['conditions'],
  segments: PrecomputedSegment[],
  targetTimeS: number,
): number | null {
  let lo = 0;
  let hi = 25;
  while (hi <= 10000) {
    const t = soloRouteTimeS(baseMechW + hi, physical, conditions, segments);
    if (t <= targetTimeS) break;
    lo = hi;
    hi *= 2;
  }
  if (hi > 10000) return null;

  for (let i = 0; i < BISECTION_ITERATIONS; i++) {
    const mid = (lo + hi) / 2;
    const t = soloRouteTimeS(baseMechW + mid, physical, conditions, segments);
    if (t > targetTimeS) lo = mid;
    else hi = mid;
  }
  const solved = (lo + hi) / 2;
  const checkTime = soloRouteTimeS(baseMechW + solved, physical, conditions, segments);
  return Math.abs(checkTime - targetTimeS) <= CONVERGENCE_TOLERANCE_S ? solved : null;
}

function solveMassDelta(
  baseMechW: number,
  basePhysical: RiderPhysicalParams,
  conditions: RiderConfig['conditions'],
  segments: PrecomputedSegment[],
  targetTimeS: number,
): number | null {
  const minDelta = Math.max(MIN_MASS_DELTA_KG, -(basePhysical.riderMassKg - 1));
  if (minDelta >= 0) return null;
  const bestTime = soloRouteTimeS(
    baseMechW,
    { ...basePhysical, riderMassKg: basePhysical.riderMassKg + minDelta },
    conditions,
    segments,
  );
  if (bestTime > targetTimeS) return null;

  let lo = minDelta;
  let hi = 0;
  for (let i = 0; i < BISECTION_ITERATIONS; i++) {
    const mid = (lo + hi) / 2;
    const t = soloRouteTimeS(
      baseMechW,
      { ...basePhysical, riderMassKg: basePhysical.riderMassKg + mid },
      conditions,
      segments,
    );
    if (t > targetTimeS) hi = mid;
    else lo = mid;
  }
  const solved = (lo + hi) / 2;
  const checkTime = soloRouteTimeS(
    baseMechW,
    { ...basePhysical, riderMassKg: basePhysical.riderMassKg + solved },
    conditions,
    segments,
  );
  return Math.abs(checkTime - targetTimeS) <= CONVERGENCE_TOLERANCE_S ? solved : null;
}

function solveCdaDelta(
  baseMechW: number,
  basePhysical: RiderPhysicalParams,
  conditions: RiderConfig['conditions'],
  segments: PrecomputedSegment[],
  targetTimeS: number,
): { deltaCdaM2: number; deltaCdaPct: number } | null {
  const baseCda = basePhysical.cda;
  if (baseCda <= MIN_CDA_M2) return null;

  const loCdaStart = MIN_CDA_M2;
  const hiCdaStart = Math.min(MAX_CDA_M2, baseCda);
  if (hiCdaStart <= loCdaStart) return null;

  const bestTime = soloRouteTimeS(baseMechW, { ...basePhysical, cda: loCdaStart }, conditions, segments);
  if (bestTime > targetTimeS) return null;

  let lo = loCdaStart;
  let hi = hiCdaStart;
  for (let i = 0; i < BISECTION_ITERATIONS; i++) {
    const mid = (lo + hi) / 2;
    const t = soloRouteTimeS(baseMechW, { ...basePhysical, cda: mid }, conditions, segments);
    if (t > targetTimeS) hi = mid;
    else lo = mid;
  }
  const solvedCda = (lo + hi) / 2;
  const checkTime = soloRouteTimeS(baseMechW, { ...basePhysical, cda: solvedCda }, conditions, segments);
  if (Math.abs(checkTime - targetTimeS) > CONVERGENCE_TOLERANCE_S) return null;

  const deltaCdaM2 = solvedCda - baseCda;
  return {
    deltaCdaM2,
    deltaCdaPct: (deltaCdaM2 / baseCda) * 100,
  };
}

/**
 * Solves independently via 20-iteration bisection for the mechanical power (+W),
 * body mass (-kg), or aerodynamic CdA (-m^2) change needed for the trailing
 * rider to match the leader's finish time on the given route.
 */
export function solveEquivalence(
  rider1: RiderConfig,
  rider2: RiderConfig,
  route: Route,
  options?: SimulateOptions,
): EquivalenceResult {
  const baseline = simulateRoute(rider1, rider2, route, options);
  if (
    route.totalDistanceM <= 0 ||
    route.points.length === 0 ||
    baseline.winner === 'tie' ||
    baseline.marginS < TIE_EPSILON_S
  ) {
    return {
      trailingRider: null,
      targetTimeS: baseline.rider1.finishTimeS,
      trailingTimeS: baseline.rider1.finishTimeS,
      gapS: 0,
      deltaPowerW: 0,
      deltaPowerWkg: 0,
      deltaMassKg: 0,
      deltaCdaM2: 0,
      deltaCdaPct: 0,
    };
  }

  const trailingRider = baseline.winner === 'rider1' ? 'rider2' : 'rider1';
  const trailingConfig = trailingRider === 'rider1' ? rider1 : rider2;
  const targetTimeS =
    baseline.winner === 'rider1' ? baseline.rider1.finishTimeS : baseline.rider2.finishTimeS;
  const trailingTimeS =
    trailingRider === 'rider1' ? baseline.rider1.finishTimeS : baseline.rider2.finishTimeS;

  const physical = toRiderPhysicalParams(trailingConfig);
  const baseMechW = mechanicalPowerOutput(trailingConfig.physiology, physical);
  const useAltitudeAir = options?.altitudeAdjustedAirDensity === true;
  const segments = precomputeSegments(route, trailingConfig.conditions.airDensityKgM3, useAltitudeAir);

  const deltaPowerW = solvePowerDelta(baseMechW, physical, trailingConfig.conditions, segments, targetTimeS);
  const deltaPowerWkg =
    deltaPowerW !== null && trailingConfig.physiology.riderMassKg > 0
      ? deltaPowerW / trailingConfig.physiology.riderMassKg
      : null;
  const deltaMassKg = solveMassDelta(baseMechW, physical, trailingConfig.conditions, segments, targetTimeS);
  const cdaSolved = solveCdaDelta(baseMechW, physical, trailingConfig.conditions, segments, targetTimeS);

  return {
    trailingRider,
    targetTimeS,
    trailingTimeS,
    gapS: baseline.marginS,
    deltaPowerW,
    deltaPowerWkg,
    deltaMassKg,
    deltaCdaM2: cdaSolved ? cdaSolved.deltaCdaM2 : null,
    deltaCdaPct: cdaSolved ? cdaSolved.deltaCdaPct : null,
  };
}
