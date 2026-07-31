/**
 * Energy equivalent of 1 liter of O2, from Péronnet & Massicotte (1991) —
 * used because it accounts for O2/CO2 not behaving as ideal gases, unlike
 * simpler fixed-RER conversions. Ported verbatim from the source R app.
 */
export const ENERGY_PER_LITER_O2 = 348.67;

/**
 * Fraction of VO2max assumed sustainable for a multi-minute effort (e.g. a
 * ~35-40 min climb), used to back out an estimated VO2max from a sustained
 * relative VO2. See the Methodology page References section for candidate
 * citations (Péronnet & Thibault 1989; Coyle et al. 1988) — this constant
 * carries no citation in the source app and should be reviewed before this
 * assumption is presented as authoritative.
 */
export const DEFAULT_VO2MAX_INTENSITY_FRACTION = 0.9;

/** Upper bound for the velocity solver's search interval, matching the source app's `uniroot` bound. */
export const DEFAULT_V_MAX_MS = 40;

/** Bisection stops once the search bracket is narrower than this (m/s). */
export const DEFAULT_TOLERANCE_MS = 1e-5;

/** Safety cap on bisection iterations; 60 iterations over [0,40] resolves to ~40/2^60 m/s, far finer than the tolerance above. */
export const DEFAULT_MAX_ITERATIONS = 60;
