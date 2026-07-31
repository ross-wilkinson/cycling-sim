import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SimulationResults } from './SimulationResults';
import { defaultRiderConfig } from '../../context/defaultRiderConfig';
import { buildManualRoute } from '../../parsers/manualRoute';
import { simulateRoute } from '../../physics/simulate';
import type { Route, RoutePoint } from '../../parsers/types';

function makeMultiPointRoute(): Route {
  const points: RoutePoint[] = [
    { lat: null, lon: null, elevationM: 0, elevationSmoothedM: 0, distanceStepM: 0, cumulativeDistanceM: 0, gradientPct: 0 },
    { lat: null, lon: null, elevationM: 20, elevationSmoothedM: 20, distanceStepM: 500, cumulativeDistanceM: 500, gradientPct: 4 },
    { lat: null, lon: null, elevationM: 40, elevationSmoothedM: 40, distanceStepM: 500, cumulativeDistanceM: 1000, gradientPct: 4 },
  ];
  return { points, totalDistanceM: 1000, sourceFormat: 'gpx', hasGps: true };
}

describe('SimulationResults', () => {
  it('shows the power-curve/bar-breakdown pair for a manual single-segment course', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const route = buildManualRoute(8.1, 13.8);
    const result = simulateRoute(rider1, rider2, route);

    render(<SimulationResults rider1={rider1} rider2={rider2} route={route} result={result} />);

    expect(screen.getByText(/velocity vs\. mechanical power output/i)).toBeInTheDocument();
    expect(screen.getByText(/^power breakdown$/i)).toBeInTheDocument();
    expect(screen.queryByText(/elevation & time gap/i)).not.toBeInTheDocument();
  });

  it('shows the elevation/localized-power-demand pair with a rider toggle for a real multi-point route', async () => {
    const user = userEvent.setup();
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const route = makeMultiPointRoute();
    const result = simulateRoute(rider1, rider2, route);

    render(<SimulationResults rider1={rider1} rider2={rider2} route={route} result={result} />);

    expect(screen.getByText(/elevation & time gap/i)).toBeInTheDocument();
    expect(screen.getByText(/localized power demands/i)).toBeInTheDocument();
    expect(screen.queryByText(/velocity vs\. mechanical power output/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Rider 2' }));
    expect(screen.getByRole('tab', { name: 'Rider 2' })).toHaveAttribute('aria-selected', 'true');
  });

  it('always renders the KPI cards and comparison table regardless of route shape', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const route = buildManualRoute(8.1, 13.8);
    const result = simulateRoute(rider1, rider2, route);

    render(<SimulationResults rider1={rider1} rider2={rider2} route={route} result={result} />);

    expect(screen.getByText('Rider 1 Finish')).toBeInTheDocument();
    expect(screen.getByText('Mechanical Crank Power (W)')).toBeInTheDocument();
  });
});
