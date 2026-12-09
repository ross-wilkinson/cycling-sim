import { describe, expect, it } from 'vitest';
import { solveEquivalence } from './equivalence';
import { simulateRoute } from './simulate';
import type { RiderConfig } from './types';
import { buildManualRoute } from '../parsers/manualRoute';
import { buildSegmentRoute } from '../tdf/stages';

function makeRider(overrides: Partial<RiderConfig> = {}): RiderConfig {
  return {
    physiology: {
      metabolicPowerW: 1620,
      grossEfficiency: 0.23,
      riderMassKg: 65,
      bikeMassKg: 7,
      ...overrides.physiology,
    },
    aero: {
      cda: 0.28,
      crr: 0.0032,
      spokeDragFactor: 0.0044,
      drivetrainEfficiencyPct: 97.6,
      ...overrides.aero,
    },
    conditions: {
      windVelocityMs: 0,
      windDirectionDeg: 0,
      rideDirectionDeg: 0,
      airDensityKgM3: 1.2,
      gravityMs2: 9.81,
      ...overrides.conditions,
    },
  };
}

describe('solveEquivalence', () => {
  it('returns zero deltas and null trailingRider when riders tie', () => {
    const r1 = makeRider();
    const r2 = makeRider();
    const route = buildManualRoute(7, 10);
    const eq = solveEquivalence(r1, r2, route);

    expect(eq.trailingRider).toBeNull();
    expect(eq.gapS).toBe(0);
    expect(eq.deltaPowerW).toBe(0);
    expect(eq.deltaMassKg).toBe(0);
    expect(eq.deltaCdaM2).toBe(0);
  });

  it('solves deltaPowerW and deltaMassKg to tie within 0.2 s on a climb and returns null for unachievable CdA', () => {
    const r1 = makeRider({ physiology: { metabolicPowerW: 1750, grossEfficiency: 0.23, riderMassKg: 60, bikeMassKg: 7 } });
    const r2 = makeRider({ physiology: { metabolicPowerW: 1500, grossEfficiency: 0.23, riderMassKg: 68, bikeMassKg: 7 } });
    const steepClimb = buildSegmentRoute([{ distanceKm: 12, slopePct: 9.5 }]);

    const eq = solveEquivalence(r1, r2, steepClimb);
    expect(eq.trailingRider).toBe('rider2');
    expect(eq.deltaPowerW).not.toBeNull();
    expect(eq.deltaPowerWkg).not.toBeNull();
    expect(eq.deltaMassKg).not.toBeNull();
    // On a steep 9.5% climb, aero CdA reduction within [0.15, 0.50] cannot overcome a large W/kg gap.
    expect(eq.deltaCdaM2).toBeNull();
    expect(eq.deltaCdaPct).toBeNull();

    // Verify re-simulation with solved deltaPowerW ties within 0.2 s.
    const denom = r2.physiology.grossEfficiency * (r2.aero.drivetrainEfficiencyPct / 100);
    const r2WithPower = makeRider({
      physiology: {
        ...r2.physiology,
        metabolicPowerW: r2.physiology.metabolicPowerW + eq.deltaPowerW! / denom,
      },
    });
    const checkPower = simulateRoute(r1, r2WithPower, steepClimb);
    expect(Math.abs(checkPower.rider1.finishTimeS - checkPower.rider2.finishTimeS)).toBeLessThan(0.2);

    // Verify re-simulation with solved deltaMassKg ties within 0.2 s.
    const r2WithMass = makeRider({
      physiology: {
        ...r2.physiology,
        riderMassKg: r2.physiology.riderMassKg + eq.deltaMassKg!,
      },
    });
    const checkMass = simulateRoute(r1, r2WithMass, steepClimb);
    expect(Math.abs(checkMass.rider1.finishTimeS - checkMass.rider2.finishTimeS)).toBeLessThan(0.2);
  });

  it('solves deltaCdaM2 to tie within 0.2 s on a flat TT and returns null for unachievable mass reduction', () => {
    const r1 = makeRider({
      physiology: { metabolicPowerW: 1850, grossEfficiency: 0.23, riderMassKg: 72, bikeMassKg: 7.5 },
      aero: { cda: 0.23, crr: 0.0032, spokeDragFactor: 0.0044, drivetrainEfficiencyPct: 97.6 },
    });
    const r2 = makeRider({
      physiology: { metabolicPowerW: 1650, grossEfficiency: 0.23, riderMassKg: 72, bikeMassKg: 7.5 },
      aero: { cda: 0.28, crr: 0.0032, spokeDragFactor: 0.0044, drivetrainEfficiencyPct: 97.6 },
    });
    const flatTt = buildSegmentRoute([{ distanceKm: 40, slopePct: 0 }]);

    const eq = solveEquivalence(r1, r2, flatTt);
    expect(eq.trailingRider).toBe('rider2');
    expect(eq.deltaPowerW).not.toBeNull();
    expect(eq.deltaCdaM2).not.toBeNull();
    expect(eq.deltaCdaM2!).toBeLessThan(0);
    expect(eq.deltaCdaPct!).toBeLessThan(0);
    // On a flat TT, removing up to 25 kg cannot make up a large power+CdA deficit.
    expect(eq.deltaMassKg).toBeNull();

    const r2WithCda = makeRider({
      physiology: r2.physiology,
      aero: { ...r2.aero, cda: r2.aero.cda + eq.deltaCdaM2! },
    });
    const checkCda = simulateRoute(r1, r2WithCda, flatTt);
    expect(Math.abs(checkCda.rider1.finishTimeS - checkCda.rider2.finishTimeS)).toBeLessThan(0.2);
  });
});
