import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CourseProvider } from '../context/courseContext';
import { NAMESPACED_GPX } from '../parsers/__fixtures__/gpx.fixtures';
import { useRouteUpload } from './useRouteUpload';

describe('useRouteUpload', () => {
  it('transitions idle -> loading -> ready and stores the parsed route', async () => {
    const { result } = renderHook(() => useRouteUpload(), { wrapper: CourseProvider });
    expect(result.current.status).toBe('idle');

    const file = new File([NAMESPACED_GPX], 'route.gpx');
    await act(async () => {
      await result.current.uploadFile(file);
    });

    expect(result.current.status).toBe('ready');
    expect(result.current.route).not.toBeNull();
    expect(result.current.route!.points).toHaveLength(3);
    expect(result.current.fileName).toBe('route.gpx');
  });

  it('transitions to error with a user-facing message for an unsupported file type', async () => {
    const { result } = renderHook(() => useRouteUpload(), { wrapper: CourseProvider });

    const file = new File(['not a route'], 'notes.txt');
    await act(async () => {
      await result.current.uploadFile(file);
    });

    expect(result.current.status).toBe('error');
    expect(result.current.error).toMatch(/gpx|tcx|fit/i);
    expect(result.current.route).toBeNull();
  });

  it('clear() resets back to idle with no route', async () => {
    const { result } = renderHook(() => useRouteUpload(), { wrapper: CourseProvider });
    const file = new File([NAMESPACED_GPX], 'route.gpx');
    await act(async () => {
      await result.current.uploadFile(file);
    });
    expect(result.current.status).toBe('ready');

    act(() => result.current.clear());

    expect(result.current.status).toBe('idle');
    expect(result.current.route).toBeNull();
  });
});
