import { describe, expect, it } from 'vitest';
import type { Route, RoutePoint } from '../parsers/types';
import { findBreakaway, routeTrack, cumulativeTimes, type BreakawayRules } from './breakaway';
import { ARCHETYPE_ORDER, type ArchetypeName } from './kmeans';
import type { BunchModel, SpeedTable } from './tour';

/** A route from (length m, gradient %) legs, every 100 m. */
function route(legs: [number, number][]): Route {
  const points: RoutePoint[] = [
    {
      lat: null,
      lon: null,
      elevationM: 0,
      elevationSmoothedM: 0,
      distanceStepM: 0,
      cumulativeDistanceM: 0,
      gradientPct: 0,
    },
  ];
  let d = 0;
  let e = 0;
  for (const [len, g] of legs)
    for (let x = 0; x < len; x += 100) {
      d += 100;
      e += g;
      points.push({
        lat: null,
        lon: null,
        elevationM: e,
        elevationSmoothedM: e,
        distanceStepM: 100,
        cumulativeDistanceM: d,
        gradientPct: g,
      });
    }
  return { points, totalDistanceM: d, sourceFormat: 'manual', hasGps: false };
}

/** A speed table with one speed on the flat (below 4%) and another on climbs, in every band used. */
function table(flatMs: number, climbMs: number): SpeedTable {
  const row = Float64Array.from({ length: 201 }, (_, i) => (-25 + i * 0.25 < 4 ? flatMs : climbMs));
  return new Map(Array.from({ length: 40 }, (_, b) => [b, row]));
}

const tables: Record<ArchetypeName, SpeedTable> = {
  Climber: table(11.8, 6.0),
  'All-Rounder': table(12.0, 5.6),
  Rouleur: table(12.2, 5.0),
};
const bunch: BunchModel = { table: table(12.0, 5.6), belowGradientPct: 4 };
const rules: BreakawayRules = { keepFraction: 0.75, minSecondsPerKm: 0.1 };

function run(legs: [number, number][], r = rules) {
  const track = routeTrack(route(legs));
  const per = (b?: BunchModel) =>
    Object.fromEntries(
      ARCHETYPE_ORDER.map((n) => [n, cumulativeTimes(track, tables[n], b)]),
    ) as Record<ArchetypeName, Float64Array>;
  return findBreakaway(track, per(), per(bunch), r);
}

describe('findBreakaway', () => {
  it('sends rouleurs from the start on a flat stage', () => {
    const b = run([[150_000, 0]])!;
    expect(b.type).toBe('Rouleur');
    expect(b.attackKm).toBe(0);
    // 150 km at 12.2 instead of 12.0 m/s.
    expect(b.marginS).toBeCloseTo(150_000 / 12 - 150_000 / 12.2, 0);
    expect(b.marginS / b.peakS).toBeCloseTo(1, 5);
  });

  it('holds rouleurs back until after a climb that would take their lead away', () => {
    const b = run([
      [100_000, 0],
      [10_000, 7],
      [40_000, 0],
    ])!;
    expect(b.type).toBe('Rouleur');
    // Going before the climb gains ~164 s on the flat but loses ~333 s on it.
    expect(b.attackKm).toBeGreaterThanOrEqual(110);
  });

  it('finds no break on a summit finish', () => {
    expect(
      run([
        [100_000, 0],
        [15_000, 8],
      ]),
    ).toBeNull();
  });

  it('demands more per km when the rules are stricter', () => {
    expect(run([[150_000, 0]], { keepFraction: 0.75, minSecondsPerKm: 2 })).toBeNull();
  });
});
