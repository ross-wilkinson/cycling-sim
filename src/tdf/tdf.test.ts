import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ARCHETYPE_SETTINGS,
  buildArchetypeRiders,
  frontalAreaM2,
  simulateStage,
  type ArchetypeSettings,
} from './archetypeModel';
import { clusterPeloton } from './kmeans';
import { TOUR_2025_PELOTON, TOUR_START_LIST_SIZE, samplePeloton, type PelotonRider } from './peloton';
import { STYLIZED_STAGES, buildSegmentRoute } from './stages';
import { loadTourRiders, loadTourYear } from './tour';
import { computeTour, riderId } from './tourResults';

function stats(riders: PelotonRider[]) {
  const n = riders.length;
  const mh = riders.reduce((s, r) => s + r.heightM, 0) / n;
  const mm = riders.reduce((s, r) => s + r.massKg, 0) / n;
  const cov = riders.reduce((s, r) => s + (r.heightM - mh) * (r.massKg - mm), 0) / n;
  const sh = Math.sqrt(riders.reduce((s, r) => s + (r.heightM - mh) ** 2, 0) / n);
  const sm = Math.sqrt(riders.reduce((s, r) => s + (r.massKg - mm) ** 2, 0) / n);
  return { mh, mm, r: cov / (sh * sm) };
}

const peloton = samplePeloton(2026);
const clustering = clusterPeloton(peloton);
const { mh, mm } = stats(peloton);
const reference = { heightM: mh, massKg: mm };

function stageWinner(stageId: string, settings: ArchetypeSettings) {
  const stage = STYLIZED_STAGES.find((s) => s.id === stageId)!;
  return simulateStage(stage, buildArchetypeRiders(clustering.clusters, reference, settings), settings);
}

describe('samplePeloton', () => {
  it('is deterministic for a seed and sized like a Tour start list', () => {
    expect(samplePeloton(7)).toEqual(samplePeloton(7));
    expect(samplePeloton(7)).not.toEqual(samplePeloton(8));
    expect(peloton).toHaveLength(TOUR_START_LIST_SIZE);
  });

  it('recovers the distribution it samples from', () => {
    const big = stats(samplePeloton(1, 20000));
    expect(big.mh).toBeCloseTo(TOUR_2025_PELOTON.heightMeanM, 2);
    expect(Math.abs(big.mm - TOUR_2025_PELOTON.massMeanKg)).toBeLessThan(0.2);
    expect(Math.abs(big.r - TOUR_2025_PELOTON.correlation)).toBeLessThan(0.02);
  });
});

describe('clusterPeloton', () => {
  it('recovers three well-separated groups and names them by mass', () => {
    const blob = (id0: number, h: number, m: number): PelotonRider[] =>
      Array.from({ length: 10 }, (_, i) => ({ id: id0 + i, heightM: h + (i % 3) * 0.002, massKg: m + (i % 4) * 0.2 }));
    const riders = [...blob(0, 1.9, 80), ...blob(10, 1.7, 58), ...blob(20, 1.8, 69)];
    const result = clusterPeloton(riders);
    expect(result.clusters.map((c) => c.riderIds.length)).toEqual([10, 10, 10]);
    expect(result.assignment.get(0)).toBe('Rouleur');
    expect(result.assignment.get(10)).toBe('Climber');
    expect(result.assignment.get(20)).toBe('All-Rounder');
  });

  it('assigns every rider and orders clusters lightest first', () => {
    expect(clustering.assignment.size).toBe(peloton.length);
    const masses = clustering.clusters.map((c) => c.massKg);
    expect(masses).toEqual([...masses].sort((a, b) => a - b));
  });
});

describe('archetype model', () => {
  it('scales frontal area up with height and mass', () => {
    expect(frontalAreaM2(1.85, 75)).toBeGreaterThan(frontalAreaM2(1.75, 60));
  });

  it('gives the lightest archetype the summit and the heaviest the flat by default', () => {
    expect(stageWinner('summit', DEFAULT_ARCHETYPE_SETTINGS).fastest).toBe('Climber');
    expect(stageWinner('flat', DEFAULT_ARCHETYPE_SETTINGS).fastest).toBe('Rouleur');
  });

  it('makes every archetype equal when power, drag and mass are all locked', () => {
    const allLocked = { ...DEFAULT_ARCHETYPE_SETTINGS, lockPower: true, lockCda: true, lockMass: true };
    for (const stage of STYLIZED_STAGES) {
      const result = stageWinner(stage.id, allLocked);
      for (const t of result.times) expect(t.gapS).toBeCloseTo(0, 6);
    }
  });

  it('exponent 1 gives equal W/kg and exponent 0 gives equal watts', () => {
    const perKg = buildArchetypeRiders(clustering.clusters, reference, { ...DEFAULT_ARCHETYPE_SETTINGS, powerMassExponent: 1 });
    for (const r of perKg) expect(r.powerWkg).toBeCloseTo(DEFAULT_ARCHETYPE_SETTINGS.referencePowerWkg, 6);
    const watts = buildArchetypeRiders(clustering.clusters, reference, { ...DEFAULT_ARCHETYPE_SETTINGS, powerMassExponent: 0 });
    expect(new Set(watts.map((r) => r.mechanicalPowerW.toFixed(6))).size).toBe(1);
  });
});

describe('buildSegmentRoute', () => {
  it('preserves distance and net elevation', () => {
    const route = buildSegmentRoute([
      { distanceKm: 2, slopePct: 5 },
      { distanceKm: 1, slopePct: -4 },
    ]);
    expect(route.totalDistanceM).toBeCloseTo(3000, 6);
    expect(route.points.at(-1)!.elevationM).toBeCloseTo(100 - 40, 6);
  });
});

describe('computeTour classification invariance', () => {
  it('keeps Climber < All-Rounder < Rouleur mean mass across powerMassExponent values', async () => {
    const [{ stages }, { riders }] = await Promise.all([loadTourYear(2025), loadTourRiders(2025)]);
    const sampleStages = [stages[0]!];
    const baseline = computeTour(sampleStages, riders, DEFAULT_ARCHETYPE_SETTINGS).classification.type;

    for (const powerMassExponent of [0, 0.5, 0.75, 1]) {
      const outcome = computeTour(sampleStages, riders, {
        ...DEFAULT_ARCHETYPE_SETTINGS,
        powerMassExponent,
      });
      expect(outcome.classification.type).toEqual(baseline);

      const meanMass = (role: 'Climber' | 'All-Rounder' | 'Rouleur') => {
        const own = riders.filter((r) => outcome.classification.type.get(riderId(r)) === role);
        return own.reduce((s, r) => s + r.massKg, 0) / own.length;
      };
      expect(meanMass('Climber')).toBeLessThan(meanMass('All-Rounder'));
      expect(meanMass('All-Rounder')).toBeLessThan(meanMass('Rouleur'));
    }
  });
});
