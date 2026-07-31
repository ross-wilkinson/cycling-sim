import { RouteParseError } from './errors';
import type { RawTrackPoint } from './types';

function firstChildText(el: Element, tagName: string): string | null {
  let nodes = el.getElementsByTagNameNS('*', tagName);
  if (nodes.length === 0) {
    nodes = el.getElementsByTagName(tagName);
  }
  return nodes.length > 0 ? nodes[0]!.textContent : null;
}

/**
 * Extracts raw track points from TCX (Garmin Training Center) XML text.
 * Indoor-trainer TCX exports frequently omit `<Position>` entirely (no
 * GPS fix) — those points come back with `lat`/`lon: null` and rely on
 * `<DistanceMeters>` as `nativeDistanceM`, which routeProcessing.ts falls
 * back to.
 */
export function parseTcxRaw(text: string): RawTrackPoint[] {
  const doc = new DOMParser().parseFromString(text, 'application/xml');

  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new RouteParseError('This file is not valid TCX/XML.');
  }

  let trackpoints = doc.getElementsByTagNameNS('*', 'Trackpoint');
  if (trackpoints.length === 0) {
    trackpoints = doc.getElementsByTagName('Trackpoint');
  }

  if (trackpoints.length === 0) {
    throw new RouteParseError('No track points (<Trackpoint>) found in this TCX file.');
  }

  const points: RawTrackPoint[] = [];
  for (const trackpoint of Array.from(trackpoints)) {
    let positionNodes = trackpoint.getElementsByTagNameNS('*', 'Position');
    if (positionNodes.length === 0) {
      positionNodes = trackpoint.getElementsByTagName('Position');
    }
    const position = positionNodes.length > 0 ? positionNodes[0]! : null;

    const latText = position ? firstChildText(position, 'LatitudeDegrees') : null;
    const lonText = position ? firstChildText(position, 'LongitudeDegrees') : null;
    const lat = latText !== null ? Number(latText) : null;
    const lon = lonText !== null ? Number(lonText) : null;

    const eleText = firstChildText(trackpoint, 'AltitudeMeters');
    const elevationM = eleText !== null ? Number(eleText) : null;

    const distText = firstChildText(trackpoint, 'DistanceMeters');
    const nativeDistanceM = distText !== null ? Number(distText) : undefined;

    const timeText = firstChildText(trackpoint, 'Time');
    const timestamp = timeText ? new Date(timeText) : undefined;

    points.push({
      lat: lat !== null && !Number.isNaN(lat) ? lat : null,
      lon: lon !== null && !Number.isNaN(lon) ? lon : null,
      elevationM: elevationM !== null && !Number.isNaN(elevationM) ? elevationM : null,
      nativeDistanceM: nativeDistanceM !== undefined && !Number.isNaN(nativeDistanceM) ? nativeDistanceM : undefined,
      timestamp,
    });
  }

  return points;
}
