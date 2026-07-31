import { describe, expect, it } from 'vitest';
import { computeDistanceAndGradient, smoothElevation } from './routeProcessing';
import type { RawTrackPoint } from './types';

describe('smoothElevation', () => {
  it('matches a hand-computed 5-point centered moving average in the interior', () => {
    const elevations = [100, 102, 104, 108, 106, 105, 103, 101, 100, 99];
    const smoothed = smoothElevation(elevations, 5);

    // index 4 (0-based): mean of indices 2..6 = (104+108+106+105+103)/5
    expect(smoothed[4]).toBeCloseTo((104 + 108 + 106 + 105 + 103) / 5, 9);
    // index 5: mean of indices 3..7 = (108+106+105+103+101)/5
    expect(smoothed[5]).toBeCloseTo((108 + 106 + 105 + 103 + 101) / 5, 9);
  });

  it('falls back to the raw value at edge points where the window does not fully fit', () => {
    const elevations = [100, 102, 104, 108, 106, 105, 103, 101, 100, 99];
    const smoothed = smoothElevation(elevations, 5);

    // half-window = 2, so indices 0,1 and 8,9 fall back to raw.
    expect(smoothed[0]).toBe(100);
    expect(smoothed[1]).toBe(102);
    expect(smoothed[8]).toBe(100);
    expect(smoothed[9]).toBe(99);
  });

  it('passes every point through unsmoothed when shorter than the window', () => {
    const elevations = [100, 105];
    expect(smoothElevation(elevations, 5)).toEqual([100, 105]);
  });
});

describe('computeDistanceAndGradient', () => {
  it('always sets gradientPct to 0 for the first point', () => {
    const raw: RawTrackPoint[] = [
      { lat: 45, lon: 10, elevationM: 1000 },
      { lat: 45.01, lon: 10, elevationM: 1100 },
    ];
    const points = computeDistanceAndGradient(raw);
    expect(points[0]!.gradientPct).toBe(0);
  });

  it('clamps gradient to +/-25% on an extreme synthetic climb', () => {
    // Two points ~1m apart horizontally but 500m higher — a wildly unrealistic gradient.
    const raw: RawTrackPoint[] = [
      { lat: 45, lon: 10, elevationM: 0 },
      { lat: 45.00001, lon: 10, elevationM: 500 },
    ];
    const points = computeDistanceAndGradient(raw, { smoothingWindow: 1 });
    expect(points[1]!.gradientPct).toBe(25);
  });

  it('clamps gradient to -25% on an extreme synthetic descent', () => {
    const raw: RawTrackPoint[] = [
      { lat: 45, lon: 10, elevationM: 500 },
      { lat: 45.00001, lon: 10, elevationM: 0 },
    ];
    const points = computeDistanceAndGradient(raw, { smoothingWindow: 1 });
    expect(points[1]!.gradientPct).toBe(-25);
  });

  it('computes distance via haversine when lat/lon are present', () => {
    const raw: RawTrackPoint[] = [
      { lat: 0, lon: 0, elevationM: 0 },
      { lat: 1, lon: 0, elevationM: 0 },
    ];
    const points = computeDistanceAndGradient(raw);
    expect(points[1]!.distanceStepM).toBeGreaterThan(111000);
    expect(points[1]!.distanceStepM).toBeLessThan(112000);
  });

  it('falls back to nativeDistanceM when lat/lon are absent (e.g. an indoor trainer file)', () => {
    const raw: RawTrackPoint[] = [
      { lat: null, lon: null, elevationM: 100, nativeDistanceM: 0 },
      { lat: null, lon: null, elevationM: 105, nativeDistanceM: 250 },
      { lat: null, lon: null, elevationM: 110, nativeDistanceM: 600 },
    ];
    const points = computeDistanceAndGradient(raw);
    expect(points[1]!.distanceStepM).toBe(250);
    expect(points[2]!.distanceStepM).toBe(350);
    expect(points[2]!.cumulativeDistanceM).toBe(600);
  });

  it('carries the last known elevation forward across a null reading instead of defaulting to 0', () => {
    const raw: RawTrackPoint[] = [
      { lat: null, lon: null, elevationM: 200, nativeDistanceM: 0 },
      { lat: null, lon: null, elevationM: null, nativeDistanceM: 100 },
      { lat: null, lon: null, elevationM: 210, nativeDistanceM: 200 },
    ];
    const points = computeDistanceAndGradient(raw, { smoothingWindow: 1 });
    expect(points[1]!.elevationM).toBe(200);
  });

  it('returns an empty array for an empty input without throwing', () => {
    expect(computeDistanceAndGradient([])).toEqual([]);
  });
});
