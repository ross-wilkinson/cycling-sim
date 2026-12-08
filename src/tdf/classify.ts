import { simulateRoute } from '../physics/simulate';
import { buildRider, toRiderConfig, type ArchetypeSettings, type PelotonReference } from './archetypeModel';
import { ARCHETYPE_ORDER, type ArchetypeName } from './kmeans';
import { STYLIZED_STAGES } from './stages';

export interface BodyRider {
  id: string;
  heightM: number;
  massKg: number;
}

export interface Classification {
  /** rider id -> type */
  type: Map<string, ArchetypeName>;
  /** Each rider's time on the summit and flat test stages, as % slower (+) or faster (-) than the peloton median. */
  climbPct: Map<string, number>;
  flatPct: Map<string, number>;
  centroids: Record<ArchetypeName, { climbPct: number; flatPct: number; count: number }>;
}

const SUMMIT = STYLIZED_STAGES.find((s) => s.id === 'summit')!;
const FLAT = STYLIZED_STAGES.find((s) => s.id === 'flat')!;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

function soloTimeS(rider: BodyRider, reference: PelotonReference, settings: ArchetypeSettings, stage: typeof SUMMIT): number {
  const config = toRiderConfig(buildRider('Climber', rider.heightM, rider.massKg, reference, settings), settings, stage.airDensityKgM3);
  return simulateRoute(config, config, stage.route).rider1.finishTimeS;
}

/**
 * Sorts riders into climbers, all-rounders and rouleurs by what their body
 * does on the road, not by height and mass directly.
 *
 * Each rider rides two test stages alone at the same relative effort: the
 * 13.8 km summit finish and the 40 km flat. Their times, as % from the
 * peloton median, are the two axes, and k-means (k = 3) splits them. Both
 * axes are in the same unit, so neither is rescaled. On a climb, time follows
 * W/kg, so mass dominates. On the flat it follows watts per unit of drag, so
 * a tall, light rider loses on both counts there and lands with the climbers.
 */
export function classifyBySuitability(
  riders: BodyRider[],
  reference: PelotonReference,
  settings: ArchetypeSettings,
  maxIterations = 100,
): Classification {
  if (riders.length < 3) throw new Error('classifyBySuitability needs at least 3 riders');
  const climb = riders.map((r) => soloTimeS(r, reference, settings, SUMMIT));
  const flat = riders.map((r) => soloTimeS(r, reference, settings, FLAT));
  const mc = median(climb);
  const mf = median(flat);
  const points = riders.map((_, i) => [((climb[i]! - mc) / mc) * 100, ((flat[i]! - mf) / mf) * 100] as [number, number]);

  // Deterministic start: riders at 1/6, 1/2 and 5/6 of the way through the climbing ranking.
  const byClimb = points.map((_, i) => i).sort((a, b) => points[a]![0] - points[b]![0]);
  let centroids = [1 / 6, 1 / 2, 5 / 6].map((q) => [...points[byClimb[Math.floor(q * (riders.length - 1))]!]!] as [number, number]);
  let labels = new Array<number>(riders.length).fill(0);
  for (let iter = 0; iter < maxIterations; iter++) {
    const next = points.map((p) => {
      let best = 0;
      let bestD = Infinity;
      centroids.forEach((c, k) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      });
      return best;
    });
    const updated = centroids.map((c, k) => {
      const members = points.filter((_, i) => next[i] === k);
      if (members.length === 0) return c;
      return [members.reduce((s, p) => s + p[0], 0) / members.length, members.reduce((s, p) => s + p[1], 0) / members.length] as [
        number,
        number,
      ];
    });
    const stable = next.every((l, i) => l === labels[i]);
    labels = next;
    centroids = updated;
    if (stable && iter > 0) break;
  }

  // Name clusters by climbing: fastest uphill = Climber, slowest = Rouleur.
  const order = centroids.map((_, k) => k).sort((a, b) => centroids[a]![0] - centroids[b]![0]);
  const nameOf = new Map(order.map((k, rank) => [k, ARCHETYPE_ORDER[rank]!]));
  const type = new Map<string, ArchetypeName>();
  const climbPct = new Map<string, number>();
  const flatPct = new Map<string, number>();
  riders.forEach((r, i) => {
    type.set(r.id, nameOf.get(labels[i]!)!);
    climbPct.set(r.id, points[i]![0]);
    flatPct.set(r.id, points[i]![1]);
  });
  const centroidsByName = Object.fromEntries(
    order.map((k, rank) => [
      ARCHETYPE_ORDER[rank]!,
      { climbPct: centroids[k]![0], flatPct: centroids[k]![1], count: labels.filter((l) => l === k).length },
    ]),
  ) as Classification['centroids'];
  return { type, climbPct, flatPct, centroids: centroidsByName };
}
