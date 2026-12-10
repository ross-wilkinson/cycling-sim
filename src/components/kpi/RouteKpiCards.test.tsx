import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatDuration, RouteKpiCards } from './RouteKpiCards';
import type { RouteSimulationResult } from '../../physics/simulate';

const baseVo2 = { relativeVO2MlKgMin: 75, vo2maxRelativeMlKgMin: 83.3, vo2maxAbsoluteLMin: 4.75 };

function makeResult(overrides: Partial<RouteSimulationResult> = {}): RouteSimulationResult {
  return {
    points: [],
    totalDistanceM: 13800,
    rider1: { crankPowerW: 372.6, mechanicalPowerOutputW: 363.7, finishTimeS: 2870, avgVelocityMs: 4.81, vo2: baseVo2 },
    rider2: {
      crankPowerW: 372.6,
      mechanicalPowerOutputW: 363.7,
      finishTimeS: 2737,
      avgVelocityMs: 5.04,
      vo2: { ...baseVo2, vo2maxRelativeMlKgMin: 78.1, vo2maxAbsoluteLMin: 5.42 },
    },
    winner: 'rider2',
    marginS: 133,
    gains: { grossEfficiencyPct: 0, mechanicalPowerOutputPct: 0, velocityPct: 0, timeSavingS: 133 },
    ...overrides,
  };
}

describe('RouteKpiCards', () => {
  it('renders finish times, avg speed, winner margin, and both relative + absolute VO2max', () => {
    render(<RouteKpiCards result={makeResult()} />);

    // Card labels are visually uppercased via a Tailwind CSS class
    // (text-transform), which doesn't change the underlying DOM text.
    expect(screen.getByText('Rider 1 Finish')).toBeInTheDocument();
    expect(screen.getByText('00:47:50')).toBeInTheDocument();
    expect(screen.getByText('00:45:37')).toBeInTheDocument();
    expect(screen.getByText('Rider 2 Wins By')).toBeInTheDocument();
    expect(screen.getByText('00:02:13')).toBeInTheDocument();

    expect(screen.getByText('Rider 1 VO2max')).toBeInTheDocument();
    expect(screen.getByText('83.3 mL/kg/min')).toBeInTheDocument();
    expect(screen.getByText('4.75 L/min absolute')).toBeInTheDocument();
    expect(screen.getByText('78.1 mL/kg/min')).toBeInTheDocument();
    expect(screen.getByText('5.42 L/min absolute')).toBeInTheDocument();
  });

  it('labels the result a tie when finish times are equal', () => {
    render(<RouteKpiCards result={makeResult({ winner: 'tie', marginS: 0 })} />);
    expect(screen.getByText('Tie Wins By')).toBeInTheDocument();
  });

  it('rounds durations before decomposing minutes/hours so seconds never hit 60', () => {
    expect(formatDuration(59.6)).toBe('00:01:00');
    expect(formatDuration(3599.6)).toBe('01:00:00');
  });
});
