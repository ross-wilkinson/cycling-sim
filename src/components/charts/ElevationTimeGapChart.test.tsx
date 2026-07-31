import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ElevationTimeGapChart } from './ElevationTimeGapChart';
import type { RoutePointResult } from '../../physics/simulate';

function makePoint(cumulativeDistanceM: number, elevationSmoothedM: number, timeGapS: number): RoutePointResult {
  const rider = {
    velocityMs: 6,
    capped: false,
    powerComponents: {
      aeroW: 80,
      rollingResistanceW: 12,
      wheelBearingW: 3,
      potentialEnergyW: 20,
      netMechanicalW: 115,
      totalW: 118,
      drivetrainLossW: 3,
    },
    timeStepS: 10,
    cumulativeTimeS: 10,
  };
  return { distanceStepM: 100, cumulativeDistanceM, elevationSmoothedM, gradientPct: 2, rider1: rider, rider2: rider, timeGapS };
}

describe('ElevationTimeGapChart', () => {
  it('renders the dual-axis chart without error for a route with a growing time gap', () => {
    const points = [makePoint(0, 100, 0), makePoint(500, 110, 3), makePoint(1000, 125, 8)];
    const { container } = render(<ElevationTimeGapChart points={points} />);

    expect(container.querySelector('svg')).toBeInTheDocument();
    const paths = Array.from(container.querySelectorAll('.recharts-area-curve, .recharts-line-curve'));
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      expect(path.getAttribute('d') ?? '').not.toMatch(/NaN/);
    }
  });
});
