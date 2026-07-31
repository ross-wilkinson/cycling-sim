/**
 * Format-agnostic route representation. GPX/TCX/FIT parsers (Milestone 4)
 * all normalize into this same shape, defined here first because
 * physics/simulate.ts (Milestone 3) needs it before the parsers exist.
 */
export interface RoutePoint {
  lat: number | null;
  lon: number | null;
  elevationM: number;
  elevationSmoothedM: number;
  distanceStepM: number;
  cumulativeDistanceM: number;
  /** Clamped to [-25, 25], matching the source app's clamp on GPX-derived gradients. */
  gradientPct: number;
  /** Reserved for future per-segment wind modeling; not consumed by simulate.ts yet. */
  bearingDeg?: number;
  timestamp?: Date;
}

export interface Route {
  points: RoutePoint[];
  totalDistanceM: number;
  sourceFormat: 'gpx' | 'tcx' | 'fit';
  /** False when no point in the file carries a lat/lon (e.g. an indoor-trainer FIT/TCX export). */
  hasGps: boolean;
}
