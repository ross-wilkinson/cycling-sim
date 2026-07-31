import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StaticBreakdownChart } from './StaticBreakdownChart';
import type { PowerComponents } from '../../physics/types';

const components: PowerComponents = {
  aeroW: 80,
  rollingResistanceW: 12,
  wheelBearingW: 3,
  potentialEnergyW: 260,
  netMechanicalW: 355,
  totalW: 363.7,
  drivetrainLossW: 8.7,
};

describe('StaticBreakdownChart', () => {
  it('renders a grouped bar per resistance category for both riders', () => {
    render(
      <StaticBreakdownChart
        rider1={{ label: 'Rider 1', color: '#58a6ff', components }}
        rider2={{ label: 'Rider 2', color: '#3fb950', components: { ...components, aeroW: 90 } }}
      />,
    );

    expect(screen.getByText('Aerodynamic')).toBeInTheDocument();
    expect(screen.getByText('Potential Energy')).toBeInTheDocument();
    expect(screen.getAllByText('Rider 1').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Rider 2').length).toBeGreaterThan(0);
  });
});
