export const OUTDOOR_TCX = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities>
    <Activity Sport="Biking">
      <Lap StartTime="2025-07-01T08:00:00Z">
        <Track>
          <Trackpoint>
            <Time>2025-07-01T08:00:00Z</Time>
            <Position>
              <LatitudeDegrees>45.090000</LatitudeDegrees>
              <LongitudeDegrees>6.070000</LongitudeDegrees>
            </Position>
            <AltitudeMeters>720.0</AltitudeMeters>
            <DistanceMeters>0.0</DistanceMeters>
          </Trackpoint>
          <Trackpoint>
            <Time>2025-07-01T08:01:30Z</Time>
            <Position>
              <LatitudeDegrees>45.091000</LatitudeDegrees>
              <LongitudeDegrees>6.071000</LongitudeDegrees>
            </Position>
            <AltitudeMeters>745.5</AltitudeMeters>
            <DistanceMeters>140.0</DistanceMeters>
          </Trackpoint>
        </Track>
      </Lap>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;

// Indoor-trainer exports commonly omit <Position> entirely (no GPS fix).
export const INDOOR_TRAINER_TCX = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities>
    <Activity Sport="Biking">
      <Lap StartTime="2025-07-01T08:00:00Z">
        <Track>
          <Trackpoint>
            <Time>2025-07-01T08:00:00Z</Time>
            <AltitudeMeters>50.0</AltitudeMeters>
            <DistanceMeters>0.0</DistanceMeters>
          </Trackpoint>
          <Trackpoint>
            <Time>2025-07-01T08:01:00Z</Time>
            <AltitudeMeters>50.0</AltitudeMeters>
            <DistanceMeters>300.0</DistanceMeters>
          </Trackpoint>
        </Track>
      </Lap>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;

export const TCX_WITH_NO_TRACKPOINTS = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities>
    <Activity Sport="Biking" />
  </Activities>
</TrainingCenterDatabase>`;
