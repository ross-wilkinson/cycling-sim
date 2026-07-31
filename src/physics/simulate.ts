import { crankPower, mechanicalPowerOutput, powerComponents } from './power';
import { solveGroundVelocity } from './solver';
import type {
  EnvironmentParams,
  PowerComponents,
  RiderConfig,
  RiderPhysicalParams,
  RiderPhysiologyParams,
} from './types';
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

// ---------------------------------------------------------------------------
// Static comparison (no route file — the source app's original mode)
// ---------------------------------------------------------------------------

export interface RiderStaticResult {
  crankPowerW: number;
  mechanicalPowerOutputW: number;
  velocityMs: number;
  capped: boolean;
  /** Infinity if velocityMs is 0 (target power unreachable/zero). */
  finishTimeS: number;
  vo2: VO2Profile;
  /** Power breakdown at the solved operating point — feeds the Static Power Breakdown chart. */
  powerComponents: PowerComponents;
}

export interface StaticComparisonResult {
  rider1: RiderStaticResult;
  rider2: RiderStaticResult;
  /** Rider 2 relative to Rider 1, matching the source app's baseline convention. */
  gains: {
    grossEfficiencyPct: number;
    mechanicalPowerOutputPct: number;
    velocityPct: number;
    /** rider1 time - rider2 time; positive means rider 2 is faster. */
    timeSavingS: number;
  };
}

function computeRiderStatic(config: RiderConfig): RiderStaticResult {
  const physical = toRiderPhysicalParams(config);
  const physiology = toRiderPhysiologyParams(config);

  const crankPowerW = crankPower(physiology);
  const mechanicalPowerOutputW = mechanicalPowerOutput(physiology, physical);
  const solved = solveGroundVelocity(mechanicalPowerOutputW, config.environment, physical);
  const finishTimeS = solved.velocityMs > 0 ? (config.distanceKm * 1000) / solved.velocityMs : Infinity;
  const vo2 = computeVO2Profile(physiology.metabolicPowerW, physical.riderMassKg);

  return {
    crankPowerW,
    mechanicalPowerOutputW,
    velocityMs: solved.velocityMs,
    capped: solved.capped,
    finishTimeS,
    powerComponents: powerComponents(solved.velocityMs, config.environment, physical),
    vo2,
  };
}

function percentGain(baseline: number, value: number): number {
  return baseline === 0 ? 0 : ((value - baseline) / baseline) * 100;
}

/**
 * The static (no-route) two-rider comparison — reproduces the source app's
 * "Static Analysis" table, using each rider's own manually-entered
 * environment/distance rather than a shared uploaded route.
 */
export function simulateStaticComparison(rider1: RiderConfig, rider2: RiderConfig): StaticComparisonResult {
  const r1 = computeRiderStatic(rider1);
  const r2 = computeRiderStatic(rider2);

  return {
    rider1: r1,
    rider2: r2,
    gains: {
      grossEfficiencyPct: percentGain(rider1.physiology.grossEfficiency, rider2.physiology.grossEfficiency),
      mechanicalPowerOutputPct: percentGain(r1.mechanicalPowerOutputW, r2.mechanicalPowerOutputW),
      velocityPct: percentGain(r1.velocityMs, r2.velocityMs),
      timeSavingS: r1.finishTimeS - r2.finishTimeS,
    },
  };
}

// ---------------------------------------------------------------------------
// Route head-to-head simulation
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
}

/**
 * Head-to-head simulation over an uploaded route: both riders hold their
 * (manually-entered) metabolic power output constant and the solver is
 * re-run per route point with that point's gradient substituted into each
 * rider's environment — everything else (wind, air density, gravity) comes
 * from the rider's own configured environment. This is the same
 * solveGroundVelocity + powerComponents + computeVO2Profile composition
 * simulateStaticComparison uses; only the driving loop differs.
 */
export function simulateRoute(rider1: RiderConfig, rider2: RiderConfig, route: Route): RouteSimulationResult {
  const physical1 = toRiderPhysicalParams(rider1);
  const physiology1 = toRiderPhysiologyParams(rider1);
  const targetPower1 = mechanicalPowerOutput(physiology1, physical1);

  const physical2 = toRiderPhysicalParams(rider2);
  const physiology2 = toRiderPhysiologyParams(rider2);
  const targetPower2 = mechanicalPowerOutput(physiology2, physical2);

  let cumulativeTime1 = 0;
  let cumulativeTime2 = 0;

  const points: RoutePointResult[] = route.points.map((point) => {
    const env1: EnvironmentParams = { ...rider1.environment, slopePct: point.gradientPct };
    const env2: EnvironmentParams = { ...rider2.environment, slopePct: point.gradientPct };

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
      finishTimeS: cumulativeTime1,
      avgVelocityMs: avgVelocity1,
      vo2: computeVO2Profile(physiology1.metabolicPowerW, physical1.riderMassKg),
    },
    rider2: {
      finishTimeS: cumulativeTime2,
      avgVelocityMs: avgVelocity2,
      vo2: computeVO2Profile(physiology2.metabolicPowerW, physical2.riderMassKg),
    },
    winner,
    marginS: Math.abs(cumulativeTime1 - cumulativeTime2),
  };
}
