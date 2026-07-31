import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PowerComponents } from '../../physics/types';

interface RiderBreakdownInput {
  label: string;
  color: string;
  components: PowerComponents;
}

interface StaticBreakdownChartProps {
  rider1: RiderBreakdownInput;
  rider2: RiderBreakdownInput;
}

/** Grouped bar chart of each resistance component at each rider's solved operating point. */
export function StaticBreakdownChart({ rider1, rider2 }: StaticBreakdownChartProps) {
  const data = useMemo(
    () => [
      { name: 'Aerodynamic', [rider1.label]: rider1.components.aeroW, [rider2.label]: rider2.components.aeroW },
      {
        name: 'Rolling Resistance',
        [rider1.label]: rider1.components.rollingResistanceW,
        [rider2.label]: rider2.components.rollingResistanceW,
      },
      {
        name: 'Wheel-Bearings',
        [rider1.label]: rider1.components.wheelBearingW,
        [rider2.label]: rider2.components.wheelBearingW,
      },
      {
        name: 'Potential Energy',
        [rider1.label]: rider1.components.potentialEnergyW,
        [rider2.label]: rider2.components.potentialEnergyW,
      },
      {
        name: 'Drivetrain Loss',
        [rider1.label]: rider1.components.drivetrainLossW,
        [rider2.label]: rider2.components.drivetrainLossW,
      },
    ],
    [rider1, rider2],
  );

  return (
    <ResponsiveContainer width="100%" height={350}>
      <BarChart data={data} margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
        <CartesianGrid stroke="#30363d" />
        <XAxis dataKey="name" tick={{ fill: '#8b949e', fontSize: 12 }} />
        <YAxis tick={{ fill: '#8b949e' }} label={{ value: 'Power (W)', angle: -90, position: 'insideLeft', fill: '#8b949e' }} />
        <Tooltip contentStyle={{ background: '#161b22', border: '1px solid #30363d' }} />
        <Legend />
        <Bar dataKey={rider1.label} fill={rider1.color} />
        <Bar dataKey={rider2.label} fill={rider2.color} />
      </BarChart>
    </ResponsiveContainer>
  );
}
