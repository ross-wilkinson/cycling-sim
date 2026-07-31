import { describe, expect, it } from 'vitest';
import {
  GPX_MISSING_ELEVATION,
  GPX_WITH_NO_TRACKPOINTS,
  NAMESPACED_GPX,
  NON_NAMESPACED_GPX,
  NOT_XML_AT_ALL,
} from './__fixtures__/gpx.fixtures';
import { RouteParseError } from './errors';
import { parseGpxRaw } from './gpxParser';

describe('parseGpxRaw', () => {
  it('extracts lat/lon/elevation/time from a namespaced GPX file', () => {
    const points = parseGpxRaw(NAMESPACED_GPX);

    expect(points).toHaveLength(3);
    expect(points[0]).toMatchObject({ lat: 45.09, lon: 6.07, elevationM: 720.0 });
    expect(points[0]!.timestamp).toBeInstanceOf(Date);
    expect(points[2]).toMatchObject({ lat: 45.092, lon: 6.072, elevationM: 771.2 });
  });

  it('falls back to a non-namespaced query when there is no default GPX namespace', () => {
    const points = parseGpxRaw(NON_NAMESPACED_GPX);

    expect(points).toHaveLength(2);
    expect(points[0]).toMatchObject({ lat: 45.09, lon: 6.07, elevationM: 720.0 });
  });

  it('sets elevationM to null when a trackpoint has no <ele>, rather than throwing', () => {
    const points = parseGpxRaw(GPX_MISSING_ELEVATION);

    expect(points).toHaveLength(2);
    expect(points[0]!.elevationM).toBeNull();
    expect(points[1]!.elevationM).toBe(745.5);
  });

  it('throws a RouteParseError when the file has no track points at all', () => {
    expect(() => parseGpxRaw(GPX_WITH_NO_TRACKPOINTS)).toThrow(RouteParseError);
  });

  it('throws a RouteParseError for a file that is not XML', () => {
    expect(() => parseGpxRaw(NOT_XML_AT_ALL)).toThrow(RouteParseError);
  });
});
