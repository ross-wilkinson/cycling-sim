import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '../../styles/chartTheme';
import type { RoutePointResult } from '../../physics/simulate';

interface PowerBreakdownChartProps {
  points: RoutePointResult[];
  rider: 'rider1' | 'rider2';
  hoveredKm?: number | null;
  onHoverKm?: (km: number | null) => void;
}

function extractHoveredKm(state: {
  activeLabel?: string | number;
  isTooltipActive?: boolean;
}): number | null {
  if (state.isTooltipActive === false) return null;
  if (state.activeLabel === undefined || state.activeLabel === '') return null;
  const km = Number(state.activeLabel);
  return Number.isFinite(km) ? km : null;
}

/**
 * Stacked power breakdown with sign-crossing gravity potential energy,
 * synchronized via `syncId="sim-telemetry"` and shared `hoveredKm` crosshair.
 */
export function PowerBreakdownChart({
  points,
  rider,
  hoveredKm = null,
  onHoverKm,
}: PowerBreakdownChartProps) {
  const data = useMemo(
    () =>
      points.map((point) => {
        const p = point[rider].powerComponents;
        return {
          distanceKm: Number((point.cumulativeDistanceM / 1000).toFixed(2)),
          wheelBearingW: Number(p.wheelBearingW.toFixed(1)),
          rollingResistanceW: Number(p.rollingResistanceW.toFixed(1)),
          potentialEnergyW: Number(p.potentialEnergyW.toFixed(1)),
          aeroW: Number(p.aeroW.toFixed(1)),
        };
      }),
    [points, rider],
  );

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart
        data={data}
        stackOffset="sign"
        syncId="sim-telemetry"
        syncMethod="value"
        onMouseMove={(state) => onHoverKm?.(extractHoveredKm(state))}
        onMouseLeave={() => onHoverKm?.(null)}
        margin={{ top: 10, right: 20, bottom: 16, left: 0 }}
      >
        <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
        <XAxis
          dataKey="distanceKm"
          type="number"
          domain={['dataMin', 'dataMax']}
          stroke={CHART_COLORS.axis}
          tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
          label={{
            value: 'Distance (km)',
            position: 'insideBottom',
            offset: -8,
            fill: CHART_COLORS.axis,
            fontSize: 12,
          }}
        />
        <YAxis
          stroke={CHART_COLORS.axis}
          tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
          label={{
            value: 'Power (W)',
            angle: -90,
            position: 'insideLeft',
            fill: CHART_COLORS.axis,
            fontSize: 12,
          }}
        />
        <Tooltip
          contentStyle={{
            background: CHART_COLORS.tooltipBg,
            border: `1px solid ${CHART_COLORS.tooltipBorder}`,
            color: CHART_COLORS.tooltipFg,
            fontSize: 12,
          }}
          labelFormatter={(km) => `${Number(km).toFixed(1)} km`}
        />
        <Legend />
        <ReferenceLine y={0} stroke={CHART_COLORS.grid} />
        {hoveredKm !== null && (
          <ReferenceLine
            x={hoveredKm}
            stroke={CHART_COLORS.crosshair}
            strokeOpacity={0.65}
            strokeWidth={1.5}
            strokeDasharray="3 3"
            ifOverflow="extendDomain"
          />
        )}
        <Area
          dataKey="wheelBearingW"
          stackId="power"
          name="Wheel Bearing"
          fill={CHART_COLORS.wheelBearing}
          stroke="none"
          isAnimationActive={false}
        />
        <Area
          dataKey="rollingResistanceW"
          stackId="power"
          name="Rolling Res."
          fill={CHART_COLORS.rollingResistance}
          stroke="none"
          isAnimationActive={false}
        />
        <Area
          dataKey="potentialEnergyW"
          stackId="power"
          name="Gravity"
          fill={CHART_COLORS.gravity}
          stroke="none"
          isAnimationActive={false}
        />
        <Area
          dataKey="aeroW"
          stackId="power"
          name="Aerodynamic"
          fill={CHART_COLORS.aero}
          stroke="none"
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
