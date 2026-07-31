import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PowerBreakdownChart } from './PowerBreakdownChart';
import type { RoutePointResult } from '../../physics/simulate';

function makePoint(cumulativeDistanceM: number, potentialEnergyW: number): RoutePointResult {
  const rider = {
    velocityMs: 6,
    capped: false,
    powerComponents: {
      aeroW: 80,
      rollingResistanceW: 12,
      wheelBearingW: 3,
      potentialEnergyW,
      netMechanicalW: 95 + potentialEnergyW,
      totalW: (95 + potentialEnergyW) / 0.976,
      drivetrainLossW: 2,
    },
    timeStepS: 10,
    cumulativeTimeS: 10,
  };
  return {
    distanceStepM: 100,
    cumulativeDistanceM,
    elevationSmoothedM: 100,
    gradientPct: potentialEnergyW >= 0 ? 5 : -5,
    rider1: rider,
    rider2: rider,
    timeGapS: 0,
  };
}

describe('PowerBreakdownChart', () => {
  it('renders a stacked area chart with sign-crossing potential energy data without producing NaN geometry', () => {
    // A climb (positive PE) followed by a descent (negative PE) — exactly
    // the mixed-sign case stackOffset="sign" exists to handle.
    const points = [makePoint(0, 150), makePoint(100, 150), makePoint(200, -150), makePoint(300, -150)];

    const { container } = render(<PowerBreakdownChart points={points} rider="rider1" color="#58a6ff" />);

    const paths = Array.from(container.querySelectorAll('.recharts-area-area, .recharts-area-curve'));
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      const d = path.getAttribute('d') ?? '';
      expect(d).not.toMatch(/NaN/);
      expect(d.length).toBeGreaterThan(0);
    }
  });

  it('renders for an all-positive (pure climb) route without error', () => {
    const points = [makePoint(0, 50), makePoint(100, 60), makePoint(200, 70)];
    const { container } = render(<PowerBreakdownChart points={points} rider="rider2" color="#3fb950" />);
    expect(container.querySelector('svg')).toBeInTheDocument();
  });
});
