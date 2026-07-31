import { Encoder } from '@garmin/fitsdk';
import type { Encodable, FileIdMesg, RecordMesg } from '@garmin/fitsdk';

// Mirrors fitParser.ts's inverse conversion.
function degreesToSemicircles(deg: number): number {
  return Math.round(deg * (2 ** 31 / 180));
}

export interface FitFixturePoint {
  lat?: number;
  lon?: number;
  elevationM: number;
  distanceM: number;
  timestamp: Date;
}

/**
 * Builds a small, real, valid FIT binary at test time using the same
 * @garmin/fitsdk this project's fitParser.ts decodes with — a genuine FIT
 * fixture without committing an opaque binary blob to the repo.
 */
export function buildFitFixture(points: FitFixturePoint[]): Uint8Array {
  const encoder = new Encoder();

  // Assigned to typed variables (rather than passed as inline object
  // literals) so TypeScript's excess-property check compares against
  // FileIdMesg/RecordMesg, not the Encoder's intentionally-loose base
  // `Encodable<Mesg>` parameter type.
  const fileIdMesg: Encodable<FileIdMesg> = {
    mesgNum: 0, // file_id — must be first message in the file.
    type: 4, // activity
    manufacturer: 1, // garmin
    product: 0,
    timeCreated: points[0]?.timestamp ?? new Date(),
  };
  encoder.writeMesg(fileIdMesg);

  for (const point of points) {
    const recordMesg: Encodable<RecordMesg> = {
      mesgNum: 20, // record
      timestamp: point.timestamp,
      positionLat: point.lat !== undefined ? degreesToSemicircles(point.lat) : undefined,
      positionLong: point.lon !== undefined ? degreesToSemicircles(point.lon) : undefined,
      altitude: point.elevationM,
      distance: point.distanceM,
    };
    encoder.writeMesg(recordMesg);
  }

  return encoder.close();
}
