import type { RiderConfig } from '../physics/types';

const DEFAULT_CONDITIONS = {
  windVelocityMs: 0,
  windDirectionDeg: 0,
  rideDirectionDeg: 0,
  airDensityKgM3: 1.06,
  gravityMs2: 9.81,
};
const DEFAULT_AERO = { cda: 0.2565, crr: 0.0032, spokeDragFactor: 0.0044, drivetrainEfficiencyPct: 97.6 };
const DEFAULT_COURSE = { slopePct: 8.1, distanceKm: 13.8 };

export interface ComparisonIdea {
  id: string;
  title: string;
  prompt: string;
  rider1: RiderConfig;
  rider2: RiderConfig;
  /** The shared course both riders race — see context/courseContext.tsx. */
  course: { slopePct: number; distanceKm: number };
}

/** The source app's three "Comparison Ideas" (Under The Hood.Rmd), each loadable directly into the simulator. */
export const COMPARISON_IDEAS: ComparisonIdea[] = [
  {
    id: 'gross-efficiency',
    title: 'Idea #1 — Elite vs. recreational: who saves more from a 2% efficiency gain?',
    prompt:
      'Both riders share the same metabolic power and mass; Rider 2 has a 2% higher gross efficiency (0.20 -> 0.2040). Compare the time saved on Alpe d’Huez.',
    rider1: {
      physiology: { metabolicPowerW: 1125, grossEfficiency: 0.2, riderMassKg: 75, bikeMassKg: 10 },
      aero: DEFAULT_AERO,
      conditions: DEFAULT_CONDITIONS,
    },
    rider2: {
      physiology: { metabolicPowerW: 1125, grossEfficiency: 0.204, riderMassKg: 75, bikeMassKg: 10 },
      aero: DEFAULT_AERO,
      conditions: DEFAULT_CONDITIONS,
    },
    course: DEFAULT_COURSE,
  },
  {
    id: 'bike-weight',
    title: 'Idea #2 — Why are cyclists so obsessed with bike weight?',
    prompt: 'Identical riders except Rider 2’s bike is half a kilogram lighter (10kg -> 9.5kg). How much time does that save on a climb?',
    rider1: {
      physiology: { metabolicPowerW: 1620, grossEfficiency: 0.23, riderMassKg: 57, bikeMassKg: 10 },
      aero: DEFAULT_AERO,
      conditions: DEFAULT_CONDITIONS,
    },
    rider2: {
      physiology: { metabolicPowerW: 1620, grossEfficiency: 0.23, riderMassKg: 57, bikeMassKg: 9.5 },
      aero: DEFAULT_AERO,
      conditions: DEFAULT_CONDITIONS,
    },
    course: DEFAULT_COURSE,
  },
  {
    id: 'aero-vs-climbing',
    title: 'Idea #3 — Does aerodynamics matter when you’re climbing?',
    prompt:
      'A lighter, lower-power climber vs. a heavier, higher-power rider. Compare the Power Breakdown chart for both — aerodynamic drag matters more than intuition suggests, even on a steep climb.',
    rider1: {
      physiology: { metabolicPowerW: 1620, grossEfficiency: 0.23, riderMassKg: 57, bikeMassKg: 7 },
      aero: DEFAULT_AERO,
      conditions: DEFAULT_CONDITIONS,
    },
    rider2: {
      physiology: { metabolicPowerW: 1125, grossEfficiency: 0.2, riderMassKg: 75, bikeMassKg: 10 },
      aero: DEFAULT_AERO,
      conditions: DEFAULT_CONDITIONS,
    },
    course: DEFAULT_COURSE,
  },
];
