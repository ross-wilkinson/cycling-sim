import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VelocityPowerChart } from './VelocityPowerChart';
import type { EnvironmentParams, RiderPhysicalParams } from '../../physics/types';

const env: EnvironmentParams = {
  slopePct: 8.1,
  windVelocityMs: 0,
  windDirectionDeg: 0,
  rideDirectionDeg: 0,
  airDensityKgM3: 1.06,
  gravityMs2: 9.81,
};
const rider: RiderPhysicalParams = {
  riderMassKg: 57,
  bikeMassKg: 7,
  cda: 0.2565,
  crr: 0.0032,
  spokeDragFactor: 0.0044,
  drivetrainEfficiencyPct: 97.6,
};

describe('VelocityPowerChart', () => {
  it('renders both riders and their operating-point markers without error', () => {
    const { container } = render(
      <VelocityPowerChart
        rider1={{ label: 'Rider 1', color: '#58a6ff', env, rider, operatingVelocityMs: 6.12, operatingPowerW: 363.7 }}
        rider2={{ label: 'Rider 2', color: '#3fb950', env, rider, operatingVelocityMs: 6.12, operatingPowerW: 363.7 }}
      />,
    );

    expect(screen.getByText('Rider 1')).toBeInTheDocument();
    expect(screen.getByText('Rider 2')).toBeInTheDocument();
    expect(container.querySelectorAll('.recharts-reference-dot')).toHaveLength(2);
    const lines = Array.from(container.querySelectorAll('.recharts-line-curve'));
    expect(lines.length).toBe(2);
    for (const line of lines) {
      expect(line.getAttribute('d') ?? '').not.toMatch(/NaN/);
    }
  });
});
