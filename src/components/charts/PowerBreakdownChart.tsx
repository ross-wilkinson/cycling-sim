import { useMemo } from 'react';
import { Area, AreaChart, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { RoutePointResult } from '../../physics/simulate';

interface PowerBreakdownChartProps {
  points: RoutePointResult[];
  rider: 'rider1' | 'rider2';
  color: string;
}

/**
 * Stacked power breakdown with a sign-crossing series (potentialEnergyW is
 * positive while climbing, negative while descending, alongside three
 * always-positive components). Recharts' `stackOffset="sign"` accumulates
 * each stack's positive values upward from zero and negative values
 * downward from zero — the documented first-class solution for mixed-sign
 * stacks, simpler than the source app's Plotly workaround of splitting
 * potential energy into two separate traces. Verified both by an automated
 * render test (PowerBreakdownChart.test.tsx, checking for NaN in the
 * rendered path geometry on mixed-sign data) and visually once real route
 * data exists to feed it (see HOWTO.md Milestones 7-8) — not assumed from
 * documentation alone.
 */
export function PowerBreakdownChart({ points, rider, color }: PowerBreakdownChartProps) {
  const data = useMemo(
    () =>
      points.map((point) => {
        const p = point[rider].powerComponents;
        return {
          distanceKm: point.cumulativeDistanceM / 1000,
          wheelBearingW: p.wheelBearingW,
          rollingResistanceW: p.rollingResistanceW,
          potentialEnergyW: p.potentialEnergyW,
          aeroW: p.aeroW,
        };
      }),
    [points, rider],
  );

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data} stackOffset="sign" syncId="route" margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
        <XAxis
          dataKey="distanceKm"
          type="number"
          tick={{ fill: '#8b949e' }}
          label={{ value: 'Distance (km)', position: 'insideBottom', offset: -5, fill: '#8b949e' }}
        />
        <YAxis tick={{ fill: '#8b949e' }} label={{ value: 'Power (W)', angle: -90, position: 'insideLeft', fill: '#8b949e' }} />
        <Tooltip contentStyle={{ background: '#161b22', border: '1px solid #30363d' }} />
        <Legend />
        <ReferenceLine y={0} stroke="#30363d" />
        <Area dataKey="wheelBearingW" stackId="power" name="Wheel Bearing" fill="#8957e5" stroke="none" />
        <Area dataKey="rollingResistanceW" stackId="power" name="Rolling Res." fill="#d29922" stroke="none" />
        <Area dataKey="potentialEnergyW" stackId="power" name="Gravity" fill="#da3633" stroke="none" />
        <Area dataKey="aeroW" stackId="power" name="Aerodynamic" fill={color} stroke="none" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
