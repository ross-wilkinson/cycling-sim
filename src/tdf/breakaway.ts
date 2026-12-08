import type { Route } from '../parsers/types';
import { ARCHETYPE_ORDER, type ArchetypeName } from './kmeans';
import { BAND_M, speedAt, type BunchModel, type SpeedTable } from './tour';

/**
 * Where on a stage a breakaway pays, and for which type of rider.
 *
 * A break of type T rides alone from an attack point to the finish. Behind it,
 * each type's group chases in the bunch: sheltered at the bunch's speed on
 * roads flatter than the bunch threshold, at its own speed on steeper climbs.
 * The break's lead at any point is its time over the closest chasing group
 * since the attack. Three things decide whether an attack point works:
 *
 * - time gained: the lead at the finish (the margin) must be positive;
 * - remaining terrain: the break must keep at least `keepFraction` of the
 *   biggest lead it held, so a gap built on the flat and lost on a later climb
 *   does not count;
 * - distance to finish: the margin must be worth at least `minSecondsPerKm`
 *   for every km ridden alone, so a long break needs a bigger margin.
 *
 * - a lead under MIN_BREAK_MARGIN_S at the finish does not count.
 *
 * Of the attack points that pass, the one with the biggest margin wins.
 */

/** Resolution of the lead profile and of the attack points. */
export const TRACK_STEP_M = 500;

export interface BreakawayRules {
  /** Share of its biggest lead the break must still hold at the finish (0 to 1). */
  keepFraction: number;
  /** Margin at the finish per km ridden alone (s/km). */
  minSecondsPerKm: number;
}

export const DEFAULT_BREAKAWAY_RULES: BreakawayRules = {
  keepFraction: 0.75,
  minSecondsPerKm: 0.25,
};

/** A modeling choice: a lead under this at the finish is a late attack, not a break. */
export const MIN_BREAK_MARGIN_S = 10;

/** A route cut into TRACK_STEP_M chunks, keeping each 100 m point's band, gradient and length. */
export interface StageTrack {
  /** Distance (km) at each chunk boundary, from the start to the finish. */
  km: Float64Array;
  band: Int32Array;
  gradientPct: Float64Array;
  meters: Float64Array;
  chunk: Int32Array;
}

export function routeTrack(route: Route, stepM = TRACK_STEP_M): StageTrack {
  const { points } = route;
  const total = Math.max(route.totalDistanceM, 1);
  const chunks = Math.max(1, Math.ceil(total / stepM));
  const band: number[] = [];
  const gradientPct: number[] = [];
  const meters: number[] = [];
  const chunk: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    if (p.distanceStepM <= 0) continue;
    band.push(Math.floor((p.elevationSmoothedM + points[i - 1]!.elevationSmoothedM) / 2 / BAND_M));
    gradientPct.push(p.gradientPct);
    meters.push(p.distanceStepM);
    chunk.push(Math.min(chunks - 1, Math.floor(points[i - 1]!.cumulativeDistanceM / stepM)));
  }
  return {
    km: Float64Array.from({ length: chunks + 1 }, (_, k) => Math.min(k * stepM, total) / 1000),
    band: Int32Array.from(band),
    gradientPct: Float64Array.from(gradientPct),
    meters: Float64Array.from(meters),
    chunk: Int32Array.from(chunk),
  };
}

/** Time (s) from the start to each chunk boundary, alone or with the bunch's shelter. */
export function cumulativeTimes(
  track: StageTrack,
  table: SpeedTable,
  bunch?: BunchModel,
): Float64Array {
  const out = new Float64Array(track.km.length);
  for (let k = 0; k < track.meters.length; k++) {
    const gradient = track.gradientPct[k]!;
    const row = (bunch && gradient < bunch.belowGradientPct ? bunch.table : table).get(
      track.band[k]!,
    );
    if (!row) throw new Error('speedTable is missing an altitude band this route uses');
    const at = track.chunk[k]! + 1;
    out[at] = out[at]! + track.meters[k]! / speedAt(row, gradient);
  }
  for (let k = 1; k < out.length; k++) out[k] = out[k]! + out[k - 1]!;
  return out;
}

/** Everything findBreakaway needs for one stage, computed once per Tour and setting. */
export interface BreakawayInputs {
  track: StageTrack;
  alone: Record<ArchetypeName, Float64Array>;
  chase: Record<ArchetypeName, Float64Array>;
}

export interface Breakaway {
  type: ArchetypeName;
  attackKm: number;
  /** Lead at the finish over the closest chasing group (s). */
  marginS: number;
  /** Biggest lead on the way (s). */
  peakS: number;
  secondsPerKm: number;
  /** Lead over the closest chasing group from the attack to the finish. */
  lead: { km: number; s: number }[];
  /** Attack points (km ranges) that also pass the rules for this type: where a break pays. */
  windows: [number, number][];
}

interface Candidate {
  i: number;
  marginS: number;
  peakS: number;
}

/**
 * The best break on one stage, or null when no type gains by riding away.
 * `alone[T]` and `chase[T]` are cumulative times (from cumulativeTimes) for
 * each type's representative rider, alone and in the bunch.
 */
export function findBreakaway(
  track: StageTrack,
  alone: Record<ArchetypeName, Float64Array>,
  chase: Record<ArchetypeName, Float64Array>,
  rules: BreakawayRules,
): Breakaway | null {
  const n = track.km.length - 1;
  const totalKm = track.km[n]!;
  let best: (Candidate & { type: ArchetypeName; windows: [number, number][] }) | null = null;

  for (const type of ARCHETYPE_ORDER) {
    // advantage[C][j]: chaser C's time minus the break's time, both from the start to boundary j.
    const advantage = ARCHETYPE_ORDER.map((c) => chase[c].map((t, j) => t - alone[type][j]!));
    const leadAt = (i: number, j: number) => {
      let m = Infinity;
      for (const a of advantage) m = Math.min(m, a[j]! - a[i]!);
      return m;
    };
    const windows: [number, number][] = [];
    let top: Candidate | null = null;
    for (let i = 0; i < n; i++) {
      const marginS = leadAt(i, n);
      const km = totalKm - track.km[i]!;
      if (marginS < MIN_BREAK_MARGIN_S || marginS / km < rules.minSecondsPerKm) continue;
      // Stop scanning as soon as the lead has been bigger than the margin allows.
      const limitS = rules.keepFraction > 0 ? marginS / rules.keepFraction : Infinity;
      let peakS = marginS;
      for (let j = i + 1; j < n && peakS <= limitS; j++) peakS = Math.max(peakS, leadAt(i, j));
      if (peakS > limitS) continue;
      const last = windows.at(-1);
      if (last && Math.abs(last[1] - track.km[i - 1]!) < 1e-9) last[1] = track.km[i]!;
      else windows.push([track.km[i]!, track.km[i]!]);
      if (!top || marginS > top.marginS) top = { i, marginS, peakS };
    }
    if (top && (!best || top.marginS > best.marginS)) best = { ...top, type, windows };
  }
  if (!best) return null;

  const { i, type } = best;
  const lead: { km: number; s: number }[] = [];
  for (let j = i; j <= n; j++) {
    let s = Infinity;
    for (const c of ARCHETYPE_ORDER)
      s = Math.min(s, chase[c][j]! - chase[c][i]! - (alone[type][j]! - alone[type][i]!));
    lead.push({ km: track.km[j]!, s: j === i ? 0 : s });
  }
  return {
    type,
    attackKm: track.km[i]!,
    marginS: best.marginS,
    peakS: best.peakS,
    secondsPerKm: best.marginS / (totalKm - track.km[i]!),
    lead,
    windows: best.windows,
  };
}

/** Breakaways for every stage under one set of rules; cheap enough to rerun on every slider move. */
export function findBreakaways(
  inputs: (BreakawayInputs | null)[],
  rules: BreakawayRules,
): (Breakaway | null)[] {
  return inputs.map((x) => (x ? findBreakaway(x.track, x.alone, x.chase, rules) : null));
}
