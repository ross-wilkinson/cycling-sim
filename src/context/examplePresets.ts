import type { RiderConfig } from '../physics/types';

/**
 * Illustrative rider archetypes for the bundled "try an example route"
 * feature — a lightweight climbing specialist vs. a heavier, more
 * aerodynamically efficient rouleur, echoing the source app's own "Idea #3"
 * teaching example (does aero matter when climbing?). These are NOT real
 * athletes' measured physiological data — just plausible illustrative
 * numbers for demonstrating the head-to-head route simulation. No slope or
 * distance here — loading the example always pairs these with the bundled
 * GPX file, which determines the shared course.
 */
export const CLIMBING_SPECIALIST_PRESET: RiderConfig = {
  physiology: { metabolicPowerW: 1350, grossEfficiency: 0.22, riderMassKg: 60, bikeMassKg: 7 },
  aero: { cda: 0.28, crr: 0.0032, spokeDragFactor: 0.0044, drivetrainEfficiencyPct: 97.6 },
  conditions: { windVelocityMs: 0, windDirectionDeg: 0, rideDirectionDeg: 0, airDensityKgM3: 1.06, gravityMs2: 9.81 },
};

export const ROULEUR_PRESET: RiderConfig = {
  physiology: { metabolicPowerW: 1700, grossEfficiency: 0.23, riderMassKg: 78, bikeMassKg: 7.5 },
  aero: { cda: 0.24, crr: 0.0032, spokeDragFactor: 0.0044, drivetrainEfficiencyPct: 97.6 },
  conditions: { windVelocityMs: 0, windDirectionDeg: 0, rideDirectionDeg: 0, airDensityKgM3: 1.06, gravityMs2: 9.81 },
};

export const EXAMPLE_ROUTE_PATH = 'examples/alpe-dhuez-example.gpx';
export const EXAMPLE_ROUTE_FILENAME = 'alpe-dhuez-example.gpx';
