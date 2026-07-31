import { RouteParseError } from './errors';
import { parseFitRaw } from './fitParser';
import { parseGpxRaw } from './gpxParser';
import { computeDistanceAndGradient } from './routeProcessing';
import { parseTcxRaw } from './tcxParser';
import type { RawTrackPoint, Route } from './types';

type SupportedFormat = 'gpx' | 'tcx' | 'fit';

function detectFormat(fileName: string): SupportedFormat {
  const extension = fileName.toLowerCase().split('.').pop();
  if (extension === 'gpx') return 'gpx';
  if (extension === 'tcx') return 'tcx';
  if (extension === 'fit') return 'fit';
  throw new RouteParseError(
    `Unsupported file type "${extension ?? fileName}". Please upload a .gpx, .tcx, or .fit file.`,
  );
}

function toRoute(rawPoints: RawTrackPoint[], sourceFormat: SupportedFormat): Route {
  const points = computeDistanceAndGradient(rawPoints);
  const totalDistanceM = points.length > 0 ? points[points.length - 1]!.cumulativeDistanceM : 0;
  const hasGps = points.some((point) => point.lat !== null && point.lon !== null);

  return { points, totalDistanceM, sourceFormat, hasGps };
}

/**
 * Dispatches to the right format-specific parser by file extension — not
 * MIME type, which browsers report inconsistently (or not at all) for
 * `.fit`/`.tcx` files picked via a native file input.
 */
export async function parseRouteFile(file: File): Promise<Route> {
  const format = detectFormat(file.name);

  if (format === 'fit') {
    const buffer = await file.arrayBuffer();
    return toRoute(parseFitRaw(buffer), format);
  }

  const text = await file.text();
  const rawPoints = format === 'gpx' ? parseGpxRaw(text) : parseTcxRaw(text);
  return toRoute(rawPoints, format);
}
