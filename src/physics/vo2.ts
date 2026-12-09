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

export interface FickAssumptions {
  /** Gross cycling efficiency (fraction, typical WorldTour range 0.21–0.25). */
  grossEfficiency: number;
  /** Drivetrain mechanical efficiency (fraction, default 0.976). */
  drivetrainEfficiency: number;
  /** Sustained fraction of VO2max (60–95% range across full stages to short climbs; default 0.85). */
  fractionalUtilization: number;
  /** Peak arterial-venous O2 difference at VO2max (mL O2 / L blood; elite endurance ~170 mL/L). */
  avO2DiffMaxMlPerL: number;
  /** Peak heart rate (bpm; typical ~27-yr WorldTour rider ~190 bpm). */
  hrMaxBpm: number;
}

export const DEFAULT_FICK_ASSUMPTIONS: FickAssumptions = {
  grossEfficiency: 0.23,
  drivetrainEfficiency: 0.976,
  fractionalUtilization: 0.85,
  avO2DiffMaxMlPerL: 170,
  hrMaxBpm: 190,
};

export interface FickCardioEstimate extends VO2Profile {
  mechanicalPowerW: number;
  powerWkg: number;
  metabolicPowerW: number;
  /** Implied peak cardiac output Q_max = VO2max (mL/min) / a-vO2 diff_max (L/min). */
  peakCardiacOutputLMin: number;
  /** Implied peak stroke volume SV_max = Q_max * 1000 / HR_max (mL/beat). */
  peakStrokeVolumeMl: number;
}

/**
 * Estimates VO2max and Fick cardiovascular requirements (peak cardiac output and stroke volume)
 * implied by a rider's sustained mechanical power output under explicit metabolic efficiency,
 * fractional utilization, and Fick's Principle assumptions.
 */
export function computeFickCardioEstimate(
  mechanicalPowerW: number,
  riderMassKg: number,
  assumptions: FickAssumptions = DEFAULT_FICK_ASSUMPTIONS,
): FickCardioEstimate {
  const metabolicPowerW =
    mechanicalPowerW / (assumptions.grossEfficiency * assumptions.drivetrainEfficiency);
  const vo2 = computeVO2Profile(metabolicPowerW, riderMassKg, assumptions.fractionalUtilization);
  const peakCardiacOutputLMin = (vo2.vo2maxAbsoluteLMin * 1000) / assumptions.avO2DiffMaxMlPerL;
  const peakStrokeVolumeMl = (peakCardiacOutputLMin * 1000) / assumptions.hrMaxBpm;

  return {
    mechanicalPowerW,
    powerWkg: mechanicalPowerW / riderMassKg,
    metabolicPowerW,
    ...vo2,
    peakCardiacOutputLMin,
    peakStrokeVolumeMl,
  };
}
