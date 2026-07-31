import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CourseProvider, DEFAULT_MANUAL_COURSE, useCourseContext } from './courseContext';
import type { Route } from '../parsers/types';

function renderCourse() {
  return renderHook(() => useCourseContext(), { wrapper: CourseProvider });
}

const FAKE_ROUTE: Route = {
  points: [
    { lat: 1, lon: 1, elevationM: 0, elevationSmoothedM: 0, distanceStepM: 0, cumulativeDistanceM: 0, gradientPct: 0 },
    { lat: 1, lon: 1, elevationM: 5, elevationSmoothedM: 5, distanceStepM: 100, cumulativeDistanceM: 100, gradientPct: 5 },
  ],
  totalDistanceM: 100,
  sourceFormat: 'gpx',
  hasGps: true,
};

describe('CourseContext', () => {
  it('defaults activeRoute to the synthesized manual course', () => {
    const { result } = renderCourse();

    expect(result.current.file.route).toBeNull();
    expect(result.current.activeRoute.sourceFormat).toBe('manual');
    expect(result.current.activeRoute.totalDistanceM).toBe(DEFAULT_MANUAL_COURSE.distanceKm * 1000);
  });

  it('editing manual slope/distance updates activeRoute', () => {
    const { result } = renderCourse();

    act(() => result.current.setManualSlopePct(5));
    act(() => result.current.setManualDistanceKm(20));

    expect(result.current.activeRoute.totalDistanceM).toBe(20000);
    expect(result.current.activeRoute.points[1]!.gradientPct).toBe(5);
  });

  it('a loaded file route overrides the manual course in activeRoute', () => {
    const { result } = renderCourse();

    act(() => result.current.setRoute(FAKE_ROUTE, 'route.gpx'));

    expect(result.current.activeRoute).toBe(FAKE_ROUTE);
    expect(result.current.file.status).toBe('ready');
    expect(result.current.file.fileName).toBe('route.gpx');
  });

  it('clearRouteFile drops back to the manual course', () => {
    const { result } = renderCourse();

    act(() => result.current.setRoute(FAKE_ROUTE, 'route.gpx'));
    act(() => result.current.clearRouteFile());

    expect(result.current.file.route).toBeNull();
    expect(result.current.activeRoute.sourceFormat).toBe('manual');
  });

  it('loadCoursePreset resets manual values and clears any loaded file', () => {
    const { result } = renderCourse();

    act(() => result.current.setRoute(FAKE_ROUTE, 'route.gpx'));
    act(() => result.current.loadCoursePreset({ slopePct: 3, distanceKm: 40 }));

    expect(result.current.file.route).toBeNull();
    expect(result.current.manual).toEqual({ slopePct: 3, distanceKm: 40 });
    expect(result.current.activeRoute.totalDistanceM).toBe(40000);
  });

  it('setLoading and setError update status while preserving any existing route', () => {
    const { result } = renderCourse();

    act(() => result.current.setRoute(FAKE_ROUTE, 'route.gpx'));
    act(() => result.current.setLoading());
    expect(result.current.file.status).toBe('loading');
    expect(result.current.file.route).toBe(FAKE_ROUTE);

    act(() => result.current.setError('bad file'));
    expect(result.current.file.status).toBe('error');
    expect(result.current.file.error).toBe('bad file');
  });

  it('throws a clear error when used outside its Provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useCourseContext())).toThrow(/must be used within/);
    spy.mockRestore();
  });
});
