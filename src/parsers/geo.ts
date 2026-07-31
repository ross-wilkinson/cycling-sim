const EARTH_RADIUS_M = 6371000;

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

/** Great-circle distance between two lat/lon points, in meters (haversine formula). */
export function haversineDistanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = deg2rad(lat1);
  const phi2 = deg2rad(lat2);
  const deltaPhi = deg2rad(lat2 - lat1);
  const deltaLambda = deg2rad(lon2 - lon1);

  const a = Math.sin(deltaPhi / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_M * c;
}

/**
 * Initial compass bearing (0-360°, 0 = due north) from point 1 to point 2.
 * Reserved for future per-segment wind modeling (see RoutePoint.bearingDeg)
 * — not consumed by simulate.ts yet.
 */
export function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = deg2rad(lat1);
  const phi2 = deg2rad(lat2);
  const deltaLambda = deg2rad(lon2 - lon1);

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
  const theta = Math.atan2(y, x);

  return ((theta * 180) / Math.PI + 360) % 360;
}
