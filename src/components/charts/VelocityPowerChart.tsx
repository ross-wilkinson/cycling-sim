import { useMemo } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { buildVelocityPowerCurve } from './velocityPowerCurve';
import { CHART_COLORS } from '../../styles/chartTheme';
import type { RiderPhysicalParams, EnvironmentParams } from '../../physics/types';

interface RiderCurveInput {
  label: string;
  color: string;
  env: EnvironmentParams;
  rider: RiderPhysicalParams;
  operatingVelocityMs: number;
  operatingPowerW: number;
}

interface VelocityPowerChartProps {
  rider1: RiderCurveInput;
  rider2: RiderCurveInput;
}

/**
 * x = Ground Velocity, y = Mechanical Power Output — the natural
 * dependent/independent relationship (power as a function of v), plotted
 * from a single shared dataset keyed by velocity (both riders are sampled
 * on the same grid). Note for anyone screenshotting this chart to verify
 * it: Recharts animates `<Line>` entry by default (draws left-to-right over
 * ~1.5s), so a screenshot taken immediately after mount/tab-switch can
 * catch it mid-draw and look like a truncated/broken curve when the
 * underlying SVG path is already complete — wait for the animation to
 * settle (or check the rendered `d` attribute directly) before concluding
 * something's wrong with the data.
 */
export function VelocityPowerChart({ rider1, rider2 }: VelocityPowerChartProps) {
  const vMax = Math.max(rider1.operatingVelocityMs, rider2.operatingVelocityMs) + 2;

  const data = useMemo(() => {
    const curve1 = buildVelocityPowerCurve(rider1.env, rider1.rider, vMax);
    const curve2 = buildVelocityPowerCurve(rider2.env, rider2.rider, vMax);
    return curve1.map((point, i) => ({
      v: point.velocityMs,
      rider1Power: point.powerW,
      rider2Power: curve2[i]!.powerW,
    }));
  }, [rider1.env, rider1.rider, rider2.env, rider2.rider, vMax]);

  return (
    <ResponsiveContainer width="100%" height={380}>
      <LineChart data={data} margin={{ top: 10, right: 20, bottom: 30, left: 10 }}>
        <CartesianGrid stroke={CHART_COLORS.grid} />
        <XAxis
          dataKey="v"
          type="number"
          domain={[0, vMax]}
          tickFormatter={(value: number) => value.toFixed(1)}
          tick={{ fill: CHART_COLORS.axis }}
          label={{ value: 'Ground Velocity (m/s)', position: 'bottom', offset: 0, fill: CHART_COLORS.axis }}
        />
        <YAxis
          tickFormatter={(value: number) => value.toFixed(0)}
          tick={{ fill: CHART_COLORS.axis }}
          width={60}
          label={{ value: 'Power (W)', angle: -90, position: 'insideLeft', fill: CHART_COLORS.axis }}
        />
        <Tooltip contentStyle={{ background: CHART_COLORS.tooltipBg, border: `1px solid ${CHART_COLORS.tooltipBorder}` }} />
        <Legend verticalAlign="top" />
        <Line type="monotone" dataKey="rider1Power" name={rider1.label} stroke={rider1.color} dot={false} strokeWidth={2} />
        <Line type="monotone" dataKey="rider2Power" name={rider2.label} stroke={rider2.color} dot={false} strokeWidth={2} />
        <ReferenceDot x={rider1.operatingVelocityMs} y={rider1.operatingPowerW} r={5} fill={rider1.color} stroke="none" />
        <ReferenceDot x={rider2.operatingVelocityMs} y={rider2.operatingPowerW} r={5} fill={rider2.color} stroke="none" />
      </LineChart>
    </ResponsiveContainer>
  );
}
