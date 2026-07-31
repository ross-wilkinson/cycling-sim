import { Decoder, Stream } from '@garmin/fitsdk';
import { RouteParseError } from './errors';
import type { RawTrackPoint } from './types';

// positionLat/positionLong decode as raw FIT "semicircles" (int32 range maps
// to +/-180°) — the FIT SDK's scale/offset machinery doesn't cover this
// conversion (it's a unit conversion, not a scale/offset pair), so it's done
// here explicitly. See HOWTO.md Milestone 4 for why @garmin/fitsdk was
// chosen over hand-rolling a binary decoder or the smaller `fit-file-parser`.
const SEMICIRCLE_TO_DEGREES = 180 / 2 ** 31;

/**
 * Extracts raw track points from a FIT file's `record` messages. Indoor
 * trainer FIT files typically have no `positionLat`/`positionLong` (no GPS
 * fix) — those points come back with `lat`/`lon: null` and rely on the
 * FIT `distance` field as `nativeDistanceM`, which routeProcessing.ts falls
 * back to.
 */
export function parseFitRaw(buffer: ArrayBuffer): RawTrackPoint[] {
  const stream = Stream.fromArrayBuffer(buffer);

  if (!Decoder.isFIT(stream)) {
    throw new RouteParseError('This file is not a valid FIT file.');
  }

  const decoder = new Decoder(stream);
  const { messages, errors } = decoder.read();

  if (errors.length > 0) {
    throw new RouteParseError(`This FIT file could not be decoded: ${errors[0]!.message}`);
  }

  const recordMesgs = messages.recordMesgs ?? [];
  if (recordMesgs.length === 0) {
    throw new RouteParseError('No record messages found in this FIT file.');
  }

  return recordMesgs.map((record) => {
    const lat = typeof record.positionLat === 'number' ? record.positionLat * SEMICIRCLE_TO_DEGREES : null;
    const lon = typeof record.positionLong === 'number' ? record.positionLong * SEMICIRCLE_TO_DEGREES : null;

    return {
      lat,
      lon,
      elevationM: typeof record.altitude === 'number' ? record.altitude : null,
      nativeDistanceM: typeof record.distance === 'number' ? record.distance : undefined,
      timestamp: record.timestamp instanceof Date ? record.timestamp : undefined,
    };
  });
}
