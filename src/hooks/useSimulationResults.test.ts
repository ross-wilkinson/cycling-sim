import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { defaultRiderConfig } from '../context/defaultRiderConfig';
import { simulateRoute, simulateStaticComparison } from '../physics/simulate';
import type { Route, RoutePoint } from '../parsers/types';
import { useRouteHeadToHead, useStaticComparison } from './useSimulationResults';

describe('useStaticComparison', () => {
  it('matches a direct simulateStaticComparison call', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const { result } = renderHook(() => useStaticComparison(rider1, rider2));

    expect(result.current).toEqual(simulateStaticComparison(rider1, rider2));
  });

  it('memoizes: unchanged rider config references return the same result object across re-renders', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const { result, rerender } = renderHook(() => useStaticComparison(rider1, rider2));

    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it('recomputes when a rider config reference changes', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const { result, rerender } = renderHook(({ r1 }: { r1: typeof rider1 }) => useStaticComparison(r1, rider2), {
      initialProps: { r1: rider1 },
    });

    const first = result.current;
    const changedRider1 = { ...rider1, distanceKm: 999 };
    rerender({ r1: changedRider1 });

    expect(result.current).not.toBe(first);
  });
});

describe('useRouteHeadToHead', () => {
  const points: RoutePoint[] = [
    { lat: null, lon: null, elevationM: 100, elevationSmoothedM: 100, distanceStepM: 0, cumulativeDistanceM: 0, gradientPct: 0 },
    { lat: null, lon: null, elevationM: 110, elevationSmoothedM: 110, distanceStepM: 500, cumulativeDistanceM: 500, gradientPct: 5 },
  ];
  const route: Route = { points, totalDistanceM: 500, sourceFormat: 'gpx', hasGps: false };

  it('returns null when there is no route yet', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const { result } = renderHook(() => useRouteHeadToHead(rider1, rider2, null));
    expect(result.current).toBeNull();
  });

  it('matches a direct simulateRoute call once a route is present', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const { result } = renderHook(() => useRouteHeadToHead(rider1, rider2, route));

    expect(result.current).toEqual(simulateRoute(rider1, rider2, route));
  });
});
