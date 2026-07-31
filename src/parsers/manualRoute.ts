import type { Route } from './types';

/**
 * A manually-entered slope% + distance is exactly a one-segment route — same
 * shape simulateRoute already consumes for an uploaded GPX/TCX/FIT file, so
 * there's no separate "static" simulation path. Point 0 carries zero
 * distance/gradient, matching computeDistanceAndGradient's convention for a
 * route's first point (nothing to diff against yet); point 1 is the whole
 * climb at the given constant gradient.
 */
export function buildManualRoute(slopePct: number, distanceKm: number): Route {
  const distanceM = distanceKm * 1000;
  const elevationGainM = (distanceM * slopePct) / 100;

  return {
    points: [
      { lat: null, lon: null, elevationM: 0, elevationSmoothedM: 0, distanceStepM: 0, cumulativeDistanceM: 0, gradientPct: 0 },
      {
        lat: null,
        lon: null,
        elevationM: elevationGainM,
        elevationSmoothedM: elevationGainM,
        distanceStepM: distanceM,
        cumulativeDistanceM: distanceM,
        gradientPct: slopePct,
      },
    ],
    totalDistanceM: distanceM,
    sourceFormat: 'manual',
    hasGps: false,
  };
}
