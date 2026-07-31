import { useMemo } from 'react';
import { simulateRoute } from '../physics/simulate';
import type { RiderConfig } from '../physics/types';
import type { Route } from '../parsers/types';

/**
 * The one simulation entry point — always returns a full result, since
 * `route` is always at least the synthesized single-segment manual course
 * (see context/courseContext.tsx), never null. Memoized so re-rendering a
 * component that doesn't itself change rider1/rider2/route doesn't re-run
 * the solver.
 */
export function useSimulationResult(rider1: RiderConfig, rider2: RiderConfig, route: Route) {
  return useMemo(() => simulateRoute(rider1, rider2, route), [rider1, rider2, route]);
}
