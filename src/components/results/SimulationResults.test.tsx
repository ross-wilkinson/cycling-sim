import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SimulationResults } from './SimulationResults';
import { elevationAxisBounds } from '../charts/ElevationTimeGapChart';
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

  it('always renders the KPI cards, W/kg comparison, and comparison table regardless of route shape', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = defaultRiderConfig();
    const route = buildManualRoute(8.1, 13.8);
    const result = simulateRoute(rider1, rider2, route);

    render(<SimulationResults rider1={rider1} rider2={rider2} route={route} result={result} />);

    expect(screen.getByText('Rider 1 Finish')).toBeInTheDocument();
    expect(screen.getByText('Mechanical Crank Power (W)')).toBeInTheDocument();
    expect(screen.getByText('Mechanical Power-to-Weight (W/kg)')).toBeInTheDocument();
    expect(screen.getByText(/dead heat/i)).toBeInTheDocument();
  });

  it('renders What It Takes to Tie deltas and interactive Fick Cardiovascular table', () => {
    const rider1 = defaultRiderConfig();
    const rider2 = {
      ...defaultRiderConfig(),
      physiology: { ...defaultRiderConfig().physiology, metabolicPowerW: 1450 },
    };
    const route = buildManualRoute(8.1, 13.8);
    const result = simulateRoute(rider1, rider2, route);

    render(<SimulationResults rider1={rider1} rider2={rider2} route={route} result={result} />);

    const tieSection = screen.getByLabelText(/what it takes to tie/i);
    expect(within(tieSection).getByText(/^\+\d+\.\d+ W$/)).toBeInTheDocument();
    expect(within(tieSection).getByText(/^−\d+\.\d+ kg$/)).toBeInTheDocument();

    const fickHeading = screen.getByRole('heading', { name: /implied vo2max & peak cardiac output/i });
    const fickSection = fickHeading.closest('section')!;
    expect(within(fickSection).getAllByText(/W\/kg/i)).toHaveLength(2);
    expect(within(fickSection).getAllByText(/mL\/beat/i)).toHaveLength(2);

    const slider = within(fickSection).getByLabelText(/sustained fvo2max/i);
    const before = fickSection.textContent;
    fireEvent.change(slider, { target: { value: '90' } });
    expect(fickSection.textContent).not.toBe(before);
  });

  it('clamps near-sea-level coastal elevation bounds to 0 m', () => {
    expect(elevationAxisBounds([-2, 0, 120])).toEqual({
      clampBelowZero: true,
      domain: [0, 150],
      ticks: [0, 50, 100, 150],
    });
  });

  it('keeps Rider 1 and Rider 2 VO2max identical across KPI cards, ComparisonTable, and Fick card initially and on fVO2max change', () => {
    const rider1 = defaultRiderConfig(); // 1620 W metabolic, 57 kg -> 95.9 mL/kg/min, 5.47 L/min at 85%
    const rider2 = {
      ...defaultRiderConfig(),
      physiology: { ...defaultRiderConfig().physiology, metabolicPowerW: 1450, riderMassKg: 65 },
    };
    const route = buildManualRoute(8.1, 13.8);
    const result = simulateRoute(rider1, rider2, route);

    render(<SimulationResults rider1={rider1} rider2={rider2} route={route} result={result} />);

    const assertVo2Synced = (
      r1Rel: string,
      r1Abs: string,
      r2Rel: string,
      r2Abs: string,
    ) => {
      // 1. KPI Cards
      const r1KpiCard = screen.getByText('Rider 1 VO2max').closest('div')!.parentElement!;
      const r2KpiCard = screen.getByText('Rider 2 VO2max').closest('div')!.parentElement!;
      expect(within(r1KpiCard).getByText(`${r1Rel} mL/kg/min`)).toBeInTheDocument();
      expect(within(r1KpiCard).getByText(new RegExp(`^${r1Abs} L/min absolute`))).toBeInTheDocument();
      expect(within(r2KpiCard).getByText(`${r2Rel} mL/kg/min`)).toBeInTheDocument();
      expect(within(r2KpiCard).getByText(new RegExp(`^${r2Abs} L/min absolute`))).toBeInTheDocument();

      // 2. Fick Card
      const fickSection = screen
        .getByRole('heading', { name: /implied vo2max & peak cardiac output/i })
        .closest('section')!;
      const fickRows = within(fickSection).getAllByRole('row').slice(1);
      expect(within(fickRows[0]!).getByText(`${r1Rel} mL/kg/min`)).toBeInTheDocument();
      expect(within(fickRows[0]!).getByText(`${r1Abs} L/min`)).toBeInTheDocument();
      expect(within(fickRows[1]!).getByText(`${r2Rel} mL/kg/min`)).toBeInTheDocument();
      expect(within(fickRows[1]!).getByText(`${r2Abs} L/min`)).toBeInTheDocument();

      // 3. Comparison Table
      const relRow = screen.getByText('Estimated VO2max, relative (mL/kg/min)').closest('tr')!;
      const absRow = screen.getByText('Estimated VO2max, absolute (L/min)').closest('tr')!;
      const relCells = within(relRow).getAllByRole('cell');
      const absCells = within(absRow).getAllByRole('cell');
      expect(relCells[1]).toHaveTextContent(r1Rel);
      expect(relCells[2]).toHaveTextContent(r2Rel);
      expect(absCells[1]).toHaveTextContent(r1Abs);
      expect(absCells[2]).toHaveTextContent(r2Abs);
    };

    // Initial render at 85% fVO2max + duration reference cue:
    expect(screen.getByText(/~60–70% full 4–5 h stage/i)).toBeInTheDocument();
    assertVo2Synced('95.9', '5.47', '75.3', '4.89');

    // Change fVO2max slider across the widened 60–95% range:
    const slider = screen.getByLabelText(/sustained fvo2max/i);
    expect(slider).toHaveAttribute('min', '60');
    expect(slider).toHaveAttribute('max', '95');

    fireEvent.change(slider, { target: { value: '65' } });
    assertVo2Synced('125.4', '7.15', '98.4', '6.40');

    fireEvent.change(slider, { target: { value: '95' } });
    assertVo2Synced('85.8', '4.89', '67.3', '4.38');
  });
});
