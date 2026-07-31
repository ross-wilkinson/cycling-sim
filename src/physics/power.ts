import type { EnvironmentParams, PowerComponents, RiderPhysicalParams, RiderPhysiologyParams } from './types';

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Power dissipated to aerodynamic drag. The wind vector's component along
 * the direction of travel (`tangentialWindMs`) adds to or subtracts from
 * ground speed depending on the angle between wind and ride direction —
 * a 0° difference is a pure headwind, 180° a pure tailwind.
 */
export function aerodynamicPower(v: number, env: EnvironmentParams, rider: RiderPhysicalParams): number {
  const tangentialWindMs = env.windVelocityMs * Math.cos(deg2rad(env.rideDirectionDeg - env.windDirectionDeg));
  return 0.5 * env.airDensityKgM3 * (rider.cda + rider.spokeDragFactor) * (v + tangentialWindMs) ** 2 * v;
}

/** Power dissipated to tire/road rolling resistance. */
export function rollingResistancePower(v: number, env: EnvironmentParams, rider: RiderPhysicalParams): number {
  const slopeAngle = Math.atan(env.slopePct / 100);
  return v * Math.cos(slopeAngle) * rider.crr * ((rider.riderMassKg + rider.bikeMassKg) * env.gravityMs2);
}

/** Power dissipated to wheel-bearing friction. Independent of rider/environment params. */
export function wheelBearingFrictionPower(v: number): number {
  return (v * (91 + 8.7 * v)) / 1000;
}

/**
 * Power associated with changing potential energy on a slope. Positive
 * while climbing (the rider must supply this power); negative while
 * descending (gravity assists, reducing the power the rider must supply).
 */
export function potentialEnergyPower(v: number, env: EnvironmentParams, rider: RiderPhysicalParams): number {
  const slopeAngle = Math.atan(env.slopePct / 100);
  return v * (rider.riderMassKg + rider.bikeMassKg) * env.gravityMs2 * Math.sin(slopeAngle);
}

/**
 * Full power breakdown at a given ground velocity `v`. This is the one
 * function all four resistance terms and the drivetrain-loss markup are
 * computed through — solver.ts and simulate.ts both go through this rather
 * than re-summing components themselves, so the composition can't drift.
 */
export function powerComponents(v: number, env: EnvironmentParams, rider: RiderPhysicalParams): PowerComponents {
  const aeroW = aerodynamicPower(v, env, rider);
  const rollingResistanceW = rollingResistancePower(v, env, rider);
  const wheelBearingW = wheelBearingFrictionPower(v);
  const potentialEnergyW = potentialEnergyPower(v, env, rider);
  const netMechanicalW = aeroW + rollingResistanceW + wheelBearingW + potentialEnergyW;
  const totalW = netMechanicalW / (rider.drivetrainEfficiencyPct / 100);
  const drivetrainLossW = totalW - netMechanicalW;

  return { aeroW, rollingResistanceW, wheelBearingW, potentialEnergyW, netMechanicalW, totalW, drivetrainLossW };
}

/** Total mechanical power the rider's legs must produce at the crank to sustain ground velocity `v`. */
export function totalPower(v: number, env: EnvironmentParams, rider: RiderPhysicalParams): number {
  return powerComponents(v, env, rider).totalW;
}

/** Mechanical power produced at the crank, from metabolic power and gross efficiency. */
export function crankPower(physiology: RiderPhysiologyParams): number {
  return physiology.metabolicPowerW * physiology.grossEfficiency;
}

/** Mechanical power delivered to the rear wheel, after drivetrain losses. This is the target `solveGroundVelocity` solves for. */
export function mechanicalPowerOutput(physiology: RiderPhysiologyParams, rider: RiderPhysicalParams): number {
  return crankPower(physiology) * (rider.drivetrainEfficiencyPct / 100);
}
