import { describe, expect, it } from 'vitest';
import { INDOOR_TRAINER_TCX, OUTDOOR_TCX, TCX_WITH_NO_TRACKPOINTS } from './__fixtures__/tcx.fixtures';
import { RouteParseError } from './errors';
import { parseTcxRaw } from './tcxParser';

describe('parseTcxRaw', () => {
  it('extracts lat/lon/elevation/distance/time from an outdoor TCX file', () => {
    const points = parseTcxRaw(OUTDOOR_TCX);

    expect(points).toHaveLength(2);
    expect(points[0]).toMatchObject({ lat: 45.09, lon: 6.07, elevationM: 720.0, nativeDistanceM: 0 });
    expect(points[0]!.timestamp).toBeInstanceOf(Date);
    expect(points[1]).toMatchObject({ lat: 45.091, lon: 6.071, elevationM: 745.5, nativeDistanceM: 140 });
  });

  it('tolerates missing <Position> (indoor trainer export) with null lat/lon, using DistanceMeters instead', () => {
    const points = parseTcxRaw(INDOOR_TRAINER_TCX);

    expect(points).toHaveLength(2);
    expect(points[0]!.lat).toBeNull();
    expect(points[0]!.lon).toBeNull();
    expect(points[0]!.nativeDistanceM).toBe(0);
    expect(points[1]!.nativeDistanceM).toBe(300);
  });

  it('throws a RouteParseError when the file has no track points at all', () => {
    expect(() => parseTcxRaw(TCX_WITH_NO_TRACKPOINTS)).toThrow(RouteParseError);
  });
});
