import { describe, expect, it } from 'vitest';
import { totalPower } from './power';
import { solveGroundVelocity } from './solver';
import type { EnvironmentParams, RiderPhysicalParams } from './types';

const rider: RiderPhysicalParams = {
  riderMassKg: 57,
  bikeMassKg: 7,
  cda: 0.2565,
  crr: 0.0032,
  spokeDragFactor: 0.0044,
  drivetrainEfficiencyPct: 97.6,
};

const flatEnv: EnvironmentParams = {
  slopePct: 0,
  windVelocityMs: 0,
  windDirectionDeg: 0,
  rideDirectionDeg: 0,
  airDensityKgM3: 1.06,
  gravityMs2: 9.81,
};

describe('solveGroundVelocity — flat ground', () => {
  it('finds a root that satisfies totalPower(v) === targetPowerW within tolerance', () => {
    const targetPowerW = 300;
    const result = solveGroundVelocity(targetPowerW, flatEnv, rider);

    expect(result.converged).toBe(true);
    expect(result.capped).toBe(false);
    expect(totalPower(result.velocityMs, flatEnv, rider)).toBeCloseTo(targetPowerW, 3);
  });
});

describe('solveGroundVelocity — steep climb', () => {
  it('returns a low but non-negative velocity for a low target power', () => {
    const steepClimb: EnvironmentParams = { ...flatEnv, slopePct: 15 };
    const result = solveGroundVelocity(150, steepClimb, rider);

    expect(result.converged).toBe(true);
    expect(result.capped).toBe(false);
    expect(result.velocityMs).toBeGreaterThan(0);
    expect(result.velocityMs).toBeLessThan(5);
    expect(totalPower(result.velocityMs, steepClimb, rider)).toBeCloseTo(150, 3);
  });
});

describe('solveGroundVelocity — steep descent (unreachable target)', () => {
  it('caps at vMax without throwing when gravity alone exceeds the target power', () => {
    // Note: aerodynamic drag grows with v^3 while the gravity-assist term
    // only grows linearly with v, so at vMax=40 aero drag re-dominates for
    // any realistic grade (a -20% descent, e.g., is NOT capped — total
    // power at v=40 is strongly positive there). Only an extreme,
    // unrealistic manually-entered gradient keeps gravity's assist ahead of
    // aero drag all the way out to vMax=40 — which is exactly the case this
    // safety valve exists for.
    const steepDescent: EnvironmentParams = { ...flatEnv, slopePct: -60 };
    const result = solveGroundVelocity(50, steepDescent, rider, { vMax: 40 });

    expect(result.capped).toBe(true);
    expect(result.velocityMs).toBe(40);
    expect(result.converged).toBe(true);
  });
});

describe('solveGroundVelocity — non-positive target power', () => {
  it('short-circuits to v=0 for targetPowerW = 0', () => {
    const result = solveGroundVelocity(0, flatEnv, rider);
    expect(result).toEqual({ velocityMs: 0, converged: true, capped: false, iterations: 0 });
  });

  it('short-circuits to v=0 for a negative targetPowerW (defensive — should not occur physically)', () => {
    const result = solveGroundVelocity(-10, flatEnv, rider);
    expect(result).toEqual({ velocityMs: 0, converged: true, capped: false, iterations: 0 });
  });
});

describe('solveGroundVelocity — monotonicity', () => {
  it('never returns a lower velocity for a higher target power, across a grid of targets', () => {
    const targets = [50, 100, 150, 200, 250, 300, 350, 400, 450, 500];
    const velocities = targets.map((t) => solveGroundVelocity(t, flatEnv, rider).velocityMs);

    for (let i = 1; i < velocities.length; i++) {
      expect(velocities[i]).toBeGreaterThanOrEqual(velocities[i - 1]!);
    }
  });
});

describe('solveGroundVelocity — custom options', () => {
  it('respects a custom vMax by capping there when the default vMax would have found a root', () => {
    // 300W on flat ground normally resolves comfortably under 40 m/s;
    // forcing vMax down to 5 m/s should make the target unreachable in-bracket.
    const result = solveGroundVelocity(300, flatEnv, rider, { vMax: 5 });
    expect(result.capped).toBe(true);
    expect(result.velocityMs).toBe(5);
  });

  it('respects a custom maxIterations by still returning a usable (if less precise) answer', () => {
    const precise = solveGroundVelocity(300, flatEnv, rider);
    const coarse = solveGroundVelocity(300, flatEnv, rider, { maxIterations: 4, toleranceMs: 0 });
    expect(coarse.iterations).toBe(4);
    expect(coarse.velocityMs).toBeGreaterThan(0);
    // A 4-iteration bisection over [0,40] narrows to within 40/2^4 = 2.5 m/s of the true root.
    expect(Math.abs(coarse.velocityMs - precise.velocityMs)).toBeLessThan(2.5);
  });

  it('respects a custom toleranceMs by converging in fewer iterations for a looser tolerance', () => {
    const loose = solveGroundVelocity(300, flatEnv, rider, { toleranceMs: 1 });
    const tight = solveGroundVelocity(300, flatEnv, rider, { toleranceMs: 1e-8 });
    expect(loose.iterations).toBeLessThan(tight.iterations);
  });
});
