import { simulateRoute } from '../physics/simulate';
import type { RiderConfig } from '../physics/types';
import type { ArchetypeCluster, ArchetypeName } from './kmeans';
import type { StageProfile } from './stages';

/**
 * How each archetype's power, drag and mass are set. Each "locked" flag is a
 * clamp: it holds that variable equal across all three archetypes, so the
 * only differences left are the ones you haven't locked.
 */
export interface ArchetypeSettings {
  /** Sustained mechanical power of a rider at the peloton's mean mass, in W/kg. */
  referencePowerWkg: number;
  /**
   * Allometric exponent b in P = P_ref * (m / m_ref)^b. b = 1 gives every
   * archetype the same W/kg; b = 0 gives every archetype the same watts.
   */
  powerMassExponent: number;
  /** CdA of a rider at the peloton's mean height and mass, in m^2. */
  referenceCda: number;
  lockPower: boolean;
  lockCda: boolean;
  lockMass: boolean;
  bikeMassKg: number;
  crr: number;
}

export const DEFAULT_ARCHETYPE_SETTINGS: ArchetypeSettings = {
  referencePowerWkg: 5.5,
  powerMassExponent: 0.75,
  referenceCda: 0.3,
  lockPower: false,
  lockCda: false,
  lockMass: false,
  bikeMassKg: 6.8,
  crr: 0.0032,
};

const GROSS_EFFICIENCY = 0.23;
const DRIVETRAIN_EFFICIENCY_PCT = 97.6;

/**
 * Projected frontal area from height (m) and mass (kg): Heil's prediction
 * equation for the time-trial position (Heil 2001, Eur J Appl Physiol
 * 85:358-366), with the coefficients as given by Faria et al. (2005) and
 * Camara et al. (2012). The original paper is paywalled and not yet read.
 * Only the ratio between archetypes is used, so the absolute scale comes from
 * referenceCda.
 */
export function frontalAreaM2(heightM: number, massKg: number): number {
  return 0.0293 * heightM ** 0.725 * massKg ** 0.425 + 0.0604;
}

export interface ArchetypeRider {
  name: ArchetypeName;
  heightM: number;
  massKg: number;
  mechanicalPowerW: number;
  powerWkg: number;
  cda: number;
  /** Watts per m^2 of drag area: what sets speed on flat roads. */
  powerPerCda: number;
}

export interface PelotonReference {
  heightM: number;
  massKg: number;
}

export function buildArchetypeRiders(
  clusters: ArchetypeCluster[],
  reference: PelotonReference,
  settings: ArchetypeSettings,
): ArchetypeRider[] {
  const referencePowerW = settings.referencePowerWkg * reference.massKg;
  const referenceArea = frontalAreaM2(reference.heightM, reference.massKg);

  return clusters.map((cluster) => {
    const massKg = settings.lockMass ? reference.massKg : cluster.massKg;
    const mechanicalPowerW = settings.lockPower
      ? referencePowerW
      : referencePowerW * (massKg / reference.massKg) ** settings.powerMassExponent;
    const cda = settings.lockCda
      ? settings.referenceCda
      : settings.referenceCda * (frontalAreaM2(cluster.heightM, massKg) / referenceArea);
    return {
      name: cluster.name,
      heightM: cluster.heightM,
      massKg,
      mechanicalPowerW,
      powerWkg: mechanicalPowerW / massKg,
      cda,
      powerPerCda: mechanicalPowerW / cda,
    };
  });
}

export function toRiderConfig(rider: ArchetypeRider, settings: ArchetypeSettings, airDensityKgM3: number): RiderConfig {
  return {
    physiology: {
      metabolicPowerW: rider.mechanicalPowerW / (GROSS_EFFICIENCY * (DRIVETRAIN_EFFICIENCY_PCT / 100)),
      grossEfficiency: GROSS_EFFICIENCY,
      riderMassKg: rider.massKg,
      bikeMassKg: settings.bikeMassKg,
    },
    aero: {
      cda: rider.cda,
      crr: settings.crr,
      spokeDragFactor: 0.0044,
      drivetrainEfficiencyPct: DRIVETRAIN_EFFICIENCY_PCT,
    },
    conditions: {
      windVelocityMs: 0,
      windDirectionDeg: 0,
      rideDirectionDeg: 0,
      airDensityKgM3,
      gravityMs2: 9.81,
    },
  };
}

export interface StageResult {
  stageId: StageProfile['id'];
  times: { name: ArchetypeName; finishTimeS: number; gapS: number }[];
  fastest: ArchetypeName;
}

export function simulateStage(
  stage: StageProfile,
  riders: ArchetypeRider[],
  settings: ArchetypeSettings,
): StageResult {
  const finishTimes = riders.map((rider) => {
    const config = toRiderConfig(rider, settings, stage.airDensityKgM3);
    // simulateRoute is head-to-head; racing a rider against itself gives that rider's solo time.
    return { name: rider.name, finishTimeS: simulateRoute(config, config, stage.route).rider1.finishTimeS };
  });
  const best = Math.min(...finishTimes.map((t) => t.finishTimeS));
  const times = finishTimes.map((t) => ({ ...t, gapS: t.finishTimeS - best }));
  const fastest = times.find((t) => t.gapS === 0)!.name;
  return { stageId: stage.id, times, fastest };
}
