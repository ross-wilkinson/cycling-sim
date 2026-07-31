/**
 * A rider's mechanical/physical characteristics. Independent of any
 * particular ride or environment — the same RiderPhysicalParams feeds both
 * the static comparison mode and a route head-to-head simulation.
 */
export interface RiderPhysicalParams {
  riderMassKg: number;
  bikeMassKg: number;
  cda: number;
  crr: number;
  spokeDragFactor: number;
  drivetrainEfficiencyPct: number;
}

/** A rider's physiological inputs: what drives mechanical power output. */
export interface RiderPhysiologyParams {
  metabolicPowerW: number;
  grossEfficiency: number;
}

/**
 * Conditions the ride happens under. For a route simulation, slope changes
 * per point; wind/ride direction are held constant for the whole route (see
 * HOWTO.md Milestone 4 for why per-segment bearing isn't wired up yet).
 */
export interface EnvironmentParams {
  slopePct: number;
  windVelocityMs: number;
  windDirectionDeg: number;
  rideDirectionDeg: number;
  airDensityKgM3: number;
  gravityMs2: number;
}

/** Full breakdown of mechanical power demand at a given ground velocity. */
export interface PowerComponents {
  aeroW: number;
  rollingResistanceW: number;
  wheelBearingW: number;
  /** Signed: negative while descending (gravity assists rather than opposes). */
  potentialEnergyW: number;
  /** Sum of the four components above, before the drivetrain-loss markup. */
  netMechanicalW: number;
  /** netMechanicalW / (drivetrainEfficiencyPct / 100) — what the rider must produce at the crank. */
  totalW: number;
  drivetrainLossW: number;
}
