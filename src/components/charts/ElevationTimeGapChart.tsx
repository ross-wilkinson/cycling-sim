import { useMemo } from 'react';
import { Area, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_COLORS } from '../../styles/chartTheme';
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
          tick={{ fill: CHART_COLORS.axis }}
          label={{ value: 'Distance (km)', position: 'insideBottom', offset: -5, fill: CHART_COLORS.axis }}
        />
        <YAxis
          yAxisId="gap"
          tick={{ fill: CHART_COLORS.axis }}
          label={{
            value: 'Time Gap (s), + = Rider 2 ahead',
            angle: -90,
            position: 'insideLeft',
            fill: CHART_COLORS.axis,
          }}
        />
        <YAxis
          yAxisId="elevation"
          orientation="right"
          tick={{ fill: CHART_COLORS.axis }}
          label={{ value: 'Elevation (m)', angle: 90, position: 'insideRight', fill: CHART_COLORS.axis }}
        />
        <Tooltip contentStyle={{ background: CHART_COLORS.tooltipBg, border: `1px solid ${CHART_COLORS.tooltipBorder}` }} />
        <Legend />
        <Area
          yAxisId="elevation"
          dataKey="elevationSmoothedM"
          name="Elevation"
          fill={CHART_COLORS.elevationFill}
          stroke={CHART_COLORS.elevationStroke}
        />
        <Line
          yAxisId="gap"
          dataKey="timeGapS"
          name="Time Gap (s)"
          stroke={CHART_COLORS.timeGap}
          strokeWidth={3}
          dot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
