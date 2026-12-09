import { smoothElevation } from '../parsers/routeProcessing';
import type { Route, RoutePoint } from '../parsers/types';
import { airDensityAt } from '../physics/constants';
import { mechanicalPowerOutput } from '../physics/power';
import { toRiderPhysicalParams } from '../physics/simulate';
import { solveGroundVelocity } from '../physics/solver';
import type { RiderConfig } from '../physics/types';
import type { TourRiders } from './tourResults';

export { airDensityAt };

/**
 * Real Tour de France stages, 2022-2027. Each profile is the stage's GPX file
 * (cyclingstage.com) resampled to one elevation every 100 m, with the
 * coordinates dropped. The build script lives outside this repo, with the raw
 * files: cycling-sim-data/scripts/build_stages.py.
 */
export interface TourStage {
  stage: number;
  /** Start and finish towns. */
  route: string;
  /** The index page's label: flat, hills, mountains, ITT, cobbles, gravel. */
  type: string;
  listedKm: string;
  distanceKm: number;
  climbM: number;
  stepM: number;
  elevationM: number[];
  /** Set when the file and the index page disagree. */
  note?: string;
}

export interface TourYear {
  year: number;
  source: string;
  stages: TourStage[];
}

export const TOUR_YEARS = [2022, 2023, 2024, 2025, 2026, 2027] as const;
export type TourYearId = (typeof TOUR_YEARS)[number];

const yearFiles = import.meta.glob<TourYear>('./data/stages-*.json', { import: 'default' });

const riderFiles = import.meta.glob<TourRiders>('./data/riders-*.json', { import: 'default' });

/** Loads one year's start list, with heights and masses. */
export async function loadTourRiders(year: TourYearId): Promise<TourRiders> {
  const load = riderFiles[`./data/riders-${year}.json`];
  if (!load) throw new Error(`No start list for ${year}`);
  return load();
}

/** Loads one year's stages on demand, so the page never ships all six years at once. */
export async function loadTourYear(year: TourYearId): Promise<TourYear> {
  const load = yearFiles[`./data/stages-${year}.json`];
  if (!load) throw new Error(`No stage data for ${year}`);
  return load();
}

/** Time trials are ridden alone; every other stage is a road stage. */
export function isTimeTrial(stage: TourStage): boolean {
  return /ITT|TTT/i.test(stage.type);
}

/** Same clamp and smoothing window as uploaded GPX files (routeProcessing.ts). */
const GRADIENT_CLAMP_PCT = 25;
const SMOOTHING_WINDOW = 5;
/** Altitude bands for air density. 100 m changes density by about 1%. */
export const BAND_M = 100;
/** Speeds are solved on this gradient grid and interpolated between. */
const GRID_STEP_PCT = 0.25;
/**
 * Descent speed cap. Riders brake for corners, so on a long descent nobody
 * reaches the speed that power and gravity alone would give. 80 km/h is a
 * modeling choice, not a measured value.
 */
export const DESCENT_CAP_MS = 80 / 3.6;

/** One stage as a Route, for charts and for the existing head-to-head simulator. */
export function stageRoute(stage: TourStage): Route {
  const smoothed = smoothElevation(stage.elevationM, SMOOTHING_WINDOW);
  const points: RoutePoint[] = smoothed.map((elevation, i) => {
    const step = i === 0 ? 0 : stage.stepM;
    const rise = i === 0 ? 0 : elevation - smoothed[i - 1]!;
    const gradientPct = step > 0 ? Math.max(-GRADIENT_CLAMP_PCT, Math.min(GRADIENT_CLAMP_PCT, (rise / step) * 100)) : 0;
    return {
      lat: null,
      lon: null,
      elevationM: stage.elevationM[i]!,
      elevationSmoothedM: elevation,
      distanceStepM: step,
      cumulativeDistanceM: i * stage.stepM,
      gradientPct,
    };
  });
  return { points, totalDistanceM: (points.length - 1) * stage.stepM, sourceFormat: 'gpx', hasGps: false };
}

/** A stage reduced to how many meters it spends at each gradient, in each altitude band. */
export interface StageTerrain {
  bands: number[];
  /** Parallel arrays: band index, gradient, meters. */
  bandIndex: Int32Array;
  gradientPct: Float64Array;
  meters: Float64Array;
}

export function stageTerrain(stage: TourStage): StageTerrain {
  return terrainFromRoute(stageRoute(stage));
}

/** Any Route (a Tour stage or an uploaded course) reduced to meters per gradient per altitude band. */
export function terrainFromRoute({ points }: Route): StageTerrain {
  const bins = new Map<string, { band: number; gradient: number; meters: number }>();
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    if (p.distanceStepM <= 0) continue;
    const band = Math.floor((p.elevationSmoothedM + points[i - 1]!.elevationSmoothedM) / 2 / BAND_M);
    const gradient = Math.round(p.gradientPct * 10) / 10;
    const key = `${band}|${gradient}`;
    const bin = bins.get(key);
    if (bin) bin.meters += p.distanceStepM;
    else bins.set(key, { band, gradient, meters: p.distanceStepM });
  }
  const bands = [...new Set([...bins.values()].map((b) => b.band))].sort((a, b) => a - b);
  const all = [...bins.values()];
  return {
    bands,
    bandIndex: Int32Array.from(all, (b) => bands.indexOf(b.band)),
    gradientPct: Float64Array.from(all, (b) => b.gradient),
    meters: Float64Array.from(all, (b) => b.meters),
  };
}

const GRID = Array.from(
  { length: Math.round((2 * GRADIENT_CLAMP_PCT) / GRID_STEP_PCT) + 1 },
  (_, i) => -GRADIENT_CLAMP_PCT + i * GRID_STEP_PCT,
);

/** Speed (m/s) for one rider at every grid gradient, in each altitude band. */
export type SpeedTable = Map<number, Float64Array>;

export function speedTable(config: RiderConfig, bands: Iterable<number>): SpeedTable {
  const physical = toRiderPhysicalParams(config);
  const target = mechanicalPowerOutput(
    { metabolicPowerW: config.physiology.metabolicPowerW, grossEfficiency: config.physiology.grossEfficiency },
    physical,
  );
  const table: SpeedTable = new Map();
  for (const band of bands) {
    const airDensityKgM3 = airDensityAt((band + 0.5) * BAND_M);
    table.set(
      band,
      Float64Array.from(GRID, (slopePct) =>
        solveGroundVelocity(target, { ...config.conditions, airDensityKgM3, slopePct }, physical, { vMax: DESCENT_CAP_MS })
          .velocityMs,
      ),
    );
  }
  return table;
}

export function speedAt(row: Float64Array, gradientPct: number): number {
  const x = (gradientPct + GRADIENT_CLAMP_PCT) / GRID_STEP_PCT;
  const i = Math.min(row.length - 2, Math.max(0, Math.floor(x)));
  const f = x - i;
  return row[i]! * (1 - f) + row[i + 1]! * f;
}

/**
 * How the bunch is modeled on road stages. On roads flatter than
 * `belowGradientPct`, every rider sits in the bunch and moves at the bunch's
 * speed (the average rider's), so no gaps open there. Gaps open only on
 * steeper climbs, where speeds are low and shelter is worth little. The
 * threshold is a modeling choice, not a measured value.
 */
export interface BunchModel {
  table: SpeedTable;
  belowGradientPct: number;
}

/** Finishing time (s) for one rider on one stage: alone, or sheltered by the bunch below the threshold. */
export function stageTimeS(terrain: StageTerrain, table: SpeedTable, bunch?: BunchModel): number {
  let time = 0;
  for (let k = 0; k < terrain.meters.length; k++) {
    const band = terrain.bands[terrain.bandIndex[k]!]!;
    const gradient = terrain.gradientPct[k]!;
    const source = bunch && gradient < bunch.belowGradientPct ? bunch.table : table;
    const row = source.get(band);
    if (!row) throw new Error('speedTable is missing an altitude band this stage uses');
    time += terrain.meters[k]! / speedAt(row, gradient);
  }
  return time;
}

export type ClimbCategory = 'HC' | '1' | '2' | '3' | '4';

export interface Climb {
  category: ClimbCategory;
  startKm: number;
  summitKm: number;
  summitElevationM: number;
  lengthKm: number;
  gainM: number;
  averageGradientPct: number;
}

/**
 * Strava's published rule (support.strava.com, "How Does Strava Categorize
 * Climbs?", checked 2026-12-08): length in meters x grade in percent, with
 * Cat 4 > 8,000, Cat 3 > 16,000, Cat 2 > 32,000, Cat 1 > 64,000 and
 * HC > 80,000. Length x grade is 100 x the elevation gain, so the thresholds
 * are gains of 80, 160, 320, 640 and 800 m. The race organizer sets the
 * official categories by judgment, so these are estimates.
 */
export function climbCategory(gainM: number): ClimbCategory | null {
  const score = gainM * 100;
  if (score > 80000) return 'HC';
  if (score > 64000) return '1';
  if (score > 32000) return '2';
  if (score > 16000) return '3';
  if (score > 8000) return '4';
  return null;
}

/** A dip smaller than this does not end a climb. */
const CLIMB_HYSTERESIS_M = 25;
/** Modeling choice, not part of Strava's rule: a long gentle drag is not a climb. */
const CLIMB_MIN_AVERAGE_PCT = 3;
/** A dip inside a climb smaller than this share of the climb's gain doesn't split it. */
const CLIMB_MERGE_DIP_FRACTION = 0.1;

/** Finds categorized climbs in a stage profile (estimated categories; see climbCategory). */
export function findClimbs(stage: TourStage): Climb[] {
  const e = smoothElevation(stage.elevationM, SMOOTHING_WINDOW);
  const step = stage.stepM;
  // Valley-to-peak runs, with hysteresis so small bumps don't split a climb.
  const runs: [number, number][] = [];
  let valley = 0;
  let peak = 0;
  let rising = false;
  for (let i = 1; i < e.length; i++) {
    if (rising) {
      if (e[i]! > e[peak]!) peak = i;
      else if (e[peak]! - e[i]! > CLIMB_HYSTERESIS_M) {
        runs.push([valley, peak]);
        rising = false;
        valley = i;
      }
    } else {
      if (e[i]! < e[valley]!) valley = i;
      else if (e[i]! - e[valley]! > CLIMB_HYSTERESIS_M) {
        rising = true;
        peak = i;
      }
    }
  }
  if (rising) runs.push([valley, peak]);
  // A pass often dips on the way up. When the next summit is higher and the dip
  // is small next to the whole climb, it is still one climb.
  for (let k = 0; k + 1 < runs.length; ) {
    const [v0, p0] = runs[k]!;
    const [v1, p1] = runs[k + 1]!;
    if (e[p1]! > e[p0]! && e[p0]! - e[v1]! < CLIMB_MERGE_DIP_FRACTION * (e[p1]! - e[v0]!)) {
      runs.splice(k, 2, [v0, p1]);
    } else k++;
  }

  const climbs: Climb[] = [];
  for (const [valleyIndex, b] of runs) {
    // Start the climb where gain^2 / length peaks: that drops a gentle run-in
    // and keeps the steep core, the stretch a rider would call "the climb".
    let a = valleyIndex;
    let best = -Infinity;
    for (let i = valleyIndex; i < b; i++) {
      const gain = e[b]! - e[i]!;
      const score = (gain * gain) / ((b - i) * step);
      if (score > best) {
        best = score;
        a = i;
      }
    }
    const gainM = e[b]! - e[a]!;
    const lengthM = (b - a) * step;
    const avg = lengthM > 0 ? (gainM / lengthM) * 100 : 0;
    const category = climbCategory(gainM);
    if (!category || avg < CLIMB_MIN_AVERAGE_PCT) continue;
    climbs.push({
      category,
      startKm: (a * step) / 1000,
      summitKm: (b * step) / 1000,
      summitElevationM: stage.elevationM[b]!,
      lengthKm: lengthM / 1000,
      gainM,
      averageGradientPct: avg,
    });
  }
  return climbs;
}

export interface StageClimbEntry {
  id: string;
  year?: TourYearId;
  stageNumber: number;
  stageName: string;
  climb: Climb;
  lengthKm: number;
  gainM: number;
  averageGradientPct: number;
  summitElevationM: number;
  label: string;
}

const CLIMB_SORT_RANK: Record<ClimbCategory, number> = { HC: 0, '1': 1, '2': 2, '3': 3, '4': 4 };

/**
 * Slices one categorized climb out of a TourStage into a standalone Route
 * starting at distanceKm = 0, preserving real elevationM and smoothed gradients.
 */
export function climbRoute(stage: TourStage, climb: Climb): Route {
  const startIdx = Math.max(0, Math.floor((climb.startKm * 1000) / stage.stepM + 1e-6));
  const rawEndIdx = Math.min(
    stage.elevationM.length - 1,
    Math.ceil((climb.summitKm * 1000) / stage.stepM - 1e-6),
  );
  const endIdx = Math.max(startIdx + 1, rawEndIdx);
  const sliced = stage.elevationM.slice(startIdx, Math.min(stage.elevationM.length, endIdx + 1));
  const smoothed = smoothElevation(sliced, SMOOTHING_WINDOW);
  const points: RoutePoint[] = smoothed.map((elevation, i) => {
    const step = i === 0 ? 0 : stage.stepM;
    const rise = i === 0 ? 0 : elevation - smoothed[i - 1]!;
    const gradientPct =
      step > 0 ? Math.max(-GRADIENT_CLAMP_PCT, Math.min(GRADIENT_CLAMP_PCT, (rise / step) * 100)) : 0;
    return {
      lat: null,
      lon: null,
      elevationM: sliced[i]!,
      elevationSmoothedM: elevation,
      distanceStepM: step,
      cumulativeDistanceM: i * stage.stepM,
      gradientPct,
    };
  });
  return { points, totalDistanceM: Math.max(0, (points.length - 1) * stage.stepM), sourceFormat: 'gpx', hasGps: false };
}

/**
 * Extracts all HC, Cat 1, Cat 2, and Cat 3 climbs across a year's stages,
 * sorted by category difficulty (HC -> 1 -> 2 -> 3) then elevation gain descending.
 */
export function extractYearClimbs(stages: TourStage[], year?: TourYearId): StageClimbEntry[] {
  const entries: StageClimbEntry[] = [];
  for (const stage of stages) {
    const climbs = findClimbs(stage).filter((c) => c.category !== '4');
    climbs.forEach((climb, idx) => {
      const catLabel = climb.category === 'HC' ? 'HC' : `Cat ${climb.category}`;
      const prefix = year !== undefined ? `${year}-` : '';
      entries.push({
        id: `${prefix}s${stage.stage}-c${idx + 1}`,
        ...(year !== undefined ? { year } : {}),
        stageNumber: stage.stage,
        stageName: stage.route,
        climb,
        lengthKm: climb.lengthKm,
        gainM: climb.gainM,
        averageGradientPct: climb.averageGradientPct,
        summitElevationM: climb.summitElevationM,
        label: `Stage ${stage.stage} · ${catLabel} · ${climb.lengthKm.toFixed(1)} km @ ${climb.averageGradientPct.toFixed(1)}% (${Math.round(climb.gainM).toLocaleString('en-US')} m gain)`,
      });
    });
  }
  return entries.sort((a, b) => {
    const rankDiff = CLIMB_SORT_RANK[a.climb.category] - CLIMB_SORT_RANK[b.climb.category];
    if (rankDiff !== 0) return rankDiff;
    return b.gainM - a.gainM;
  });
}
