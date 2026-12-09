import { describe, expect, it } from 'vitest';
import { mechanicalPowerOutput } from '../physics/power';
import { toRiderPhysicalParams } from '../physics/simulate';
import { solveGroundVelocity } from '../physics/solver';
import { DEFAULT_ARCHETYPE_SETTINGS, toRiderConfig } from './archetypeModel';
import {
  DESCENT_CAP_MS,
  TOUR_YEARS,
  airDensityAt,
  climbCategory,
  climbRoute,
  extractYearClimbs,
  findClimbs,
  loadTourYear,
  speedTable,
  stageRoute,
  stageTerrain,
  stageTimeS,
} from './tour';

const rider = {
  name: 'Climber' as const,
  heightM: 1.8,
  massKg: 68,
  mechanicalPowerW: 5.5 * 68,
  powerWkg: 5.5,
  cda: 0.3,
  powerPerCda: (5.5 * 68) / 0.3,
};
const config = toRiderConfig(rider, DEFAULT_ARCHETYPE_SETTINGS, 1.2);

describe('Tour stage data', () => {
  it('has 21 stages a year, each close to its GPX distance', async () => {
    for (const year of TOUR_YEARS) {
      const { stages } = await loadTourYear(year);
      expect(stages).toHaveLength(21);
      for (const s of stages) {
        expect(Math.abs((s.elevationM.length - 1) * s.stepM - s.distanceKm * 1000)).toBeLessThan(2 * s.stepM);
      }
    }
  });

  it('air density falls with altitude, about 18% by 2,000 m', () => {
    expect(airDensityAt(0)).toBeCloseTo(1.2, 6);
    expect(airDensityAt(2000) / airDensityAt(0)).toBeCloseTo(0.82, 2);
  });
});

describe('stageTimeS', () => {
  it('matches a point-by-point solve to within 0.2%', async () => {
    const { stages } = await loadTourYear(2025);
    const physical = toRiderPhysicalParams(config);
    const target = mechanicalPowerOutput(config.physiology, physical);
    for (const stage of [stages[0]!, stages[17]!]) {
      let direct = 0;
      const { points } = stageRoute(stage);
      for (let i = 1; i < points.length; i++) {
        const p = points[i]!;
        const alt = (p.elevationSmoothedM + points[i - 1]!.elevationSmoothedM) / 2;
        const v = solveGroundVelocity(
          target,
          { ...config.conditions, airDensityKgM3: airDensityAt(alt), slopePct: p.gradientPct },
          physical,
          { vMax: DESCENT_CAP_MS },
        ).velocityMs;
        direct += p.distanceStepM / v;
      }
      const terrain = stageTerrain(stage);
      const fast = stageTimeS(terrain, speedTable(config, terrain.bands));
      expect(Math.abs(fast - direct) / direct).toBeLessThan(0.002);
    }
  });

  it('runs a full start list over a full Tour quickly', async () => {
    const { stages } = await loadTourYear(2025);
    const terrains = stages.map(stageTerrain);
    const bands = new Set(terrains.flatMap((t) => t.bands));
    const t0 = performance.now();
    for (let r = 0; r < 184; r++) {
      const table = speedTable(config, bands);
      for (const t of terrains) stageTimeS(t, table);
    }
    const ms = performance.now() - t0;
    console.log(`184 riders x 21 stages: ${ms.toFixed(0)} ms, ${bands.size} altitude bands`);
    expect(ms).toBeLessThan(20000);
  });
});

describe('findClimbs', () => {
  it('finds the 2025 stage 14 climbs with plausible categories', async () => {
    const { stages } = await loadTourYear(2025);
    const climbs = findClimbs(stages[13]!);
    // Official: Tourmalet HC, Aspin 2, Peyresourde 1, Superbagneres HC (summit finish).
    expect(climbs.map((c) => c.category)).toEqual(['HC', '2', '2', 'HC']);
    const tourmalet = climbs[0]!;
    expect(tourmalet.summitElevationM).toBeGreaterThan(2000);
    expect(tourmalet.lengthKm).toBeGreaterThan(15);
    expect(tourmalet.averageGradientPct).toBeGreaterThan(6.5);
    expect(climbs.at(-1)!.summitKm).toBeGreaterThan(stages[13]!.distanceKm - 1);
  });

  it('keeps a climb whole across a small dip (2025 stage 18, the Glandon)', async () => {
    const { stages } = await loadTourYear(2025);
    const climbs = findClimbs(stages[17]!);
    // Official: Glandon HC (21.7 km at 5.1%), Madeleine HC, Col de la Loze HC (summit finish).
    expect(climbs.map((c) => c.category)).toEqual(['HC', 'HC', 'HC']);
    expect(climbs[0]!.lengthKm).toBeGreaterThan(20);
  });

  it('uses Strava gain thresholds: 80, 160, 320, 640 and 800 m', () => {
    expect([79, 81, 161, 321, 641, 801].map(climbCategory)).toEqual([null, '4', '3', '2', '1', 'HC']);
  });

  it('climbRoute rebases distance to 0 km and preserves length and elevation gain', async () => {
    const { stages } = await loadTourYear(2025);
    const stage14 = stages[13]!;
    const climbs = findClimbs(stage14);
    const tourmalet = climbs[0]!;
    const route = climbRoute(stage14, tourmalet);

    expect(route.points[0]!.cumulativeDistanceM).toBe(0);
    expect(route.totalDistanceM / 1000).toBeCloseTo(tourmalet.lengthKm, 1);
    const firstElev = route.points[0]!.elevationSmoothedM;
    const lastElev = route.points.at(-1)!.elevationSmoothedM;
    expect(Math.abs(lastElev - firstElev - tourmalet.gainM)).toBeLessThan(35);
  });

  it('extractYearClimbs extracts valid HC and Cat 1-3 climbs across 2022-2027', async () => {
    for (const year of TOUR_YEARS) {
      const { stages } = await loadTourYear(year);
      const entries = extractYearClimbs(stages, year);
      expect(entries.length).toBeGreaterThan(10);
      for (const entry of entries) {
        expect(['HC', '1', '2', '3']).toContain(entry.climb.category);
        expect(entry.lengthKm).toBeGreaterThan(0);
        expect(entry.gainM).toBeGreaterThan(160);
      }
    }
  });
});
