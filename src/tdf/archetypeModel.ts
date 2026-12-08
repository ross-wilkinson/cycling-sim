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
 * Projected frontal area from height (m) and mass (kg): a scaled Du Bois body
 * surface area plus a constant, 0.0293 H^0.725 M^0.425 + 0.0604.
 *
 * Source check, 2026-12-08: this is NOT in Heil 2001 (Eur J Appl Physiol
 * 85:358-366), which was read in full. Heil's height-and-mass equation is his
 * model 2, Ap = 0.00653 STA^0.183 TA^0.099 mb^0.493 h^1.163. Faria et al.
 * (2005) and Camara et al. (2012) quote the form used here; it probably comes
 * from Bassett et al. 1999 (Med Sci Sports Exerc 31:1665-1676), which is
 * paywalled and not yet read. For a 1.86 m, 62 kg rider the two equations give
 * the same ratio to the average rider (0.982), so the choice barely moves the
 * results. Only the ratio between riders is used, so the absolute scale comes
 * from referenceCda.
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

/** One rider's power and drag from height and mass, under the current settings and locks. */
export function buildRider(
  name: ArchetypeName,
  heightM: number,
  bodyMassKg: number,
  reference: PelotonReference,
  settings: ArchetypeSettings,
): ArchetypeRider {
  const referencePowerW = settings.referencePowerWkg * reference.massKg;
  const massKg = settings.lockMass ? reference.massKg : bodyMassKg;
  const mechanicalPowerW = settings.lockPower
    ? referencePowerW
    : referencePowerW * (massKg / reference.massKg) ** settings.powerMassExponent;
  const cda = settings.lockCda
    ? settings.referenceCda
    : settings.referenceCda * (frontalAreaM2(heightM, massKg) / frontalAreaM2(reference.heightM, reference.massKg));
  return { name, heightM, massKg, mechanicalPowerW, powerWkg: mechanicalPowerW / massKg, cda, powerPerCda: mechanicalPowerW / cda };
}

export function buildArchetypeRiders(
  clusters: ArchetypeCluster[],
  reference: PelotonReference,
  settings: ArchetypeSettings,
): ArchetypeRider[] {
  return clusters.map((cluster) => buildRider(cluster.name, cluster.heightM, cluster.massKg, reference, settings));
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
