import type { Route } from '../parsers/types';
import { cumulativeTimes, routeTrack, type BreakawayInputs } from './breakaway';
import {
  DEFAULT_ARCHETYPE_SETTINGS,
  buildRider,
  toRiderConfig,
  type ArchetypeSettings,
  type PelotonReference,
} from './archetypeModel';
import { classifyBySuitability, type Classification } from './classify';
import { ARCHETYPE_ORDER, type ArchetypeName } from './kmeans';
import {
  isTimeTrial,
  speedTable,
  stageRoute,
  stageTerrain,
  stageTimeS,
  terrainFromRoute,
  type StageTerrain,
  type TourStage,
} from './tour';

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
  /** Road stages ridden in the bunch below the gradient threshold; time trials alone. */
  bunch: StageOutcome[];
  /** Every stage ridden alone. */
  solo: StageOutcome[];
  /** Per stage: the inputs for findBreakaways, or null for time trials. */
  breakawayInputs: (BreakawayInputs | null)[];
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

function summarize(timesS: Float64Array, typeOf: ArchetypeName[]): StageOutcome {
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
  const typeGapS = Object.fromEntries(
    ARCHETYPE_ORDER.map((n) => [n, medians[n] - fastest]),
  ) as Record<ArchetypeName, number>;
  const bunchFinish = Math.max(...timesS) - timesS[bestRider]! < 1;
  return { timesS, bestRider, typeGapS, bestType, bunchFinish };
}

/**
 * Every rider on the start list rides every stage at the same relative effort,
 * with their own height and mass, twice: once alone and once in the bunch,
 * where everyone rides at the bunch's speed on roads flatter than
 * `bunchBelowGradientPct`, so gaps open only on the climbs. Time trials are
 * always ridden alone. Extra routes (an uploaded course) count as road stages
 * and are appended after the Tour stages.
 */
export function computeTour(
  stages: TourStage[],
  riders: TourRider[],
  settings: ArchetypeSettings,
  extraRoutes: Route[] = [],
  bunchBelowGradientPct = 4,
): TourOutcome {
  const reference = pelotonReference(riders);
  // Classify riders using the baseline physical model so counterfactual settings
  // (e.g. powerMassExponent = 1.00 or locks) never flip who is a Climber vs Rouleur.
  const classification = classifyBySuitability(
    riders.map((r) => ({ id: riderId(r), heightM: r.heightM, massKg: r.massKg })),
    reference,
    DEFAULT_ARCHETYPE_SETTINGS,
  );
  const terrains: StageTerrain[] = [
    ...stages.map(stageTerrain),
    ...extraRoutes.map(terrainFromRoute),
  ];
  const bands = new Set(terrains.flatMap((t) => t.bands));
  const bunchTimes = terrains.map(() => new Float64Array(riders.length));
  const soloTimes = terrains.map(() => new Float64Array(riders.length));
  const bunch = {
    table: speedTable(
      toRiderConfig(
        buildRider('All-Rounder', reference.heightM, reference.massKg, reference, settings),
        settings,
        1.2,
      ),
      bands,
    ),
    belowGradientPct: bunchBelowGradientPct,
  };
  const timeTrial = terrains.map((_, s) => s < stages.length && isTimeTrial(stages[s]!));
  riders.forEach((r, i) => {
    const config = toRiderConfig(
      buildRider('Climber', r.heightM, r.massKg, reference, settings),
      settings,
      1.2,
    );
    const table = speedTable(config, bands);
    terrains.forEach((t, s) => {
      const alone = stageTimeS(t, table);
      soloTimes[s]![i] = alone;
      bunchTimes[s]![i] = timeTrial[s] ? alone : stageTimeS(t, table, bunch);
    });
  });

  const typeOf = riders.map((r) => classification.type.get(riderId(r))!);
  const bunchOut = bunchTimes.map((t) => summarize(t, typeOf));
  const soloOut = soloTimes.map((t) => summarize(t, typeOf));
  // Breakaways: each type's representative rider (its mean height and mass),
  // alone and in the bunch, along every road stage.
  const reps = Object.fromEntries(
    ARCHETYPE_ORDER.map((name) => {
      const own = riders.filter((_, i) => typeOf[i] === name);
      const h = own.length
        ? own.reduce((t, r) => t + r.heightM, 0) / own.length
        : reference.heightM;
      const m = own.length ? own.reduce((t, r) => t + r.massKg, 0) / own.length : reference.massKg;
      return [
        name,
        speedTable(
          toRiderConfig(buildRider('Climber', h, m, reference, settings), settings, 1.2),
          bands,
        ),
      ];
    }),
  ) as Record<ArchetypeName, ReturnType<typeof speedTable>>;
  const routes: Route[] = [...stages.map(stageRoute), ...extraRoutes];
  const breakawayInputs = routes.map((route, s): BreakawayInputs | null => {
    if (timeTrial[s]) return null;
    const track = routeTrack(route);
    const per = (withBunch: boolean) =>
      Object.fromEntries(
        ARCHETYPE_ORDER.map((n) => [
          n,
          cumulativeTimes(track, reps[n], withBunch ? bunch : undefined),
        ]),
      ) as Record<ArchetypeName, Float64Array>;
    return { track, alone: per(false), chase: per(true) };
  });
  return { reference, classification, bunch: bunchOut, solo: soloOut, breakawayInputs };
}
