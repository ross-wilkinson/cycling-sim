import type { RiderConfig } from '../physics/types';

/**
 * The source app's default preset for both riders — modeled on Pantani's
 * 1997 Alpe d'Huez KOM (13.8km, 8.1% average grade). Returns a fresh object
 * each call so the two rider contexts never share a mutable reference.
 */
export function defaultRiderConfig(): RiderConfig {
  return {
    physiology: { metabolicPowerW: 1620, grossEfficiency: 0.23, riderMassKg: 57, bikeMassKg: 7 },
    aero: { cda: 0.2565, crr: 0.0032, spokeDragFactor: 0.0044, drivetrainEfficiencyPct: 97.6 },
    environment: {
      slopePct: 8.1,
      windVelocityMs: 0,
      windDirectionDeg: 0,
      rideDirectionDeg: 0,
      airDensityKgM3: 1.06,
      gravityMs2: 9.81,
    },
    distanceKm: 13.8,
  };
}
