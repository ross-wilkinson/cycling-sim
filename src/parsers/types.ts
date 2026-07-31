/**
 * What each format-specific parser (gpxParser/tcxParser/fitParser) is
 * responsible for producing — nothing more. All distance/smoothing/gradient
 * math lives once in routeProcessing.ts, which turns RawTrackPoint[] into
 * RoutePoint[], so it isn't re-derived per format.
 */
export interface RawTrackPoint {
  lat: number | null;
  lon: number | null;
  elevationM: number | null;
  timestamp?: Date;
  /** Device-reported cumulative distance (meters) — fallback for distance-step calculation when lat/lon is missing (e.g. indoor trainer FIT files). */
  nativeDistanceM?: number;
}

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
  sourceFormat: 'gpx' | 'tcx' | 'fit' | 'manual';
  /** False when no point in the file carries a lat/lon (e.g. an indoor-trainer FIT/TCX export). */
  hasGps: boolean;
}
