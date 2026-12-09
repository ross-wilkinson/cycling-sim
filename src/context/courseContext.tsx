import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { buildManualRoute } from '../parsers/manualRoute';
import type { Route } from '../parsers/types';
import {
  climbRoute,
  findClimbs,
  stageRoute,
  type Climb,
  type StageClimbEntry,
  type TourStage,
  type TourYearId,
} from '../tdf/tour';

export const DEFAULT_MANUAL_COURSE = { slopePct: 8.1, distanceKm: 13.8 };

export type CourseMode = 'tour-stage' | 'tour-climb' | 'gpx' | 'manual';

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

interface TourSelectionState {
  route: Route | null;
  year: TourYearId;
  stageNumber: number;
  climbId: string | null;
  climbs: Climb[];
  label: string;
  subtitle: string;
}

export interface CourseContextValue {
  mode: CourseMode;
  manual: ManualCourse;
  file: FileState;
  tour: TourSelectionState;
  altitudeAdjustedAirDensity: boolean;
  /** Active Route across the 4 course modes. Never null. */
  activeRoute: Route;
  activeLabel: string;
  activeSubtitle: string;
  activeClimbs: Climb[];
  setMode: (mode: CourseMode) => void;
  setAltitudeAdjustedAirDensity: (enabled: boolean) => void;
  setManualSlopePct: (value: number) => void;
  setManualDistanceKm: (value: number) => void;
  setRoute: (route: Route, fileName: string) => void;
  setLoading: () => void;
  setError: (message: string) => void;
  clearRouteFile: () => void;
  loadCoursePreset: (preset: ManualCourse) => void;
  selectTourStage: (year: TourYearId, stage: TourStage) => void;
  selectTourClimb: (year: TourYearId, entry: StageClimbEntry, stage: TourStage) => void;
  selectCustomClimbRoute: (route: Route, label: string, subtitle: string, climbId?: string) => void;
}

const CourseContext = createContext<CourseContextValue | null>(null);

const INITIAL_TOUR_STATE: TourSelectionState = {
  route: null,
  year: 2027,
  stageNumber: 1,
  climbId: null,
  climbs: [],
  label: '',
  subtitle: '',
};

/**
 * The one shared "what course are the two riders racing" state across
 * Tour Stage, Tour Climb, GPX Upload, and Manual Slope modes.
 */
export function CourseProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<CourseMode>('manual');
  const [manual, setManual] = useState<ManualCourse>(DEFAULT_MANUAL_COURSE);
  const [file, setFile] = useState<FileState>({ route: null, status: 'idle' });
  const [tour, setTour] = useState<TourSelectionState>(INITIAL_TOUR_STATE);
  const [altitudeAdjustedAirDensity, setAltitudeAdjustedAirDensity] = useState<boolean>(false);

  const setMode = useCallback((nextMode: CourseMode) => {
    setModeState(nextMode);
    setAltitudeAdjustedAirDensity(nextMode !== 'manual');
  }, []);

  const setManualSlopePct = useCallback((value: number) => {
    setManual((prev) => ({ ...prev, slopePct: value }));
  }, []);

  const setManualDistanceKm = useCallback((value: number) => {
    setManual((prev) => ({ ...prev, distanceKm: value }));
  }, []);

  const setRoute = useCallback((route: Route, fileName: string) => {
    setFile({ route, status: 'ready', fileName });
    setModeState('gpx');
    setAltitudeAdjustedAirDensity(true);
  }, []);

  const setLoading = useCallback(() => setFile((prev) => ({ route: prev.route, status: 'loading' })), []);

  const setError = useCallback(
    (message: string) => setFile((prev) => ({ route: prev.route, status: 'error', error: message })),
    [],
  );

  const clearRouteFile = useCallback(() => {
    setFile({ route: null, status: 'idle' });
    setModeState((prev) => {
      if (prev === 'gpx') {
        setAltitudeAdjustedAirDensity(false);
        return 'manual';
      }
      return prev;
    });
  }, []);

  const loadCoursePreset = useCallback((preset: ManualCourse) => {
    setManual(preset);
    setFile({ route: null, status: 'idle' });
    setModeState('manual');
    setAltitudeAdjustedAirDensity(false);
  }, []);

  const selectTourStage = useCallback((year: TourYearId, stage: TourStage) => {
    const route = stageRoute(stage);
    const climbs = findClimbs(stage).filter((c) => c.category !== '4');
    setTour({
      route,
      year,
      stageNumber: stage.stage,
      climbId: null,
      climbs,
      label: `${year} Stage ${stage.stage}: ${stage.route}`,
      subtitle: `${stage.distanceKm.toFixed(1)} km · ${stage.climbM.toLocaleString('en-US')} m climbing · ${stage.type}`,
    });
    setModeState('tour-stage');
    setAltitudeAdjustedAirDensity(true);
  }, []);

  const selectTourClimb = useCallback((year: TourYearId, entry: StageClimbEntry, stage: TourStage) => {
    const route = climbRoute(stage, entry.climb);
    const cat = entry.climb.category === 'HC' ? 'HC' : `Cat ${entry.climb.category}`;
    setTour({
      route,
      year,
      stageNumber: stage.stage,
      climbId: entry.id,
      climbs: [],
      label: `${year} Stage ${stage.stage} · ${cat} Climb (${entry.stageName})`,
      subtitle: `${entry.lengthKm.toFixed(1)} km @ ${entry.averageGradientPct.toFixed(1)}% · ${Math.round(entry.gainM).toLocaleString('en-US')} m gain · Summit ${Math.round(entry.summitElevationM).toLocaleString('en-US')} m`,
    });
    setModeState('tour-climb');
    setAltitudeAdjustedAirDensity(true);
  }, []);

  const selectCustomClimbRoute = useCallback(
    (route: Route, label: string, subtitle: string, climbId = 'alpe-bundled') => {
      setTour((prev) => ({
        ...prev,
        route,
        climbId,
        climbs: [],
        label,
        subtitle,
      }));
      setModeState('tour-climb');
      setAltitudeAdjustedAirDensity(true);
    },
    [],
  );

  const manualRoute = useMemo(
    () => buildManualRoute(manual.slopePct, manual.distanceKm),
    [manual.slopePct, manual.distanceKm],
  );

  const activeRoute = useMemo(() => {
    if (mode === 'gpx' && file.route) return file.route;
    if ((mode === 'tour-stage' || mode === 'tour-climb') && tour.route) return tour.route;
    if (mode === 'manual' && file.route) return file.route;
    return manualRoute;
  }, [mode, file.route, tour.route, manualRoute]);

  const { activeLabel, activeSubtitle, activeClimbs } = useMemo(() => {
    if ((mode === 'tour-stage' || mode === 'tour-climb') && tour.route) {
      return {
        activeLabel: tour.label,
        activeSubtitle: tour.subtitle,
        activeClimbs: mode === 'tour-stage' ? tour.climbs : [],
      };
    }
    if (file.route && (mode === 'gpx' || mode === 'manual')) {
      return {
        activeLabel: file.fileName ?? 'Uploaded Route',
        activeSubtitle: `${(file.route.totalDistanceM / 1000).toFixed(2)} km · ${file.route.points.length} points`,
        activeClimbs: [],
      };
    }
    return {
      activeLabel: `Manual Course · ${manual.distanceKm.toFixed(1)} km @ ${manual.slopePct.toFixed(1)}%`,
      activeSubtitle: 'Constant-grade synthetic segment',
      activeClimbs: [],
    };
  }, [mode, tour, file, manual]);

  const value = useMemo<CourseContextValue>(
    () => ({
      mode,
      manual,
      file,
      tour,
      altitudeAdjustedAirDensity,
      activeRoute,
      activeLabel,
      activeSubtitle,
      activeClimbs,
      setMode,
      setAltitudeAdjustedAirDensity,
      setManualSlopePct,
      setManualDistanceKm,
      setRoute,
      setLoading,
      setError,
      clearRouteFile,
      loadCoursePreset,
      selectTourStage,
      selectTourClimb,
      selectCustomClimbRoute,
    }),
    [
      mode,
      manual,
      file,
      tour,
      altitudeAdjustedAirDensity,
      activeRoute,
      activeLabel,
      activeSubtitle,
      activeClimbs,
      setMode,
      setAltitudeAdjustedAirDensity,
      setManualSlopePct,
      setManualDistanceKm,
      setRoute,
      setLoading,
      setError,
      clearRouteFile,
      loadCoursePreset,
      selectTourStage,
      selectTourClimb,
      selectCustomClimbRoute,
    ],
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
