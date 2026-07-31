import { describe, expect, it } from 'vitest';
import { totalPower } from '../../physics/power';
import { buildVelocityPowerCurve } from './velocityPowerCurve';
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

describe('buildVelocityPowerCurve', () => {
  it('produces steps+1 points spanning [0, vMax], each matching totalPower directly', () => {
    const curve = buildVelocityPowerCurve(env, rider, 10, 5);

    expect(curve).toHaveLength(6);
    expect(curve[0]!.velocityMs).toBe(0);
    expect(curve[0]!.powerW).toBe(0);
    expect(curve[5]!.velocityMs).toBe(10);

    for (const point of curve) {
      expect(point.powerW).toBeCloseTo(totalPower(point.velocityMs, env, rider), 9);
    }
  });

  it('is monotonically increasing in power for a climb (no descent dip)', () => {
    const curve = buildVelocityPowerCurve(env, rider, 20, 40);
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i]!.powerW).toBeGreaterThan(curve[i - 1]!.powerW);
    }
  });
});
