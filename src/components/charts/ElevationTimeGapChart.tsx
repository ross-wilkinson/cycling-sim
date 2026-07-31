import { useMemo } from 'react';
import { Area, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { RoutePointResult } from '../../physics/simulate';

interface ElevationTimeGapChartProps {
  points: RoutePointResult[];
}

/**
 * Dual-axis: elevation ribbon on the right axis, cumulative time gap on the
 * left. `syncId="route"` (shared with PowerBreakdownChart) means hovering
 * either chart highlights the same distance on both — a small UX upgrade
 * over the source app's two independent Plotly charts, free with Recharts.
 */
export function ElevationTimeGapChart({ points }: ElevationTimeGapChartProps) {
  const data = useMemo(
    () =>
      points.map((point) => ({
        distanceKm: point.cumulativeDistanceM / 1000,
        elevationSmoothedM: point.elevationSmoothedM,
        timeGapS: point.timeGapS,
      })),
    [points],
  );

  return (
    <ResponsiveContainer width="100%" height={350}>
      <ComposedChart data={data} syncId="route" margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
        <XAxis
          dataKey="distanceKm"
          type="number"
          tick={{ fill: '#8b949e' }}
          label={{ value: 'Distance (km)', position: 'insideBottom', offset: -5, fill: '#8b949e' }}
        />
        <YAxis
          yAxisId="gap"
          tick={{ fill: '#8b949e' }}
          label={{ value: 'Time Gap (s), + = Rider 2 ahead', angle: -90, position: 'insideLeft', fill: '#8b949e' }}
        />
        <YAxis
          yAxisId="elevation"
          orientation="right"
          tick={{ fill: '#8b949e' }}
          label={{ value: 'Elevation (m)', angle: 90, position: 'insideRight', fill: '#8b949e' }}
        />
        <Tooltip contentStyle={{ background: '#161b22', border: '1px solid #30363d' }} />
        <Legend />
        <Area
          yAxisId="elevation"
          dataKey="elevationSmoothedM"
          name="Elevation"
          fill="rgba(48,54,61,0.4)"
          stroke="#8b949e"
        />
        <Line yAxisId="gap" dataKey="timeGapS" name="Time Gap (s)" stroke="#f2cc60" strokeWidth={3} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
