import { RouteParseError } from './errors';
import type { RawTrackPoint } from './types';

/**
 * Extracts raw track points from GPX XML text. GPX track points
 * (`<trkpt lat lon><ele>...</ele></trkpt>`) are usually namespaced, but not
 * always — falls back to a non-namespaced query, mirroring the source R
 * app's `xml2` fallback (`if (length(trkpts) == 0) trkpts <- ...`).
 */
export function parseGpxRaw(text: string): RawTrackPoint[] {
  const doc = new DOMParser().parseFromString(text, 'application/xml');

  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new RouteParseError('This file is not valid GPX/XML.');
  }

  let trkpts = doc.getElementsByTagNameNS('*', 'trkpt');
  if (trkpts.length === 0) {
    trkpts = doc.getElementsByTagName('trkpt');
  }

  if (trkpts.length === 0) {
    throw new RouteParseError('No track points (<trkpt>) found in this GPX file.');
  }

  const points: RawTrackPoint[] = [];
  for (const trkpt of Array.from(trkpts)) {
    const latAttr = trkpt.getAttribute('lat');
    const lonAttr = trkpt.getAttribute('lon');
    const lat = latAttr !== null ? Number(latAttr) : null;
    const lon = lonAttr !== null ? Number(lonAttr) : null;

    let eleNodes = trkpt.getElementsByTagNameNS('*', 'ele');
    if (eleNodes.length === 0) {
      eleNodes = trkpt.getElementsByTagName('ele');
    }
    const elevationM = eleNodes.length > 0 ? Number(eleNodes[0]!.textContent) : null;

    let timeNodes = trkpt.getElementsByTagNameNS('*', 'time');
    if (timeNodes.length === 0) {
      timeNodes = trkpt.getElementsByTagName('time');
    }
    const timestamp = timeNodes.length > 0 && timeNodes[0]!.textContent ? new Date(timeNodes[0]!.textContent) : undefined;

    points.push({
      lat: lat !== null && !Number.isNaN(lat) ? lat : null,
      lon: lon !== null && !Number.isNaN(lon) ? lon : null,
      elevationM: elevationM !== null && !Number.isNaN(elevationM) ? elevationM : null,
      timestamp,
    });
  }

  return points;
}
