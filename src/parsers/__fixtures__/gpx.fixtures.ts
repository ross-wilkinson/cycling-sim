export const NAMESPACED_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>Test Track</name>
    <trkseg>
      <trkpt lat="45.090000" lon="6.070000">
        <ele>720.0</ele>
        <time>2025-07-01T08:00:00Z</time>
      </trkpt>
      <trkpt lat="45.091000" lon="6.071000">
        <ele>745.5</ele>
        <time>2025-07-01T08:01:30Z</time>
      </trkpt>
      <trkpt lat="45.092000" lon="6.072000">
        <ele>771.2</ele>
        <time>2025-07-01T08:03:00Z</time>
      </trkpt>
    </trkseg>
  </trk>
</gpx>`;

// Some GPX exporters omit the default namespace declaration entirely.
export const NON_NAMESPACED_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="test">
  <trk>
    <trkseg>
      <trkpt lat="45.090000" lon="6.070000"><ele>720.0</ele></trkpt>
      <trkpt lat="45.091000" lon="6.071000"><ele>745.5</ele></trkpt>
    </trkseg>
  </trk>
</gpx>`;

export const GPX_MISSING_ELEVATION = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <trkseg>
      <trkpt lat="45.090000" lon="6.070000"></trkpt>
      <trkpt lat="45.091000" lon="6.071000"><ele>745.5</ele></trkpt>
    </trkseg>
  </trk>
</gpx>`;

export const GPX_WITH_NO_TRACKPOINTS = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
  <wpt lat="45.09" lon="6.07"><name>Just a waypoint, no track</name></wpt>
</gpx>`;

export const NOT_XML_AT_ALL = `this is not a gpx file, just plain text`;
