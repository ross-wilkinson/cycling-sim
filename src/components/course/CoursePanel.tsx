import { useState } from 'react';
import { NumberField } from '../common/NumberField';
import { RouteFileDropzone } from '../upload/RouteFileDropzone';
import { useCourseContext } from '../../context/courseContext';
import { CLIMBING_SPECIALIST_PRESET, EXAMPLE_ROUTE_FILENAME, EXAMPLE_ROUTE_PATH, ROULEUR_PRESET } from '../../context/examplePresets';
import type { RiderConfigContextValue } from '../../context/riderConfigContext';
import { useRouteUpload } from '../../hooks/useRouteUpload';

interface CoursePanelProps {
  rider1: RiderConfigContextValue;
  rider2: RiderConfigContextValue;
}

/**
 * The one shared Course input — a manually-set slope%/distance, or an
 * uploaded GPX/TCX/FIT route overriding it. Rendered once, not per rider:
 * both riders necessarily race the same physical road (see
 * physics/types.ts for why wind/air-density/gravity, by contrast, stay
 * per-rider).
 */
export function CoursePanel({ rider1, rider2 }: CoursePanelProps) {
  const { manual, file, setManualSlopePct, setManualDistanceKm } = useCourseContext();
  const { status, error, uploadFile, clear } = useRouteUpload();
  const [exampleLoadError, setExampleLoadError] = useState<string | null>(null);

  async function handleLoadExample() {
    setExampleLoadError(null);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}${EXAMPLE_ROUTE_PATH}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const exampleFile = new File([text], EXAMPLE_ROUTE_FILENAME, { type: 'application/gpx+xml' });
      rider1.loadPreset(CLIMBING_SPECIALIST_PRESET);
      rider2.loadPreset(ROULEUR_PRESET);
      await uploadFile(exampleFile);
    } catch {
      setExampleLoadError('Could not load the example route. Please try uploading your own GPX/TCX/FIT file.');
    }
  }

  return (
    <div className="card p-4">
      <h2 className="mb-1 text-lg font-semibold text-fg">Course</h2>
      <p className="mb-4 text-sm text-fg-muted">
        The road both riders race — set a slope and distance by hand, or upload a real route.
      </p>

      {file.route ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-alt p-3">
          <div className="text-sm">
            <p className="font-semibold text-fg">{file.fileName}</p>
            <p className="text-fg-muted">
              {(file.route.totalDistanceM / 1000).toFixed(2)} km &middot; {file.route.points.length} points
            </p>
          </div>
          <button
            type="button"
            onClick={clear}
            className="text-xs text-fg-muted underline decoration-fg-subtle underline-offset-2 hover:text-fg"
          >
            Clear route
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="Slope (%)" value={manual.slopePct} onChange={setManualSlopePct} step={0.1} />
            <NumberField label="Distance (km)" value={manual.distanceKm} onChange={setManualDistanceKm} step={0.1} />
          </div>
          <div className="mt-4">
            <RouteFileDropzone
              onFileSelected={uploadFile}
              onLoadExample={handleLoadExample}
              status={status}
              error={error}
            />
            {exampleLoadError && (
              <p className="mt-2 text-sm text-danger" role="alert">
                {exampleLoadError}
              </p>
            )}
            <p className="mt-2 text-xs text-fg-muted">
              The example route is an illustrative, synthetic approximation of the Alpe d&apos;Huez climb profile
              (~13.8&nbsp;km, ~8.1% avg grade) — not a recorded GPS track — paired with two illustrative rider
              archetypes (climbing specialist vs. rouleur), not real athletes&apos; measured data.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
