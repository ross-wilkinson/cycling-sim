import { describe, expect, it } from 'vitest';
import { mechanicalPowerOutput, powerComponents } from './power';
import { simulateRoute } from './simulate';
import { solveGroundVelocity } from './solver';
import type { RiderConfig } from './types';
import { buildManualRoute } from '../parsers/manualRoute';
import type { Route, RoutePoint } from '../parsers/types';

// Mirrors the source R app's default Rider 1/Rider 2 preset (Alpe d'Huez, Pantani).
const defaultRiderConfig: RiderConfig = {
  physiology: { metabolicPowerW: 1620, grossEfficiency: 0.23, riderMassKg: 57, bikeMassKg: 7 },
  aero: { cda: 0.2565, crr: 0.0032, spokeDragFactor: 0.0044, drivetrainEfficiencyPct: 97.6 },
  conditions: { windVelocityMs: 0, windDirectionDeg: 0, rideDirectionDeg: 0, airDensityKgM3: 1.06, gravityMs2: 9.81 },
};

function cloneRider(overrides: Partial<RiderConfig> = {}): RiderConfig {
  return {
    physiology: { ...defaultRiderConfig.physiology, ...overrides.physiology },
    aero: { ...defaultRiderConfig.aero, ...overrides.aero },
    conditions: { ...defaultRiderConfig.conditions, ...overrides.conditions },
  };
}

const DEFAULT_COURSE = buildManualRoute(8.1, 13.8);

describe('simulateRoute — manual (single-segment) course regression', () => {
  it('reproduces the source app default Rider1/Rider2 table (identical riders -> zero gains)', () => {
    const result = simulateRoute(cloneRider(), cloneRider(), DEFAULT_COURSE);

    expect(result.gains.grossEfficiencyPct).toBeCloseTo(0, 9);
    expect(result.gains.mechanicalPowerOutputPct).toBeCloseTo(0, 9);
    expect(result.gains.velocityPct).toBeCloseTo(0, 9);
    expect(result.gains.timeSavingS).toBeCloseTo(0, 6);

    // Cross-checked against Pantani's real, independently-documented 37m35s
    // Alpe d'Huez KOM (13.8km) — an oracle this code has no way to "know"
    // except by correctly porting the physics.
    expect(result.rider1.avgVelocityMs).toBeCloseTo(6.12, 1);
    expect(result.rider1.finishTimeS).toBeCloseTo(37 * 60 + 35, -1);
  });

  it('includes a power breakdown at the solved operating point, feeding the Static Power Breakdown chart', () => {
    const rider = cloneRider();
    const result = simulateRoute(rider, cloneRider(), DEFAULT_COURSE);

    const physical = {
      riderMassKg: rider.physiology.riderMassKg,
      bikeMassKg: rider.physiology.bikeMassKg,
      cda: rider.aero.cda,
      crr: rider.aero.crr,
      spokeDragFactor: rider.aero.spokeDragFactor,
      drivetrainEfficiencyPct: rider.aero.drivetrainEfficiencyPct,
    };
    const operatingPoint = result.points[1]!;
    const expected = powerComponents(
      operatingPoint.rider1.velocityMs,
      { ...rider.conditions, slopePct: operatingPoint.gradientPct },
      physical,
    );

    expect(operatingPoint.rider1.powerComponents).toEqual(expected);
    expect(operatingPoint.rider1.powerComponents.totalW).toBeCloseTo(result.rider1.mechanicalPowerOutputW, 3);
  });

  it('reports ~2% gain for a 0.20 -> 0.2040 gross efficiency improvement ("Idea #1")', () => {
    const shared = { physiology: { metabolicPowerW: 1125, grossEfficiency: 0.2, riderMassKg: 75, bikeMassKg: 10 } };
    const rider1 = cloneRider(shared);
    const rider2 = cloneRider({ ...shared, physiology: { ...shared.physiology, grossEfficiency: 0.204 } });

    const result = simulateRoute(rider1, rider2, DEFAULT_COURSE);

    expect(result.gains.grossEfficiencyPct).toBeCloseTo(2, 6);
    expect(result.gains.mechanicalPowerOutputPct).toBeCloseTo(2, 6);
    expect(result.gains.velocityPct).toBeGreaterThan(0);
    expect(result.gains.timeSavingS).toBeGreaterThan(0); // rider 2 (higher GE) finishes faster
  });

  it('lets riders diverge in wind/air-density/gravity while racing the same course', () => {
    const calmRider = cloneRider();
    const headwindRider = cloneRider({ conditions: { ...defaultRiderConfig.conditions, windVelocityMs: 5 } });

    const result = simulateRoute(calmRider, headwindRider, DEFAULT_COURSE);

    // Same course, same physiology/aero — a headwind is the only difference,
    // and it should cost rider 2 time (more aero drag to overcome).
    expect(result.rider2.finishTimeS).toBeGreaterThan(result.rider1.finishTimeS);
    expect(result.winner).toBe('rider1');
  });
});

function makeSyntheticRoute(): Route {
  const points: RoutePoint[] = [
    {
      lat: null,
      lon: null,
      elevationM: 1000,
      elevationSmoothedM: 1000,
      distanceStepM: 0,
      cumulativeDistanceM: 0,
      gradientPct: 0,
    },
    {
      lat: null,
      lon: null,
      elevationM: 1050,
      elevationSmoothedM: 1050,
      distanceStepM: 500,
      cumulativeDistanceM: 500,
      gradientPct: 8,
    },
    {
      lat: null,
      lon: null,
      elevationM: 1100,
      elevationSmoothedM: 1100,
      distanceStepM: 500,
      cumulativeDistanceM: 1000,
      gradientPct: 8,
    },
  ];
  return { points, totalDistanceM: 1000, sourceFormat: 'gpx', hasGps: false };
}

describe('simulateRoute — multi-point uploaded route', () => {
  it('gives identical riders a zero time gap throughout and a tie result', () => {
    const route = makeSyntheticRoute();
    const result = simulateRoute(cloneRider(), cloneRider(), route);

    for (const point of result.points) {
      expect(point.timeGapS).toBeCloseTo(0, 9);
    }
    expect(result.winner).toBe('tie');
    expect(result.marginS).toBeCloseTo(0, 9);
    expect(result.rider1.finishTimeS).toBeCloseTo(result.rider2.finishTimeS, 9);
  });

  it('produces monotonically increasing cumulative time for each rider', () => {
    const route = makeSyntheticRoute();
    const result = simulateRoute(cloneRider(), cloneRider(), route);

    for (let i = 1; i < result.points.length; i++) {
      expect(result.points[i]!.rider1.cumulativeTimeS).toBeGreaterThanOrEqual(result.points[i - 1]!.rider1.cumulativeTimeS);
      expect(result.points[i]!.rider2.cumulativeTimeS).toBeGreaterThanOrEqual(result.points[i - 1]!.rider2.cumulativeTimeS);
    }
  });

  it('declares the higher-power rider the winner with a positive margin', () => {
    const route = makeSyntheticRoute();
    const strongRider = cloneRider({ physiology: { ...defaultRiderConfig.physiology, metabolicPowerW: 2200 } });
    const weakRider = cloneRider({ physiology: { ...defaultRiderConfig.physiology, metabolicPowerW: 1200 } });

    const result = simulateRoute(strongRider, weakRider, route);

    expect(result.winner).toBe('rider1');
    expect(result.marginS).toBeGreaterThan(0);
    expect(result.rider1.finishTimeS).toBeLessThan(result.rider2.finishTimeS);
  });

  it('uses the same solveGroundVelocity/mechanicalPowerOutput composition as a direct call (no forked logic)', () => {
    const route = makeSyntheticRoute();
    const rider = cloneRider();
    const result = simulateRoute(rider, cloneRider(), route);

    const physical = {
      riderMassKg: rider.physiology.riderMassKg,
      bikeMassKg: rider.physiology.bikeMassKg,
      cda: rider.aero.cda,
      crr: rider.aero.crr,
      spokeDragFactor: rider.aero.spokeDragFactor,
      drivetrainEfficiencyPct: rider.aero.drivetrainEfficiencyPct,
    };
    const targetPower = mechanicalPowerOutput(
      { metabolicPowerW: rider.physiology.metabolicPowerW, grossEfficiency: rider.physiology.grossEfficiency },
      physical,
    );
    const secondPoint = route.points[1]!;
    const expectedVelocity = solveGroundVelocity(
      targetPower,
      { ...rider.conditions, slopePct: secondPoint.gradientPct },
      physical,
    ).velocityMs;

    expect(result.points[1]!.rider1.velocityMs).toBeCloseTo(expectedVelocity, 9);
  });

  it('handles an empty route without throwing', () => {
    const emptyRoute: Route = { points: [], totalDistanceM: 0, sourceFormat: 'gpx', hasGps: false };
    const result = simulateRoute(cloneRider(), cloneRider(), emptyRoute);

    expect(result.points).toEqual([]);
    expect(result.rider1.finishTimeS).toBe(0);
    expect(result.rider2.finishTimeS).toBe(0);
    expect(result.winner).toBe('tie');
  });

  it('produces lower aero drag and faster speed at high altitude when altitudeAdjustedAirDensity is true while leaving default unchanged', () => {
    const highRoute: Route = {
      points: [
        { lat: null, lon: null, elevationM: 2200, elevationSmoothedM: 2200, distanceStepM: 0, cumulativeDistanceM: 0, gradientPct: 0 },
        { lat: null, lon: null, elevationM: 2225, elevationSmoothedM: 2225, distanceStepM: 500, cumulativeDistanceM: 500, gradientPct: 5 },
        { lat: null, lon: null, elevationM: 2250, elevationSmoothedM: 2250, distanceStepM: 500, cumulativeDistanceM: 1000, gradientPct: 5 },
      ],
      totalDistanceM: 1000,
      sourceFormat: 'gpx',
      hasGps: false,
    };
    const r1 = cloneRider({ conditions: { ...defaultRiderConfig.conditions, airDensityKgM3: 1.2 } });
    const r2 = cloneRider({ conditions: { ...defaultRiderConfig.conditions, airDensityKgM3: 1.2 } });

    const defaultRes = simulateRoute(r1, r2, highRoute);
    const explicitFalseRes = simulateRoute(r1, r2, highRoute, { altitudeAdjustedAirDensity: false });
    expect(defaultRes).toEqual(explicitFalseRes);

    const isaRes = simulateRoute(r1, r2, highRoute, { altitudeAdjustedAirDensity: true });
    expect(isaRes.rider1.finishTimeS).toBeLessThan(defaultRes.rider1.finishTimeS);
    expect(isaRes.points[1]!.rider1.powerComponents.aeroW).toBeLessThan(
      defaultRes.points[1]!.rider1.powerComponents.aeroW,
    );
  });
});
