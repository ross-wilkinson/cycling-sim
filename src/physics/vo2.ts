import { DEFAULT_VO2MAX_INTENSITY_FRACTION, ENERGY_PER_LITER_O2 } from './constants';

/** Relative oxygen consumption (mL/kg/min) implied by a sustained metabolic power output. */
export function relativeVO2(metabolicPowerW: number, riderMassKg: number): number {
  return ((metabolicPowerW / ENERGY_PER_LITER_O2) * 1000) / riderMassKg;
}

/**
 * Estimated relative VO2max (mL/kg/min), assuming the sustained effort
 * represents a fixed fraction of maximal capacity. See constants.ts for
 * caveats on that intensity-fraction assumption.
 */
export function estimatedVO2maxRelative(
  relVO2: number,
  intensityFraction: number = DEFAULT_VO2MAX_INTENSITY_FRACTION,
): number {
  return relVO2 / intensityFraction;
}

/**
 * Estimated absolute VO2max (L/min) — not present in the source R app,
 * which only ever surfaced the relative figure.
 */
export function estimatedVO2maxAbsolute(vo2maxRelativeMlKgMin: number, riderMassKg: number): number {
  return (vo2maxRelativeMlKgMin * riderMassKg) / 1000;
}

export interface VO2Profile {
  relativeVO2MlKgMin: number;
  vo2maxRelativeMlKgMin: number;
  vo2maxAbsoluteLMin: number;
}

/**
 * Composes the three VO2 functions above into one profile. Both the static
 * comparison table and the route head-to-head KPI cards call this single
 * function — surfacing VO2max prominently in the new route flow is a UI
 * change layered on an existing pure function, not new physics.
 */
export function computeVO2Profile(
  metabolicPowerW: number,
  riderMassKg: number,
  intensityFraction: number = DEFAULT_VO2MAX_INTENSITY_FRACTION,
): VO2Profile {
  const relativeVO2MlKgMin = relativeVO2(metabolicPowerW, riderMassKg);
  const vo2maxRelativeMlKgMin = estimatedVO2maxRelative(relativeVO2MlKgMin, intensityFraction);
  const vo2maxAbsoluteLMin = estimatedVO2maxAbsolute(vo2maxRelativeMlKgMin, riderMassKg);

  return { relativeVO2MlKgMin, vo2maxRelativeMlKgMin, vo2maxAbsoluteLMin };
}
