import { airDensityAt } from './constants';
import { crankPower, mechanicalPowerOutput, powerComponents } from './power';
import { solveGroundVelocity } from './solver';
import type { EnvironmentParams, PowerComponents, RiderConfig, RiderPhysicalParams, RiderPhysiologyParams } from './types';
import { computeVO2Profile, type VO2Profile } from './vo2';
import type { Route } from '../parsers/types';

/** Exported so UI code (chart components) can adapt a RiderConfig without re-deriving this mapping. */
export function toRiderPhysicalParams(config: RiderConfig): RiderPhysicalParams {
  return {
    riderMassKg: config.physiology.riderMassKg,
    bikeMassKg: config.physiology.bikeMassKg,
    cda: config.aero.cda,
    crr: config.aero.crr,
    spokeDragFactor: config.aero.spokeDragFactor,
    drivetrainEfficiencyPct: config.aero.drivetrainEfficiencyPct,
  };
}

function toRiderPhysiologyParams(config: RiderConfig): RiderPhysiologyParams {
  return {
    metabolicPowerW: config.physiology.metabolicPowerW,
    grossEfficiency: config.physiology.grossEfficiency,
  };
}

function percentGain(baseline: number, value: number): number {
  return baseline === 0 ? 0 : ((value - baseline) / baseline) * 100;
}

// ---------------------------------------------------------------------------
// Route head-to-head simulation — the one simulation path. A manually-set
// slope%/distance and an uploaded GPX/TCX/FIT file are both just a `Route`
// (see parsers/manualRoute.ts for the former); there is no separate "static"
// mode. Both riders always race the same shared route, but keep their own
// wind/air-density/gravity/ride-direction (RiderConfig.conditions) — that
// stays independent per rider on purpose, to support "same climb, different
// conditions" comparisons.
// ---------------------------------------------------------------------------

export interface RoutePointRiderResult {
  velocityMs: number;
  capped: boolean;
  powerComponents: PowerComponents;
  timeStepS: number;
  cumulativeTimeS: number;
}

export interface RoutePointResult {
  distanceStepM: number;
  cumulativeDistanceM: number;
  elevationSmoothedM: number;
  gradientPct: number;
  rider1: RoutePointRiderResult;
  rider2: RoutePointRiderResult;
  /** rider1 cumulative time - rider2 cumulative time; positive means rider 2 is ahead. */
  timeGapS: number;
}

export interface RouteRiderSummary {
  /** Terrain-independent — a pure function of the rider's own physiology/aero. */
  crankPowerW: number;
  mechanicalPowerOutputW: number;
  finishTimeS: number;
  avgVelocityMs: number;
  vo2: VO2Profile;
}

export interface RouteSimulationResult {
  points: RoutePointResult[];
  totalDistanceM: number;
  rider1: RouteRiderSummary;
  rider2: RouteRiderSummary;
  winner: 'rider1' | 'rider2' | 'tie';
  marginS: number;
  /** Rider 2 relative to Rider 1, matching the source app's baseline convention. */
  gains: {
    grossEfficiencyPct: number;
    mechanicalPowerOutputPct: number;
    velocityPct: number;
    /** rider1 time - rider2 time; positive means rider 2 is faster. */
    timeSavingS: number;
  };
}

export interface SimulateOptions {
  /** When true, overrides each segment's airDensityKgM3 using ISA airDensityAt(midpointElevationM). Default false. */
  altitudeAdjustedAirDensity?: boolean;
}

/**
 * Head-to-head simulation over a shared route (see parsers/manualRoute.ts
 * for how a manual slope%/distance becomes exactly this same shape): both
 * riders hold their own metabolic power output constant and the solver is
 * re-run per route point with that point's gradient substituted into each
 * rider's own conditions — everything else (wind, air density, gravity)
 * comes from the rider's own configured RiderConfig.conditions, which stays
 * independent per rider by design.
 */
export function simulateRoute(
  rider1: RiderConfig,
  rider2: RiderConfig,
  route: Route,
  options?: SimulateOptions,
): RouteSimulationResult {
  const useAltitudeAir = options?.altitudeAdjustedAirDensity === true;
  const physical1 = toRiderPhysicalParams(rider1);
  const physiology1 = toRiderPhysiologyParams(rider1);
  const targetPower1 = mechanicalPowerOutput(physiology1, physical1);
  const crankPower1 = crankPower(physiology1);

  const physical2 = toRiderPhysicalParams(rider2);
  const physiology2 = toRiderPhysiologyParams(rider2);
  const targetPower2 = mechanicalPowerOutput(physiology2, physical2);
  const crankPower2 = crankPower(physiology2);

  let cumulativeTime1 = 0;
  let cumulativeTime2 = 0;

  const points: RoutePointResult[] = route.points.map((point, index) => {
    const prev = index > 0 ? route.points[index - 1]! : point;
    const segmentAirDensity = useAltitudeAir
      ? airDensityAt((prev.elevationM + point.elevationM) / 2)
      : undefined;

    const env1: EnvironmentParams = {
      ...rider1.conditions,
      ...(segmentAirDensity !== undefined ? { airDensityKgM3: segmentAirDensity } : {}),
      slopePct: point.gradientPct,
    };
    const env2: EnvironmentParams = {
      ...rider2.conditions,
      ...(segmentAirDensity !== undefined ? { airDensityKgM3: segmentAirDensity } : {}),
      slopePct: point.gradientPct,
    };

    const solve1 = solveGroundVelocity(targetPower1, env1, physical1);
    const solve2 = solveGroundVelocity(targetPower2, env2, physical2);

    const timeStep1 = solve1.velocityMs > 0 ? point.distanceStepM / solve1.velocityMs : 0;
    const timeStep2 = solve2.velocityMs > 0 ? point.distanceStepM / solve2.velocityMs : 0;

    cumulativeTime1 += timeStep1;
    cumulativeTime2 += timeStep2;

    return {
      distanceStepM: point.distanceStepM,
      cumulativeDistanceM: point.cumulativeDistanceM,
      elevationSmoothedM: point.elevationSmoothedM,
      gradientPct: point.gradientPct,
      rider1: {
        velocityMs: solve1.velocityMs,
        capped: solve1.capped,
        powerComponents: powerComponents(solve1.velocityMs, env1, physical1),
        timeStepS: timeStep1,
        cumulativeTimeS: cumulativeTime1,
      },
      rider2: {
        velocityMs: solve2.velocityMs,
        capped: solve2.capped,
        powerComponents: powerComponents(solve2.velocityMs, env2, physical2),
        timeStepS: timeStep2,
        cumulativeTimeS: cumulativeTime2,
      },
      timeGapS: cumulativeTime1 - cumulativeTime2,
    };
  });

  const avgVelocity1 = cumulativeTime1 > 0 ? route.totalDistanceM / cumulativeTime1 : 0;
  const avgVelocity2 = cumulativeTime2 > 0 ? route.totalDistanceM / cumulativeTime2 : 0;

  let winner: 'rider1' | 'rider2' | 'tie' = 'tie';
  if (cumulativeTime1 < cumulativeTime2) winner = 'rider1';
  else if (cumulativeTime2 < cumulativeTime1) winner = 'rider2';

  return {
    points,
    totalDistanceM: route.totalDistanceM,
    rider1: {
      crankPowerW: crankPower1,
      mechanicalPowerOutputW: targetPower1,
      finishTimeS: cumulativeTime1,
      avgVelocityMs: avgVelocity1,
      vo2: computeVO2Profile(physiology1.metabolicPowerW, physical1.riderMassKg),
    },
    rider2: {
      crankPowerW: crankPower2,
      mechanicalPowerOutputW: targetPower2,
      finishTimeS: cumulativeTime2,
      avgVelocityMs: avgVelocity2,
      vo2: computeVO2Profile(physiology2.metabolicPowerW, physical2.riderMassKg),
    },
    winner,
    marginS: Math.abs(cumulativeTime1 - cumulativeTime2),
    gains: {
      grossEfficiencyPct: percentGain(rider1.physiology.grossEfficiency, rider2.physiology.grossEfficiency),
      mechanicalPowerOutputPct: percentGain(targetPower1, targetPower2),
      velocityPct: percentGain(avgVelocity1, avgVelocity2),
      timeSavingS: cumulativeTime1 - cumulativeTime2,
    },
  };
}
