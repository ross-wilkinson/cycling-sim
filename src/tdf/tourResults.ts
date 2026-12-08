import type { Route } from '../parsers/types';
import { buildRider, toRiderConfig, type ArchetypeSettings, type PelotonReference } from './archetypeModel';
import { classifyBySuitability, type Classification } from './classify';
import { ARCHETYPE_ORDER, type ArchetypeName } from './kmeans';
import { isTimeTrial, speedTable, stageTerrain, stageTimeS, terrainFromRoute, type StageTerrain, type TourStage } from './tour';

export interface TourRider {
  bib: number;
  name: string;
  team: string;
  abandoned: boolean;
  heightM: number;
  massKg: number;
  heightEstimated: boolean;
  massEstimated: boolean;
  wikidata: string | null;
}

export interface TourRiders {
  year: number;
  /** 2027 has no start list yet, so it reuses 2026's. */
  startListYear: number;
  source: string;
  massFromHeight: { intercept: number; slope: number; residualSdKg: number; n: number };
  riders: TourRider[];
}

export interface StageOutcome {
  /** Solo time (s) per rider, in start-list order. */
  timesS: Float64Array;
  /** Index of the rider the stage suits best (fastest solo time). */
  bestRider: number;
  /** Median solo time of each type, as a gap (s) behind the fastest type's median. */
  typeGapS: Record<ArchetypeName, number>;
  bestType: ArchetypeName;
  /** True when no rider gains a second on anyone: the bunch arrives together and a sprint decides. */
  bunchFinish: boolean;
}

export interface TourOutcome {
  reference: PelotonReference;
  classification: Classification;
  stages: StageOutcome[];
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Names are unique within a start list; bib numbers on the source pages are not always. */
export const riderId = (r: TourRider) => r.name;

/** The reference rider is the start list's own average. */
export function pelotonReference(riders: TourRider[]): PelotonReference {
  return {
    heightM: riders.reduce((s, r) => s + r.heightM, 0) / riders.length,
    massKg: riders.reduce((s, r) => s + r.massKg, 0) / riders.length,
  };
}

/**
 * Every rider on the start list rides every stage at the same relative effort,
 * with their own height and mass. Time trials are always ridden alone. On road
 * stages, `bunchBelowGradientPct` (when set) puts everyone in the bunch on
 * roads flatter than that, so gaps open only on the climbs. Extra routes (an
 * uploaded course) count as road stages and are appended after the Tour stages.
 */
export function computeTour(
  stages: TourStage[],
  riders: TourRider[],
  settings: ArchetypeSettings,
  extraRoutes: Route[] = [],
  bunchBelowGradientPct: number | null = null,
): TourOutcome {
  const reference = pelotonReference(riders);
  const classification = classifyBySuitability(
    riders.map((r) => ({ id: riderId(r), heightM: r.heightM, massKg: r.massKg })),
    reference,
    settings,
  );
  const terrains: StageTerrain[] = [...stages.map(stageTerrain), ...extraRoutes.map(terrainFromRoute)];
  const bands = new Set(terrains.flatMap((t) => t.bands));
  const times = terrains.map(() => new Float64Array(riders.length));
  const bunch =
    bunchBelowGradientPct === null
      ? undefined
      : {
          table: speedTable(toRiderConfig(buildRider('All-Rounder', reference.heightM, reference.massKg, reference, settings), settings, 1.2), bands),
          belowGradientPct: bunchBelowGradientPct,
        };
  const solo = terrains.map((_, s) => s < stages.length && isTimeTrial(stages[s]!));
  riders.forEach((r, i) => {
    const config = toRiderConfig(buildRider('Climber', r.heightM, r.massKg, reference, settings), settings, 1.2);
    const table = speedTable(config, bands);
    terrains.forEach((t, s) => {
      times[s]![i] = stageTimeS(t, table, solo[s] ? undefined : bunch);
    });
  });

  const typeOf = riders.map((r) => classification.type.get(riderId(r))!);
  return {
    reference,
    classification,
    stages: times.map((timesS) => {
      let bestRider = 0;
      timesS.forEach((t, i) => {
        if (t < timesS[bestRider]!) bestRider = i;
      });
      const medians = Object.fromEntries(
        ARCHETYPE_ORDER.map((name) => {
          const own = [...timesS].filter((_, i) => typeOf[i] === name);
          return [name, own.length ? median(own) : Infinity];
        }),
      ) as Record<ArchetypeName, number>;
      const fastest = Math.min(...Object.values(medians));
      const bestType = ARCHETYPE_ORDER.find((n) => medians[n] === fastest)!;
      const typeGapS = Object.fromEntries(ARCHETYPE_ORDER.map((n) => [n, medians[n] - fastest])) as Record<ArchetypeName, number>;
      const bunchFinish = Math.max(...timesS) - timesS[bestRider]! < 1;
      return { timesS, bestRider, typeGapS, bestType, bunchFinish };
    }),
  };
}
