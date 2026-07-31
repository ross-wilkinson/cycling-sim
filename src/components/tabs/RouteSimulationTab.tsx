import { useState } from 'react';
import { ElevationTimeGapChart } from '../charts/ElevationTimeGapChart';
import { PowerBreakdownChart } from '../charts/PowerBreakdownChart';
import { RouteKpiCards } from '../kpi/RouteKpiCards';
import { RouteFileDropzone } from '../upload/RouteFileDropzone';
import {
  CLIMBING_SPECIALIST_PRESET,
  EXAMPLE_ROUTE_FILENAME,
  EXAMPLE_ROUTE_PATH,
  ROULEUR_PRESET,
} from '../../context/examplePresets';
import type { RiderConfigContextValue } from '../../context/riderConfigContext';
import { useRouteUpload } from '../../hooks/useRouteUpload';
import { useRouteHeadToHead } from '../../hooks/useSimulationResults';

interface RouteSimulationTabProps {
  rider1: RiderConfigContextValue;
  rider2: RiderConfigContextValue;
}

export function RouteSimulationTab({ rider1, rider2 }: RouteSimulationTabProps) {
  const { route, status, error, uploadFile, clear } = useRouteUpload();
  const result = useRouteHeadToHead(rider1.config, rider2.config, route);
  const [powerViewRider, setPowerViewRider] = useState<'rider1' | 'rider2'>('rider1');
  const [exampleLoadError, setExampleLoadError] = useState<string | null>(null);

  async function handleLoadExample() {
    setExampleLoadError(null);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}${EXAMPLE_ROUTE_PATH}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const file = new File([text], EXAMPLE_ROUTE_FILENAME, { type: 'application/gpx+xml' });
      rider1.loadPreset(CLIMBING_SPECIALIST_PRESET);
      rider2.loadPreset(ROULEUR_PRESET);
      await uploadFile(file);
    } catch {
      setExampleLoadError('Could not load the example route. Please try uploading your own GPX/TCX/FIT file.');
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <RouteFileDropzone onFileSelected={uploadFile} onLoadExample={handleLoadExample} status={status} error={error} />
        {exampleLoadError && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {exampleLoadError}
          </p>
        )}
        <p className="mt-2 text-xs text-fg-muted">
          The example route is an illustrative, synthetic approximation of the Alpe d&apos;Huez climb profile
          (~13.8&nbsp;km, ~8.1% avg grade) — not a recorded GPS track — paired with two illustrative rider archetypes
          (climbing specialist vs. rouleur), not real athletes&apos; measured data.
        </p>
      </div>

      {route && result && (
        <>
          <RouteKpiCards result={result} />

          <div>
            <h3 className="mb-2 font-sans text-sm font-semibold text-fg">Elevation &amp; Time Gap</h3>
            <ElevationTimeGapChart points={result.points} />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-sans text-sm font-semibold text-fg">Localized Power Demands</h3>
              <div className="flex gap-1 text-sm" role="tablist" aria-label="Power breakdown rider">
                {(['rider1', 'rider2'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    role="tab"
                    aria-selected={powerViewRider === r}
                    onClick={() => setPowerViewRider(r)}
                    className={`rounded-md px-2 py-1 font-semibold ${
                      powerViewRider === r
                        ? r === 'rider1'
                          ? 'bg-surface text-rider1'
                          : 'bg-surface text-rider2'
                        : 'text-fg-muted hover:text-fg'
                    }`}
                  >
                    {r === 'rider1' ? 'Rider 1' : 'Rider 2'}
                  </button>
                ))}
              </div>
            </div>
            <PowerBreakdownChart
              points={result.points}
              rider={powerViewRider}
              color={powerViewRider === 'rider1' ? '#58a6ff' : '#3fb950'}
            />
          </div>

          <button type="button" onClick={clear} className="self-start text-xs text-fg-muted underline hover:text-fg">
            Clear route
          </button>
        </>
      )}
    </div>
  );
}
