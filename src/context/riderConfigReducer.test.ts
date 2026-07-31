import { describe, expect, it } from 'vitest';
import { riderConfigReducer } from './riderConfigReducer';
import type { RiderConfig } from '../physics/types';

const initial: RiderConfig = {
  physiology: { metabolicPowerW: 1620, grossEfficiency: 0.23, riderMassKg: 57, bikeMassKg: 7 },
  aero: { cda: 0.2565, crr: 0.0032, spokeDragFactor: 0.0044, drivetrainEfficiencyPct: 97.6 },
  conditions: { windVelocityMs: 0, windDirectionDeg: 0, rideDirectionDeg: 0, airDensityKgM3: 1.06, gravityMs2: 9.81 },
};

describe('riderConfigReducer', () => {
  it('SET_PHYSIOLOGY_FIELD updates only the targeted field, without mutating the input state', () => {
    const next = riderConfigReducer(initial, { type: 'SET_PHYSIOLOGY_FIELD', field: 'riderMassKg', value: 60 });

    expect(next.physiology.riderMassKg).toBe(60);
    expect(next.physiology.metabolicPowerW).toBe(1620); // untouched sibling field
    expect(initial.physiology.riderMassKg).toBe(57); // original state untouched
    expect(next).not.toBe(initial);
    expect(next.aero).toBe(initial.aero); // untouched branch keeps referential identity
  });

  it('SET_AERO_FIELD updates only the targeted field', () => {
    const next = riderConfigReducer(initial, { type: 'SET_AERO_FIELD', field: 'cda', value: 0.3 });
    expect(next.aero.cda).toBe(0.3);
    expect(next.physiology).toBe(initial.physiology);
  });

  it('SET_CONDITIONS_FIELD updates only the targeted field', () => {
    const next = riderConfigReducer(initial, { type: 'SET_CONDITIONS_FIELD', field: 'windVelocityMs', value: 5 });
    expect(next.conditions.windVelocityMs).toBe(5);
    expect(next.conditions.airDensityKgM3).toBe(1.06);
  });

  it('LOAD_PRESET replaces the entire config', () => {
    const preset: RiderConfig = { ...initial, physiology: { ...initial.physiology, riderMassKg: 100 } };
    const next = riderConfigReducer(initial, { type: 'LOAD_PRESET', preset });
    expect(next).toBe(preset);
  });

  it('RESET restores a given initial config', () => {
    const modified = riderConfigReducer(initial, { type: 'SET_CONDITIONS_FIELD', field: 'windVelocityMs', value: 999 });
    const reset = riderConfigReducer(modified, { type: 'RESET', initial });
    expect(reset).toBe(initial);
    expect(reset.conditions.windVelocityMs).toBe(0);
  });
});
