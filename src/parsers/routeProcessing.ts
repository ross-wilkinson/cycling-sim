import { haversineDistanceM } from './geo';
import type { RawTrackPoint, RoutePoint } from './types';

/**
 * Centered moving average, matching the source app's
 * `stats::filter(ele, rep(1/5,5), sides=2)`. Points too close to either edge
 * for the window to fully fit fall back to their raw (unsmoothed) value,
 * mirroring the source app's `df$ele[is.na(ele_smooth)]` fallback.
 */
export function smoothElevation(elevations: number[], windowSize = 5): number[] {
  const half = Math.floor(windowSize / 2);
  const n = elevations.length;
  const smoothed: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    if (i < half || i >= n - half) {
      smoothed[i] = elevations[i]!;
      continue;
    }
    let sum = 0;
    for (let j = i - half; j <= i + half; j++) {
      sum += elevations[j]!;
    }
    smoothed[i] = sum / windowSize;
  }

  return smoothed;
}

export interface ComputeDistanceAndGradientOptions {
  /** Gradient is clamped to [-gradientClampPct, gradientClampPct]; default 25, matching the source app. */
  gradientClampPct?: number;
  /** Elevation smoothing window; default 5, matching the source app. */
  smoothingWindow?: number;
}

/**
 * The one, format-agnostic place distance/smoothing/gradient math happens.
 * gpxParser/tcxParser/fitParser only need to produce RawTrackPoint[]; this
 * function turns that into the full RoutePoint[] shape simulate.ts consumes.
 */
export function computeDistanceAndGradient(
  raw: RawTrackPoint[],
  options: ComputeDistanceAndGradientOptions = {},
): RoutePoint[] {
  const gradientClampPct = options.gradientClampPct ?? 25;
  const smoothingWindow = options.smoothingWindow ?? 5;
  const n = raw.length;

  if (n === 0) return [];

  const distanceStepM: number[] = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const prev = raw[i - 1]!;
    const curr = raw[i]!;
    if (prev.lat !== null && prev.lon !== null && curr.lat !== null && curr.lon !== null) {
      distanceStepM[i] = haversineDistanceM(prev.lat, prev.lon, curr.lat, curr.lon);
    } else if (prev.nativeDistanceM !== undefined && curr.nativeDistanceM !== undefined) {
      // GPS-less point (e.g. indoor trainer) — fall back to the device's own cumulative distance field.
      distanceStepM[i] = Math.max(0, curr.nativeDistanceM - prev.nativeDistanceM);
    }
  }

  const cumulativeDistanceM: number[] = new Array(n);
  let cumulative = 0;
  for (let i = 0; i < n; i++) {
    cumulative += distanceStepM[i]!;
    cumulativeDistanceM[i] = cumulative;
  }

  // Carry the last known elevation forward across any null readings, rather
  // than defaulting to 0, to avoid fabricating artificial gradient spikes.
  let lastKnownElevation = 0;
  const elevationM = raw.map((point) => {
    if (point.elevationM !== null) {
      lastKnownElevation = point.elevationM;
    }
    return lastKnownElevation;
  });

  const elevationSmoothedM = smoothElevation(elevationM, smoothingWindow);

  const gradientPct: number[] = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const deltaEle = elevationSmoothedM[i]! - elevationSmoothedM[i - 1]!;
    const rawGradient = distanceStepM[i]! > 0 ? (deltaEle / distanceStepM[i]!) * 100 : 0;
    gradientPct[i] = Math.max(-gradientClampPct, Math.min(gradientClampPct, rawGradient));
  }

  return raw.map((point, i) => ({
    lat: point.lat,
    lon: point.lon,
    elevationM: elevationM[i]!,
    elevationSmoothedM: elevationSmoothedM[i]!,
    distanceStepM: distanceStepM[i]!,
    cumulativeDistanceM: cumulativeDistanceM[i]!,
    gradientPct: gradientPct[i]!,
    timestamp: point.timestamp,
  }));
}
