import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { defaultRiderConfig } from '../context/defaultRiderConfig';
import { simulateRoute } from '../physics/simulate';
import { buildManualRoute } from '../parsers/manualRoute';
import type { Route, RoutePoint } from '../parsers/types';
import { useSimulationResult } from './useSimulationResults';

describe('useSimulationResult', () => {
  it('matches a direct simulateRoute call for the manual (single-segment) course', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const route = buildManualRoute(8.1, 13.8);
    const { result } = renderHook(() => useSimulationResult(rider1, rider2, route));

    expect(result.current).toEqual(simulateRoute(rider1, rider2, route));
  });

  it('memoizes: unchanged references return the same result object across re-renders', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const route = buildManualRoute(8.1, 13.8);
    const { result, rerender } = renderHook(() => useSimulationResult(rider1, rider2, route));

    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it('recomputes when a rider config reference changes', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const route = buildManualRoute(8.1, 13.8);
    const { result, rerender } = renderHook(
      ({ r1 }: { r1: typeof rider1 }) => useSimulationResult(r1, rider2, route),
      { initialProps: { r1: rider1 } },
    );

    const first = result.current;
    const changedRider1 = { ...rider1, physiology: { ...rider1.physiology, riderMassKg: 999 } };
    rerender({ r1: changedRider1 });

    expect(result.current).not.toBe(first);
  });

  it('matches a direct simulateRoute call for a multi-point uploaded route', () => {
    const points: RoutePoint[] = [
      { lat: null, lon: null, elevationM: 100, elevationSmoothedM: 100, distanceStepM: 0, cumulativeDistanceM: 0, gradientPct: 0 },
      { lat: null, lon: null, elevationM: 110, elevationSmoothedM: 110, distanceStepM: 500, cumulativeDistanceM: 500, gradientPct: 5 },
    ];
    const route: Route = { points, totalDistanceM: 500, sourceFormat: 'gpx', hasGps: false };
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const { result } = renderHook(() => useSimulationResult(rider1, rider2, route));

    expect(result.current).toEqual(simulateRoute(rider1, rider2, route));
  });
});
