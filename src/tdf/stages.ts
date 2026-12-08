import type { Route, RoutePoint } from '../parsers/types';

export interface StageSegment {
  distanceKm: number;
  slopePct: number;
}

export interface StageProfile {
  id: 'flat' | 'rolling' | 'summit' | 'uploaded';
  name: string;
  /** Plain description shown under the stage name. */
  summary: string;
  /** Air density used for this stage (kg/m^3); lower on high climbs. */
  airDensityKgM3: number;
  route: Route;
}

/** Builds a piecewise-constant-gradient route from segments, split into ~250 m steps so charts look smooth. */
export function buildSegmentRoute(segments: StageSegment[], stepM = 250): Route {
  const points: RoutePoint[] = [
    { lat: null, lon: null, elevationM: 0, elevationSmoothedM: 0, distanceStepM: 0, cumulativeDistanceM: 0, gradientPct: 0 },
  ];
  let distanceM = 0;
  let elevationM = 0;
  for (const segment of segments) {
    const segmentM = segment.distanceKm * 1000;
    const steps = Math.max(1, Math.round(segmentM / stepM));
    const step = segmentM / steps;
    for (let i = 0; i < steps; i++) {
      distanceM += step;
      elevationM += (step * segment.slopePct) / 100;
      points.push({
        lat: null,
        lon: null,
        elevationM,
        elevationSmoothedM: elevationM,
        distanceStepM: step,
        cumulativeDistanceM: distanceM,
        gradientPct: segment.slopePct,
      });
    }
  }
  return { points, totalDistanceM: distanceM, sourceFormat: 'manual', hasGps: false };
}

function repeat(segments: StageSegment[], times: number): StageSegment[] {
  return Array.from({ length: times }, () => segments).flat();
}

/**
 * Stylized stage profiles. These are NOT GPX files of real Tour stages: they
 * are simple shapes that isolate one kind of terrain each. Load a real stage
 * GPX/TCX/FIT on the Simulator page to add it as a fourth column here.
 */
export const STYLIZED_STAGES: StageProfile[] = [
  {
    id: 'flat',
    name: 'Flat, 40 km solo',
    summary: 'Forty flat kilometers ridden alone at steady power, like a time trial.',
    airDensityKgM3: 1.2,
    route: buildSegmentRoute([{ distanceKm: 40, slopePct: 0 }]),
  },
  {
    id: 'rolling',
    name: 'Rolling, 40 km',
    summary: 'Five 2 km climbs at 5%, each followed by a 2 km descent and 4 km of flat.',
    airDensityKgM3: 1.15,
    route: buildSegmentRoute(
      repeat(
        [
          { distanceKm: 2, slopePct: 5 },
          { distanceKm: 2, slopePct: -5 },
          { distanceKm: 4, slopePct: 0 },
        ],
        5,
      ),
    ),
  },
  {
    id: 'summit',
    name: 'Summit finish, 13.8 km at 8.1%',
    summary: 'A single long climb with the same length and average grade as Alpe d’Huez.',
    airDensityKgM3: 1.06,
    route: buildSegmentRoute([{ distanceKm: 13.8, slopePct: 8.1 }]),
  },
];
