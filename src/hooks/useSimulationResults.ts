import { useMemo } from 'react';
import { simulateRoute, simulateStaticComparison } from '../physics/simulate';
import type { RiderConfig } from '../physics/types';
import type { Route } from '../parsers/types';

/**
 * The static (no-route) two-rider comparison. Memoized so re-rendering a
 * component that doesn't itself change rider1/rider2 doesn't re-run the
 * solver — recomputes only when a rider config actually changes.
 */
export function useStaticComparison(rider1: RiderConfig, rider2: RiderConfig) {
  return useMemo(() => simulateStaticComparison(rider1, rider2), [rider1, rider2]);
}

/**
 * The route head-to-head simulation. Returns null until a route is loaded —
 * callers (the Route Simulation tab) branch on that rather than this hook
 * silently simulating an empty route.
 */
export function useRouteHeadToHead(rider1: RiderConfig, rider2: RiderConfig, route: Route | null) {
  return useMemo(() => (route ? simulateRoute(rider1, rider2, route) : null), [rider1, rider2, route]);
}
