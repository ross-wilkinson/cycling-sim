import { totalPower } from '../../physics/power';
import type { EnvironmentParams, RiderPhysicalParams } from '../../physics/types';

export interface VelocityPowerPoint {
  velocityMs: number;
  powerW: number;
}

/**
 * Samples totalPower(v) across [0, vMax] for the Static Analysis "Velocity
 * vs. Mechanical Power Output" chart. Purely presentational sampling (not a
 * simulation primitive), so it lives alongside the chart rather than in
 * src/physics — but it's still a pure function, so it's still worth a
 * direct unit test rather than only eyeballing the chart.
 */
export function buildVelocityPowerCurve(
  env: EnvironmentParams,
  rider: RiderPhysicalParams,
  vMax: number,
  steps = 60,
): VelocityPowerPoint[] {
  const points: VelocityPowerPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const velocityMs = (vMax * i) / steps;
    points.push({ velocityMs, powerW: totalPower(velocityMs, env, rider) });
  }
  return points;
}
