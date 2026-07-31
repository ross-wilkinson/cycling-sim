import { describe, expect, it } from 'vitest';
import { buildFitFixture } from './__fixtures__/buildFitFixture';
import { NAMESPACED_GPX } from './__fixtures__/gpx.fixtures';
import { OUTDOOR_TCX } from './__fixtures__/tcx.fixtures';
import { RouteParseError } from './errors';
import { parseRouteFile } from './routeParser';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

describe('parseRouteFile — dispatch by extension', () => {
  it('parses a .gpx file via the GPX path', async () => {
    const file = new File([NAMESPACED_GPX], 'alpe-dhuez.gpx', { type: 'application/gpx+xml' });
    const route = await parseRouteFile(file);

    expect(route.sourceFormat).toBe('gpx');
    expect(route.points).toHaveLength(3);
    expect(route.hasGps).toBe(true);
    expect(route.totalDistanceM).toBeGreaterThan(0);
  });

  it('parses a .tcx file via the TCX path', async () => {
    const file = new File([OUTDOOR_TCX], 'ride.tcx', { type: 'application/xml' });
    const route = await parseRouteFile(file);

    expect(route.sourceFormat).toBe('tcx');
    expect(route.points).toHaveLength(2);
    expect(route.hasGps).toBe(true);
  });

  it('parses a .fit file via the FIT path', async () => {
    const fixture = buildFitFixture([
      { lat: 45.09, lon: 6.07, elevationM: 720, distanceM: 0, timestamp: new Date('2025-07-01T08:00:00Z') },
      { lat: 45.091, lon: 6.071, elevationM: 745.5, distanceM: 140, timestamp: new Date('2025-07-01T08:01:30Z') },
    ]);
    const file = new File([toArrayBuffer(fixture)], 'ride.fit', { type: 'application/octet-stream' });
    const route = await parseRouteFile(file);

    expect(route.sourceFormat).toBe('fit');
    expect(route.points).toHaveLength(2);
    expect(route.hasGps).toBe(true);
  });

  it('marks hasGps false for a route with no positioned points (e.g. indoor trainer)', async () => {
    const fixture = buildFitFixture([
      { elevationM: 50, distanceM: 0, timestamp: new Date('2025-07-01T08:00:00Z') },
      { elevationM: 50, distanceM: 300, timestamp: new Date('2025-07-01T08:01:00Z') },
    ]);
    const file = new File([toArrayBuffer(fixture)], 'trainer-session.fit');
    const route = await parseRouteFile(file);

    expect(route.hasGps).toBe(false);
  });

  it('throws a RouteParseError for an unsupported extension', async () => {
    const file = new File(['not a route'], 'notes.txt', { type: 'text/plain' });
    await expect(parseRouteFile(file)).rejects.toThrow(RouteParseError);
  });

  it('dispatches by extension, not MIME type', async () => {
    // Browsers frequently report an empty or generic MIME type for .fit/.tcx
    // picked via a native file input — extension is the only reliable signal.
    const file = new File([NAMESPACED_GPX], 'route.gpx', { type: '' });
    const route = await parseRouteFile(file);
    expect(route.sourceFormat).toBe('gpx');
  });
});
