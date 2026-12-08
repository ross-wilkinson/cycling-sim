/**
 * A synthetic Tour de France peloton: heights and body masses drawn from a
 * correlated bivariate normal distribution.
 *
 * PROVISIONAL PARAMETERS: the means, SDs and correlation below are
 * placeholders chosen to look like a modern Grand Tour start list. They have
 * not yet been fitted to a published roster. Replace them with values fitted
 * to real start-list data (and cite the source) before any claim about the
 * peloton goes live.
 */
export interface PelotonDistribution {
  heightMeanM: number;
  heightSdM: number;
  massMeanKg: number;
  massSdKg: number;
  /** Pearson correlation between height and mass. */
  correlation: number;
}

export const PROVISIONAL_PELOTON: PelotonDistribution = {
  heightMeanM: 1.8,
  heightSdM: 0.065,
  massMeanKg: 68.5,
  massSdKg: 6.5,
  correlation: 0.75,
};

/** 22 teams of 8 riders: the Tour's start-list size since 2018. */
export const TOUR_START_LIST_SIZE = 176;

/** Hard limits so a tail draw never produces an implausible rider. */
const HEIGHT_LIMITS_M: [number, number] = [1.6, 2.0];
const MASS_LIMITS_KG: [number, number] = [52, 90];

export interface PelotonRider {
  id: number;
  heightM: number;
  massKg: number;
}

/** Mulberry32: a small, fast, seedable PRNG so the same seed always gives the same peloton. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function standardNormalPair(random: () => number): [number, number] {
  // Box-Muller; 1 - u keeps the log argument away from zero.
  const u1 = 1 - random();
  const u2 = random();
  const r = Math.sqrt(-2 * Math.log(u1));
  return [r * Math.cos(2 * Math.PI * u2), r * Math.sin(2 * Math.PI * u2)];
}

function clamp(value: number, [lo, hi]: [number, number]): number {
  return Math.min(hi, Math.max(lo, value));
}

export function samplePeloton(
  seed: number,
  size: number = TOUR_START_LIST_SIZE,
  distribution: PelotonDistribution = PROVISIONAL_PELOTON,
): PelotonRider[] {
  const random = mulberry32(seed);
  const { heightMeanM, heightSdM, massMeanKg, massSdKg, correlation } = distribution;
  const riders: PelotonRider[] = [];
  for (let id = 0; id < size; id++) {
    const [z1, z2] = standardNormalPair(random);
    const zMass = correlation * z1 + Math.sqrt(1 - correlation ** 2) * z2;
    riders.push({
      id,
      heightM: clamp(heightMeanM + heightSdM * z1, HEIGHT_LIMITS_M),
      massKg: clamp(massMeanKg + massSdKg * zMass, MASS_LIMITS_KG),
    });
  }
  return riders;
}
