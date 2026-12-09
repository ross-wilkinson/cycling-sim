/**
 * Energy equivalent of 1 liter of O2, from Péronnet & Massicotte (1991) —
 * used because it accounts for O2/CO2 not behaving as ideal gases, unlike
 * simpler fixed-RER conversions. Ported verbatim from the source R app.
 */
export const ENERGY_PER_LITER_O2 = 348.67;

/**
 * Fraction of VO2max assumed sustainable for a maximal ~35–40 min summit climb
 * (such as the Alpe d'Huez default preset), used in the head-to-head Simulator
 * to back out estimated VO2max from sustained relative VO2. Tour Mode's Fick
 * estimates default to 0.85 (adjustable 0.80–0.90) for 40–60 min decisive
 * climbs/TTs (Joyner & Coyle 2008; Lucia et al. 2001, 2003; Mujika & Padilla 2001).
 */
export const DEFAULT_VO2MAX_INTENSITY_FRACTION = 0.9;

/** Upper bound for the velocity solver's search interval, matching the source app's `uniroot` bound. */
export const DEFAULT_V_MAX_MS = 40;

/** Bisection stops once the search bracket is narrower than this (m/s). */
export const DEFAULT_TOLERANCE_MS = 1e-5;

/** Safety cap on bisection iterations; 60 iterations over [0,40] resolves to ~40/2^60 m/s, far finer than the tolerance above. */
export const DEFAULT_MAX_ITERATIONS = 60;

/**
 * Air density at altitude: the International Standard Atmosphere's pressure
 * and temperature lapse, scaled to 1.2 kg/m^3 at sea level, the value the
 * stylized flat stage uses for a warm July day.
 */
export function airDensityAt(elevationM: number): number {
  return 1.2 * Math.max(0.05, 1 - (0.0065 * elevationM) / 288.15) ** 4.2559;
}
