import { describe, expect, it } from 'vitest';
import { buildFitFixture } from './__fixtures__/buildFitFixture';
import { RouteParseError } from './errors';
import { parseFitRaw } from './fitParser';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

describe('parseFitRaw', () => {
  it('decodes lat/lon/elevation/distance/timestamp from an outdoor FIT file', () => {
    const fixture = buildFitFixture([
      { lat: 45.09, lon: 6.07, elevationM: 720, distanceM: 0, timestamp: new Date('2025-07-01T08:00:00Z') },
      { lat: 45.091, lon: 6.071, elevationM: 745.5, distanceM: 140, timestamp: new Date('2025-07-01T08:01:30Z') },
      { lat: 45.092, lon: 6.072, elevationM: 771.2, distanceM: 290, timestamp: new Date('2025-07-01T08:03:00Z') },
    ]);

    const points = parseFitRaw(toArrayBuffer(fixture));

    expect(points).toHaveLength(3);
    // Semicircle round-tripping loses a little precision — tolerate ~1e-4 degrees (~1cm).
    expect(points[0]!.lat).toBeCloseTo(45.09, 4);
    expect(points[0]!.lon).toBeCloseTo(6.07, 4);
    expect(points[0]!.elevationM).toBeCloseTo(720, 1);
    expect(points[0]!.nativeDistanceM).toBeCloseTo(0, 1);
    expect(points[0]!.timestamp).toBeInstanceOf(Date);
    expect(points[2]!.elevationM).toBeCloseTo(771.2, 1);
  });

  it('falls back to null lat/lon for an indoor-trainer FIT file (no position fields)', () => {
    const fixture = buildFitFixture([
      { elevationM: 50, distanceM: 0, timestamp: new Date('2025-07-01T08:00:00Z') },
      { elevationM: 50, distanceM: 300, timestamp: new Date('2025-07-01T08:01:00Z') },
    ]);

    const points = parseFitRaw(toArrayBuffer(fixture));

    expect(points).toHaveLength(2);
    expect(points[0]!.lat).toBeNull();
    expect(points[0]!.lon).toBeNull();
    expect(points[1]!.nativeDistanceM).toBeCloseTo(300, 1);
  });

  it('throws a RouteParseError for a buffer that is not a FIT file', () => {
    const notFit = new TextEncoder().encode('this is not a fit file');
    expect(() => parseFitRaw(toArrayBuffer(notFit))).toThrow(RouteParseError);
  });
});
