import { useEffect, useId, useMemo, useState } from 'react';
import { Mountain, Wind } from 'lucide-react';
import { NumberField } from '../common/NumberField';
import { RouteFileDropzone } from '../upload/RouteFileDropzone';
import { useCourseContext, type CourseMode } from '../../context/courseContext';
import {
  CLIMBING_SPECIALIST_PRESET,
  EXAMPLE_ROUTE_FILENAME,
  EXAMPLE_ROUTE_PATH,
  ROULEUR_PRESET,
} from '../../context/examplePresets';
import type { RiderConfigContextValue } from '../../context/riderConfigContext';
import { useRouteUpload } from '../../hooks/useRouteUpload';
import { parseRouteFile } from '../../parsers/routeParser';
import { airDensityAt } from '../../physics/constants';
import {
  TOUR_YEARS,
  extractYearClimbs,
  loadTourYear,
  type ClimbCategory,
  type StageClimbEntry,
  type TourStage,
  type TourYearId,
} from '../../tdf/tour';

interface CoursePanelProps {
  rider1: RiderConfigContextValue;
  rider2: RiderConfigContextValue;
}

const COURSE_MODES: { id: CourseMode; label: string }[] = [
  { id: 'tour-stage', label: 'Tour Stage' },
  { id: 'tour-climb', label: 'Tour Climb' },
  { id: 'gpx', label: 'Upload GPX' },
  { id: 'manual', label: 'Manual Slope' },
];

type ClimbFilter = 'All' | 'HC' | '1' | '2' | '3';
const CLIMB_FILTERS: { id: ClimbFilter; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'HC', label: 'HC' },
  { id: '1', label: 'Cat 1' },
  { id: '2', label: 'Cat 2' },
  { id: '3', label: 'Cat 3' },
];

/**
 * The shared Course & Environment dock — 4 Apple HIG modes (Tour Stage,
 * Tour Climb, Upload GPX, Manual Slope) plus an Environment bar for
 * ISA altitude-adjusted air density and shared wind speed.
 */
export function CoursePanel({ rider1, rider2 }: CoursePanelProps) {
  const {
    mode,
    manual,
    file,
    tour,
    altitudeAdjustedAirDensity,
    activeRoute,
    activeLabel,
    activeSubtitle,
    setMode,
    setAltitudeAdjustedAirDensity,
    setManualSlopePct,
    setManualDistanceKm,
    selectTourStage,
    selectTourClimb,
    selectCustomClimbRoute,
  } = useCourseContext();
  const { status, error, uploadFile, clear } = useRouteUpload();

  const [yearSelection, setYearSelection] = useState<{ base: TourYearId; picked: TourYearId } | null>(
    null,
  );
  const selectedYear =
    yearSelection && yearSelection.base === tour.year ? yearSelection.picked : tour.year;
  const [loadedStages, setLoadedStages] = useState<{ year: TourYearId; stages: TourStage[] } | null>(null);
  const [climbFilter, setClimbFilter] = useState<ClimbFilter>('All');
  const [exampleLoadError, setExampleLoadError] = useState<string | null>(null);
  const [alpeLoading, setAlpeLoading] = useState(false);

  const stageSelectId = useId();
  const climbSelectId = useId();
  const isaToggleId = useId();
  const windInputId = useId();

  // Lazily load Tour stages whenever Tour Stage or Tour Climb mode is active.
  useEffect(() => {
    if (mode !== 'tour-stage' && mode !== 'tour-climb') return;
    let live = true;
    loadTourYear(selectedYear).then((data) => {
      if (!live) return;
      setLoadedStages({ year: selectedYear, stages: data.stages });
    });
    return () => {
      live = false;
    };
  }, [mode, selectedYear]);

  const stages = loadedStages?.year === selectedYear ? loadedStages.stages : null;

  const yearClimbs: StageClimbEntry[] = useMemo(() => {
    if (!stages) return [];
    return extractYearClimbs(stages, selectedYear);
  }, [stages, selectedYear]);

  const filteredClimbs = useMemo(() => {
    if (climbFilter === 'All') return yearClimbs;
    return yearClimbs.filter((entry) => entry.climb.category === (climbFilter as ClimbCategory));
  }, [yearClimbs, climbFilter]);

  // Auto-select a valid stage or climb when entering those modes or switching year.
  useEffect(() => {
    if (!stages) return;
    if (mode === 'tour-stage') {
      const alreadyMatches =
        tour.route !== null && tour.year === selectedYear && tour.climbId === null;
      if (!alreadyMatches) {
        const target = stages.find((s) => s.stage === tour.stageNumber) ?? stages[0];
        if (target) selectTourStage(selectedYear, target);
      }
    } else if (mode === 'tour-climb') {
      if (tour.climbId === 'alpe-bundled') return;
      const alreadyMatches =
        tour.route !== null &&
        tour.year === selectedYear &&
        tour.climbId !== null &&
        yearClimbs.some((c) => c.id === tour.climbId);
      if (!alreadyMatches) {
        const fallback = filteredClimbs[0] ?? yearClimbs[0];
        if (fallback) {
          const st = stages.find((s) => s.stage === fallback.stageNumber);
          if (st) selectTourClimb(selectedYear, fallback, st);
        }
      }
    }
  }, [
    mode,
    stages,
    selectedYear,
    tour.route,
    tour.year,
    tour.stageNumber,
    tour.climbId,
    yearClimbs,
    filteredClimbs,
    selectTourStage,
    selectTourClimb,
  ]);

  async function handleLoadExampleGpx() {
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

  async function handleLoadBundledAlpeClimb() {
    setExampleLoadError(null);
    setAlpeLoading(true);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}${EXAMPLE_ROUTE_PATH}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const exampleFile = new File([text], EXAMPLE_ROUTE_FILENAME, { type: 'application/gpx+xml' });
      const parsed = await parseRouteFile(exampleFile);
      selectCustomClimbRoute(
        parsed,
        "Alpe d'Huez (Bundled GPX)",
        `${(parsed.totalDistanceM / 1000).toFixed(1)} km · ~8.1% avg grade`,
        'alpe-bundled',
      );
    } catch {
      setExampleLoadError("Could not load the bundled Alpe d'Huez climb.");
    } finally {
      setAlpeLoading(false);
    }
  }

  const peakElevationM = useMemo(() => {
    if (!activeRoute.points.length) return 0;
    return Math.max(...activeRoute.points.map((p) => p.elevationM));
  }, [activeRoute.points]);

  const peakAirDensity = airDensityAt(peakElevationM);

  const w1 = rider1.config.conditions.windVelocityMs;
  const w2 = rider2.config.conditions.windVelocityMs;
  const windsMatch = Math.abs(w1 - w2) < 1e-6;

  function handleSharedWindChange(nextWind: number) {
    const safeWind = Number.isFinite(nextWind) ? nextWind : 0;
    rider1.setConditionsField('windVelocityMs', safeWind);
    rider2.setConditionsField('windVelocityMs', safeWind);
  }

  return (
    <section className="card p-4 sm:p-5" aria-label="Course and environment">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-fg">Course</h2>
          <p className="text-xs text-fg-muted">
            <span className="font-medium text-fg">{activeLabel}</span>
            {activeSubtitle ? ` · ${activeSubtitle}` : ''}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Course mode"
          className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-alt p-1 sm:inline-grid sm:grid-cols-4"
        >
          {COURSE_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(m.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-accent text-on-accent shadow-sm'
                    : 'text-fg-muted hover:text-fg'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        {(mode === 'tour-stage' || mode === 'tour-climb') && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Course Tour year" className="flex flex-wrap gap-1.5">
              {TOUR_YEARS.map((y) => (
                <button
                  key={y}
                  type="button"
                  aria-pressed={y === selectedYear}
                  onClick={() => {
                    setYearSelection({ base: tour.year, picked: y });
                    if (mode === 'tour-climb' && tour.climbId === 'alpe-bundled') {
                      // Clear bundled Alpe flag so switching year loads that year's climbs.
                      if (stages && yearClimbs[0]) {
                        const st = stages.find((s) => s.stage === yearClimbs[0]!.stageNumber);
                        if (st) selectTourClimb(y, yearClimbs[0]!, st);
                      }
                    }
                  }}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums transition-colors ${
                    y === selectedYear
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-border bg-surface-alt text-fg hover:border-accent'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
            {mode === 'tour-climb' && (
              <button
                type="button"
                onClick={handleLoadBundledAlpeClimb}
                disabled={alpeLoading}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  tour.climbId === 'alpe-bundled'
                    ? 'border-accent bg-accent text-on-accent'
                    : 'border-border bg-surface-alt text-fg-muted hover:border-accent hover:text-fg'
                }`}
              >
                <Mountain size={13} aria-hidden="true" />
                {alpeLoading ? 'Loading…' : "Alpe d'Huez (Bundled)"}
              </button>
            )}
          </div>
        )}

        {mode === 'tour-stage' && (
          <div>
            {!stages ? (
              <p className="text-xs text-fg-muted" role="status">
                Loading {selectedYear} Tour stages&hellip;
              </p>
            ) : (
              <label htmlFor={stageSelectId} className="flex flex-col gap-1.5 text-sm">
                <span className="text-xs font-medium text-fg-muted">
                  Select stage ({selectedYear})
                </span>
                <select
                  id={stageSelectId}
                  value={tour.stageNumber}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    const stage = stages.find((s) => s.stage === num);
                    if (stage) selectTourStage(selectedYear, stage);
                  }}
                  className="rounded-xl border border-border bg-surface-alt px-3 py-2 text-sm text-fg"
                >
                  {stages.map((s) => (
                    <option key={s.stage} value={s.stage}>
                      Stage {s.stage}: {s.route} · {s.distanceKm.toFixed(0)} km ·{' '}
                      {s.climbM.toLocaleString('en-US')} m ({s.type})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        {mode === 'tour-climb' && (
          <div className="flex flex-col gap-3">
            <div role="group" aria-label="Climb category filter" className="flex flex-wrap gap-1.5">
              {CLIMB_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={climbFilter === f.id}
                  onClick={() => setClimbFilter(f.id)}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
                    climbFilter === f.id
                      ? 'border-accent bg-accent/20 text-accent-ink'
                      : 'border-border bg-surface-alt text-fg-muted hover:text-fg'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {!stages ? (
              <p className="text-xs text-fg-muted" role="status">
                Loading {selectedYear} categorized climbs&hellip;
              </p>
            ) : filteredClimbs.length === 0 ? (
              <p className="text-xs text-fg-muted">
                No {climbFilter === 'All' ? '' : `Cat ${climbFilter} `}climbs found in {selectedYear}.
              </p>
            ) : (
              <label htmlFor={climbSelectId} className="flex flex-col gap-1.5 text-sm">
                <span className="text-xs font-medium text-fg-muted">
                  Select categorized climb ({filteredClimbs.length} found)
                </span>
                <select
                  id={climbSelectId}
                  value={
                    filteredClimbs.some((c) => c.id === tour.climbId)
                      ? (tour.climbId ?? filteredClimbs[0]!.id)
                      : filteredClimbs[0]!.id
                  }
                  onChange={(e) => {
                    const entry = filteredClimbs.find((c) => c.id === e.target.value);
                    if (!entry) return;
                    const stage = stages.find((s) => s.stage === entry.stageNumber);
                    if (stage) selectTourClimb(selectedYear, entry, stage);
                  }}
                  className="rounded-xl border border-border bg-surface-alt px-3 py-2 text-sm text-fg"
                >
                  {filteredClimbs.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label} — {entry.stageName}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        {mode === 'gpx' && (
          <div>
            {file.route ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-alt p-3">
                <div className="text-sm">
                  <p className="font-semibold text-fg">{file.fileName}</p>
                  <p className="text-fg-muted">
                    {(file.route.totalDistanceM / 1000).toFixed(2)} km &middot;{' '}
                    {file.route.points.length} points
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
              <div>
                <RouteFileDropzone
                  onFileSelected={uploadFile}
                  onLoadExample={handleLoadExampleGpx}
                  status={status}
                  error={error}
                />
                <p className="mt-2 text-xs text-fg-muted">
                  The example route is an illustrative, synthetic approximation of the Alpe d&apos;Huez
                  climb profile (~13.8&nbsp;km, ~8.1% avg grade) paired with illustrative rider
                  archetypes.
                </p>
              </div>
            )}
          </div>
        )}

        {mode === 'manual' && (
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <NumberField
              label="Slope (%)"
              value={manual.slopePct}
              onChange={setManualSlopePct}
              step={0.1}
            />
            <NumberField
              label="Distance (km)"
              value={manual.distanceKm}
              onChange={setManualDistanceKm}
              step={0.1}
            />
          </div>
        )}

        {exampleLoadError && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {exampleLoadError}
          </p>
        )}
      </div>

      {/* Compact Environment Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-alt/60 px-3.5 py-2.5 text-xs">
        <label htmlFor={isaToggleId} className="flex cursor-pointer items-center gap-2 text-fg">
          <input
            id={isaToggleId}
            type="checkbox"
            checked={altitudeAdjustedAirDensity}
            onChange={(e) => setAltitudeAdjustedAirDensity(e.target.checked)}
            className="accent-accent"
          />
          <span className="font-semibold">Altitude-adjusted air density (ISA)</span>
          <span className="tabular-nums text-fg-muted">
            {altitudeAdjustedAirDensity
              ? peakElevationM > 50
                ? `${peakAirDensity.toFixed(2)} kg/m³ at ${Math.round(peakElevationM).toLocaleString('en-US')} m`
                : '1.20 kg/m³ at sea level'
              : `Constant (${rider1.config.conditions.airDensityKgM3.toFixed(2)} kg/m³)`}
          </span>
        </label>

        <div className="flex items-center gap-2">
          <Wind size={14} className="text-fg-muted" aria-hidden="true" />
          <label htmlFor={windInputId} className="font-medium text-fg-muted">
            Wind (m/s)
          </label>
          {windsMatch ? (
            <input
              id={windInputId}
              type="number"
              step={0.5}
              value={w1}
              onChange={(e) => handleSharedWindChange(Number(e.target.value))}
              className="w-18 rounded-lg border border-border bg-bg px-2 py-1 text-right text-xs tabular-nums text-fg outline-none focus:border-accent"
            />
          ) : (
            <span id={windInputId} className="tabular-nums text-fg">
              R1 {w1.toFixed(1)} / R2 {w2.toFixed(1)} m/s
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
