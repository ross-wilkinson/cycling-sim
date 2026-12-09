import { useMemo } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '../../styles/chartTheme';
import type { RoutePointResult } from '../../physics/simulate';
import type { Climb } from '../../tdf/tour';

interface ElevationTimeGapChartProps {
  points: RoutePointResult[];
  climbs?: Climb[];
  hoveredKm?: number | null;
  onHoverKm?: (km: number | null) => void;
}

export function elevationAxisBounds(elevations: number[]): {
  clampBelowZero: boolean;
  domain: [number, number];
  ticks: number[];
} {
  const rawMin = elevations.length ? Math.min(...elevations) : 0;
  const rawMax = elevations.length ? Math.max(...elevations, 1) : 100;
  const clampBelowZero = rawMin >= -5;
  const yMin = clampBelowZero ? 0 : Math.floor(rawMin / 50) * 50;
  const targetTop = rawMax + 20;
  const span = Math.max(1, targetTop - yMin);
  const step = [25, 50, 100, 200, 250, 500].find((s) => span / s <= 5) ?? 500;
  const yMax = Math.ceil(targetTop / step) * step;
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax; v += step) ticks.push(v);
  return { clampBelowZero, domain: [yMin, yMax], ticks };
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

function ClimbMarker(props: { cx?: number; cy?: number; climb: Climb }) {
  const { cx = 0, cy = 0, climb } = props;
  const y = cy - 14;
  return (
    <g>
      <title>
        {climb.category === 'HC' ? 'Hors catégorie' : `Cat ${climb.category}`}: {climb.lengthKm.toFixed(1)} km @{' '}
        {climb.averageGradientPct.toFixed(1)}%
      </title>
      <line x1={cx} x2={cx} y1={cy - 4} y2={y + 9} stroke={CHART_COLORS.axis} strokeWidth={1} />
      <circle
        cx={cx}
        cy={y}
        r={9}
        fill={CHART_COLORS.tooltipBg}
        stroke={CHART_COLORS.elevationStroke}
        strokeWidth={1.5}
      />
      <text
        x={cx}
        y={y}
        dy="0.35em"
        textAnchor="middle"
        fontSize={10}
        fontWeight={700}
        fill={CHART_COLORS.tooltipFg}
      >
        {climb.category === 'HC' ? 'H' : climb.category}
      </text>
    </g>
  );
}

/**
 * Dual-axis elevation & cumulative time-gap chart synchronized via `syncId="sim-telemetry"`
 * and shared `hoveredKm` crosshair with `PowerBreakdownChart`.
 */
export function ElevationTimeGapChart({
  points,
  climbs = [],
  hoveredKm = null,
  onHoverKm,
}: ElevationTimeGapChartProps) {
  const yBounds = useMemo(
    () => elevationAxisBounds(points.map((p) => p.elevationSmoothedM)),
    [points],
  );

  const data = useMemo(
    () =>
      points.map((point) => ({
        distanceKm: Number((point.cumulativeDistanceM / 1000).toFixed(2)),
        elevationSmoothedM: yBounds.clampBelowZero
          ? Math.max(0, point.elevationSmoothedM)
          : point.elevationSmoothedM,
        timeGapS: Number(point.timeGapS.toFixed(1)),
      })),
    [points, yBounds.clampBelowZero],
  );

  const climbPins = useMemo(
    () =>
      climbs
        .filter((c) => c.category !== '4')
        .map((climb) => {
          const nearest = data.reduce(
            (best, row) =>
              Math.abs(row.distanceKm - climb.summitKm) < Math.abs(best.distanceKm - climb.summitKm)
                ? row
                : best,
            data[0] ?? { distanceKm: climb.summitKm, elevationSmoothedM: climb.summitElevationM },
          );
          return { climb, x: nearest.distanceKm, y: nearest.elevationSmoothedM };
        }),
    [climbs, data],
  );

  return (
    <ResponsiveContainer width="100%" height={350}>
      <ComposedChart
        data={data}
        syncId="sim-telemetry"
        syncMethod="value"
        onMouseMove={(state) => onHoverKm?.(extractHoveredKm(state))}
        onMouseLeave={() => onHoverKm?.(null)}
        margin={{ top: 20, right: 20, bottom: 16, left: 0 }}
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
          yAxisId="gap"
          stroke={CHART_COLORS.axis}
          tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
          label={{
            value: 'Time Gap (s), + = Rider 2 ahead',
            angle: -90,
            position: 'insideLeft',
            fill: CHART_COLORS.axis,
            fontSize: 12,
          }}
        />
        <YAxis
          yAxisId="elevation"
          orientation="right"
          domain={yBounds.domain}
          ticks={yBounds.ticks}
          stroke={CHART_COLORS.axis}
          tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
          label={{
            value: 'Elevation (m)',
            angle: 90,
            position: 'insideRight',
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
        <ReferenceLine y={0} yAxisId="gap" stroke={CHART_COLORS.grid} strokeDasharray="3 3" />
        {hoveredKm !== null && (
          <ReferenceLine
            x={hoveredKm}
            yAxisId="gap"
            stroke={CHART_COLORS.crosshair}
            strokeOpacity={0.65}
            strokeWidth={1.5}
            strokeDasharray="3 3"
            ifOverflow="extendDomain"
          />
        )}
        <Area
          yAxisId="elevation"
          dataKey="elevationSmoothedM"
          name="Elevation (m)"
          fill={CHART_COLORS.elevationFill}
          stroke={CHART_COLORS.elevationStroke}
          isAnimationActive={false}
        />
        <Line
          yAxisId="gap"
          dataKey="timeGapS"
          name="Time Gap (s)"
          stroke={CHART_COLORS.timeGap}
          strokeWidth={2.5}
          dot={false}
          isAnimationActive={false}
        />
        {climbPins.map((pin, idx) => (
          <ReferenceDot
            key={`${pin.climb.summitKm}-${idx}`}
            yAxisId="elevation"
            x={pin.x}
            y={pin.y}
            r={0}
            shape={(dotProps: { cx?: number; cy?: number }) => (
              <ClimbMarker cx={dotProps.cx} cy={dotProps.cy} climb={pin.climb} />
            )}
          />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
