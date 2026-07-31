import { describe, expect, it } from 'vitest';
import { buildManualRoute } from './manualRoute';

describe('buildManualRoute', () => {
  it('builds a 2-point route with a zero-distance start and the full climb as the second point', () => {
    const route = buildManualRoute(8.1, 13.8);

    expect(route.points).toHaveLength(2);
    expect(route.points[0]).toMatchObject({ distanceStepM: 0, cumulativeDistanceM: 0, gradientPct: 0 });
    expect(route.points[1]).toMatchObject({ distanceStepM: 13800, cumulativeDistanceM: 13800, gradientPct: 8.1 });
    expect(route.totalDistanceM).toBe(13800);
    expect(route.sourceFormat).toBe('manual');
    expect(route.hasGps).toBe(false);
  });

  it('derives elevation gain from distance and gradient', () => {
    const route = buildManualRoute(10, 1);
    // 1000m at 10% grade => 100m of gain, by the same simple ratio
    // computeDistanceAndGradient uses (elevation delta / distance * 100).
    expect(route.points[1]!.elevationSmoothedM).toBeCloseTo(100, 6);
  });

  it('handles a descent (negative gradient) without producing negative distance', () => {
    const route = buildManualRoute(-5, 2);
    expect(route.points[1]!.gradientPct).toBe(-5);
    expect(route.points[1]!.elevationSmoothedM).toBeCloseTo(-100, 6);
    expect(route.points[1]!.distanceStepM).toBe(2000);
  });
});
