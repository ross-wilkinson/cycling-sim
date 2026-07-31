import { describe, expect, it } from 'vitest';
import {
  aerodynamicPower,
  crankPower,
  mechanicalPowerOutput,
  potentialEnergyPower,
  powerComponents,
  rollingResistancePower,
  totalPower,
  wheelBearingFrictionPower,
} from './power';
import type { EnvironmentParams, RiderPhysicalParams, RiderPhysiologyParams } from './types';

// Mirrors the source R app's default Rider 1 / Alpe d'Huez preset.
const rider: RiderPhysicalParams = {
  riderMassKg: 57,
  bikeMassKg: 7,
  cda: 0.2565,
  crr: 0.0032,
  spokeDragFactor: 0.0044,
  drivetrainEfficiencyPct: 97.6,
};

const env: EnvironmentParams = {
  slopePct: 8.1,
  windVelocityMs: 0,
  windDirectionDeg: 0,
  rideDirectionDeg: 0,
  airDensityKgM3: 1.06,
  gravityMs2: 9.81,
};

const physiology: RiderPhysiologyParams = {
  metabolicPowerW: 1620,
  grossEfficiency: 0.23,
};

describe('power components at v=0', () => {
  it('are all zero, since every resistance term is v times something', () => {
    expect(aerodynamicPower(0, env, rider)).toBe(0);
    expect(rollingResistancePower(0, env, rider)).toBe(0);
    expect(wheelBearingFrictionPower(0)).toBe(0);
    expect(potentialEnergyPower(0, env, rider)).toBe(0);
    expect(totalPower(0, env, rider)).toBe(0);
  });
});

describe('aerodynamicPower', () => {
  it('increases with a headwind (0° wind vs 0° ride direction) relative to no wind', () => {
    const noWind = aerodynamicPower(10, env, rider);
    const headwind = aerodynamicPower(10, { ...env, windVelocityMs: 5, windDirectionDeg: 0 }, rider);
    expect(headwind).toBeGreaterThan(noWind);
  });

  it('decreases with a tailwind (180° wind direction) relative to no wind', () => {
    const noWind = aerodynamicPower(10, env, rider);
    const tailwind = aerodynamicPower(10, { ...env, windVelocityMs: 5, windDirectionDeg: 180 }, rider);
    expect(tailwind).toBeLessThan(noWind);
  });

  it('scales with the cube of ground velocity when there is no wind', () => {
    const at10 = aerodynamicPower(10, env, rider);
    const at20 = aerodynamicPower(20, env, rider);
    expect(at20 / at10).toBeCloseTo(8, 5); // (20/10)^3
  });
});

describe('potentialEnergyPower', () => {
  it('is positive while climbing and negative on an equally steep descent', () => {
    const climbing = potentialEnergyPower(10, { ...env, slopePct: 8 }, rider);
    const descending = potentialEnergyPower(10, { ...env, slopePct: -8 }, rider);
    expect(climbing).toBeGreaterThan(0);
    expect(descending).toBeLessThan(0);
    expect(descending).toBeCloseTo(-climbing, 6);
  });
});

describe('wheelBearingFrictionPower', () => {
  it('matches the hand-computed formula at a couple of velocities', () => {
    expect(wheelBearingFrictionPower(10)).toBeCloseTo((10 * (91 + 87)) / 1000, 9);
    expect(wheelBearingFrictionPower(0.5)).toBeCloseTo((0.5 * (91 + 4.35)) / 1000, 9);
  });
});

describe('powerComponents / totalPower', () => {
  it('sums the four components before applying the drivetrain-loss markup', () => {
    const components = powerComponents(8, env, rider);
    const net =
      components.aeroW + components.rollingResistanceW + components.wheelBearingW + components.potentialEnergyW;
    expect(components.netMechanicalW).toBeCloseTo(net, 9);
    expect(components.totalW).toBeCloseTo(net / (rider.drivetrainEfficiencyPct / 100), 9);
    expect(components.drivetrainLossW).toBeCloseTo(components.totalW - net, 9);
  });

  it('totalPower matches powerComponents().totalW', () => {
    expect(totalPower(8, env, rider)).toBe(powerComponents(8, env, rider).totalW);
  });

  it('reproduces the known Alpe d’Huez default-preset operating point (~6.12 m/s)', () => {
    // Cross-checked by hand against the source app's default Rider 1 preset,
    // and consistent with Pantani's cited 37:35 KOM (13.8km @ ~22.0km/h = ~6.12 m/s).
    const targetPower = mechanicalPowerOutput(physiology, rider);
    // Binary-search by hand here (not via solver.ts, to keep this test independent
    // of solver.ts) just to confirm totalPower is monotonic and crosses the target near 6.12.
    expect(totalPower(6.0, env, rider)).toBeLessThan(targetPower);
    expect(totalPower(6.2, env, rider)).toBeGreaterThan(targetPower);
  });
});

describe('crankPower / mechanicalPowerOutput', () => {
  it('crankPower = metabolicPower * grossEfficiency', () => {
    expect(crankPower(physiology)).toBeCloseTo(1620 * 0.23, 9);
  });

  it('mechanicalPowerOutput applies drivetrain efficiency on top of crank power', () => {
    const expected = 1620 * 0.23 * (97.6 / 100);
    expect(mechanicalPowerOutput(physiology, rider)).toBeCloseTo(expected, 9);
  });
});
