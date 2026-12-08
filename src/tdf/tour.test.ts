import { describe, expect, it } from 'vitest';
import { mechanicalPowerOutput } from '../physics/power';
import { toRiderPhysicalParams } from '../physics/simulate';
import { solveGroundVelocity } from '../physics/solver';
import { DEFAULT_ARCHETYPE_SETTINGS, toRiderConfig } from './archetypeModel';
import { DESCENT_CAP_MS, TOUR_YEARS, airDensityAt, loadTourYear, speedTable, stageRoute, stageTerrain, stageTimeS } from './tour';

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
