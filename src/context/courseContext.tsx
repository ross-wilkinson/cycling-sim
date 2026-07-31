import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { buildManualRoute } from '../parsers/manualRoute';
import type { Route } from '../parsers/types';

export const DEFAULT_MANUAL_COURSE = { slopePct: 8.1, distanceKm: 13.8 };

interface ManualCourse {
  slopePct: number;
  distanceKm: number;
}

interface FileState {
  route: Route | null;
  status: 'idle' | 'loading' | 'error' | 'ready';
  error?: string;
  fileName?: string;
}

export interface CourseContextValue {
  manual: ManualCourse;
  file: FileState;
  /** file.route if one is loaded, otherwise the manual slope%/distance synthesized into the same Route shape. Never null. */
  activeRoute: Route;
  setManualSlopePct: (value: number) => void;
  setManualDistanceKm: (value: number) => void;
  setRoute: (route: Route, fileName: string) => void;
  setLoading: () => void;
  setError: (message: string) => void;
  clearRouteFile: () => void;
  loadCoursePreset: (preset: ManualCourse) => void;
}

const CourseContext = createContext<CourseContextValue | null>(null);

/**
 * The one shared "what course are the two riders racing" state — either a
 * manually-entered slope%/distance (kept as a single segment, see
 * parsers/manualRoute.ts) or an uploaded GPX/TCX/FIT file, which overrides
 * it. A route is a physical road: both riders necessarily race the same
 * one, unlike RiderConfig.conditions (wind/air-density/gravity), which stays
 * independent per rider (see physics/types.ts for why).
 */
export function CourseProvider({ children }: { children: ReactNode }) {
  const [manual, setManual] = useState<ManualCourse>(DEFAULT_MANUAL_COURSE);
  const [file, setFile] = useState<FileState>({ route: null, status: 'idle' });

  const setManualSlopePct = useCallback((value: number) => setManual((prev) => ({ ...prev, slopePct: value })), []);
  const setManualDistanceKm = useCallback((value: number) => setManual((prev) => ({ ...prev, distanceKm: value })), []);

  const setRoute = useCallback(
    (route: Route, fileName: string) => setFile({ route, status: 'ready', fileName }),
    [],
  );
  const setLoading = useCallback(() => setFile((prev) => ({ route: prev.route, status: 'loading' })), []);
  const setError = useCallback(
    (message: string) => setFile((prev) => ({ route: prev.route, status: 'error', error: message })),
    [],
  );
  const clearRouteFile = useCallback(() => setFile({ route: null, status: 'idle' }), []);
  const loadCoursePreset = useCallback((preset: ManualCourse) => {
    setManual(preset);
    setFile({ route: null, status: 'idle' });
  }, []);

  const activeRoute = useMemo(
    () => file.route ?? buildManualRoute(manual.slopePct, manual.distanceKm),
    [file.route, manual.slopePct, manual.distanceKm],
  );

  const value = useMemo<CourseContextValue>(
    () => ({
      manual,
      file,
      activeRoute,
      setManualSlopePct,
      setManualDistanceKm,
      setRoute,
      setLoading,
      setError,
      clearRouteFile,
      loadCoursePreset,
    }),
    [manual, file, activeRoute, setManualSlopePct, setManualDistanceKm, setRoute, setLoading, setError, clearRouteFile, loadCoursePreset],
  );

  return <CourseContext.Provider value={value}>{children}</CourseContext.Provider>;
}

export function useCourseContext(): CourseContextValue {
  const value = useContext(CourseContext);
  if (!value) {
    throw new Error('useCourseContext must be used within CourseProvider.');
  }
  return value;
}
