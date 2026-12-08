import type { PelotonRider } from './peloton';

export type ArchetypeName = 'Climber' | 'All-Rounder' | 'Rouleur';

/** Lightest centroid first: climbers, then all-rounders, then rouleurs/sprinters. */
export const ARCHETYPE_ORDER: ArchetypeName[] = ['Climber', 'All-Rounder', 'Rouleur'];

export interface ArchetypeCluster {
  name: ArchetypeName;
  heightM: number;
  massKg: number;
  riderIds: number[];
}

export interface ClusteringResult {
  clusters: ArchetypeCluster[];
  /** riderId -> archetype name */
  assignment: Map<number, ArchetypeName>;
  iterations: number;
}

type Point = [number, number];

function mean(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function sd(values: number[], m: number): number {
  return Math.sqrt(values.reduce((sum, v) => sum + (v - m) ** 2, 0) / values.length) || 1;
}

function distanceSq(a: Point, b: Point): number {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
}

/**
 * Deterministic k-means (k = 3) on z-scored height and mass.
 *
 * Height and mass are z-scored first so a centimeter and a kilogram don't get
 * arbitrary relative weight. Centroids start at the riders ranked 1/6, 1/2 and
 * 5/6 of the way through the peloton by mass, so the same peloton always gives
 * the same clusters (no random restarts). Clusters are named by centroid mass.
 */
export function clusterPeloton(riders: PelotonRider[], maxIterations = 100): ClusteringResult {
  if (riders.length < 3) throw new Error('clusterPeloton needs at least 3 riders');

  const heights = riders.map((r) => r.heightM);
  const masses = riders.map((r) => r.massKg);
  const hMean = mean(heights);
  const mMean = mean(masses);
  const hSd = sd(heights, hMean);
  const mSd = sd(masses, mMean);
  const points: Point[] = riders.map((r) => [(r.heightM - hMean) / hSd, (r.massKg - mMean) / mSd]);

  const byMass = points.map((_, i) => i).sort((a, b) => masses[a]! - masses[b]!);
  let centroids: Point[] = [1 / 6, 1 / 2, 5 / 6].map((q) => {
    const p = points[byMass[Math.floor(q * (riders.length - 1))]!]!;
    return [p[0], p[1]];
  });

  let labels = new Array<number>(points.length).fill(-1);
  let iterations = 0;
  for (; iterations < maxIterations; iterations++) {
    const next = points.map((p) => {
      let best = 0;
      for (let k = 1; k < centroids.length; k++) {
        if (distanceSq(p, centroids[k]!) < distanceSq(p, centroids[best]!)) best = k;
      }
      return best;
    });
    const changed = next.some((label, i) => label !== labels[i]);
    labels = next;
    if (!changed) break;
    centroids = centroids.map((c, k) => {
      const members = points.filter((_, i) => labels[i] === k);
      return members.length ? [mean(members.map((p) => p[0])), mean(members.map((p) => p[1]))] : c;
    });
  }

  const raw = centroids.map((_, k) => {
    const ids = riders.filter((_, i) => labels[i] === k);
    return {
      heightM: ids.length ? mean(ids.map((r) => r.heightM)) : hMean,
      massKg: ids.length ? mean(ids.map((r) => r.massKg)) : mMean,
      riderIds: ids.map((r) => r.id),
    };
  });
  raw.sort((a, b) => a.massKg - b.massKg);

  const clusters: ArchetypeCluster[] = raw.map((c, i) => ({ ...c, name: ARCHETYPE_ORDER[i]! }));
  const assignment = new Map<number, ArchetypeName>();
  for (const c of clusters) for (const id of c.riderIds) assignment.set(id, c.name);

  return { clusters, assignment, iterations };
}
