import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ComparisonTable } from './ComparisonTable';
import type { RouteSimulationResult } from '../../physics/simulate';

const baseVo2 = { relativeVO2MlKgMin: 75, vo2maxRelativeMlKgMin: 83.3, vo2maxAbsoluteLMin: 4.75 };

function makeResult(): RouteSimulationResult {
  return {
    points: [],
    totalDistanceM: 13800,
    rider1: { crankPowerW: 372.6, mechanicalPowerOutputW: 363.7, finishTimeS: 2870, avgVelocityMs: 4.81, vo2: baseVo2 },
    rider2: {
      crankPowerW: 380.0,
      mechanicalPowerOutputW: 371.0,
      finishTimeS: 2737,
      avgVelocityMs: 5.04,
      vo2: { ...baseVo2, vo2maxRelativeMlKgMin: 78.1, vo2maxAbsoluteLMin: 5.42 },
    },
    winner: 'rider2',
    marginS: 133,
    gains: { grossEfficiencyPct: 0, mechanicalPowerOutputPct: 2, velocityPct: 4.78, timeSavingS: 133 },
  };
}

describe('ComparisonTable', () => {
  it('renders crank/mechanical power, VO2/VO2max, and finishing times for both riders', () => {
    render(<ComparisonTable result={makeResult()} rider1Label="Rider 1" rider2Label="Rider 2" />);

    expect(screen.getByText('372.6')).toBeInTheDocument();
    expect(screen.getByText('83.3')).toBeInTheDocument();
    expect(screen.getByText('78.1')).toBeInTheDocument();
    expect(screen.getByText('00:47:50')).toBeInTheDocument();
    expect(screen.getByText('00:45:37')).toBeInTheDocument();
    expect(screen.getByText('00:02:13')).toBeInTheDocument();
  });
});
