import { useCallback } from 'react';
import { useCourseContext } from '../context/courseContext';
import { RouteParseError } from '../parsers/errors';
import { parseRouteFile } from '../parsers/routeParser';

const GENERIC_PARSE_ERROR_MESSAGE = 'Could not read this file — please check it is a valid GPX, TCX, or FIT export.';

/**
 * Wraps parseRouteFile with loading/error state, feeding CourseContext's
 * file slot. Kept separate from the context itself so the context stays a
 * plain state container and this hook holds the only place file-parsing
 * errors are interpreted for the user.
 */
export function useRouteUpload() {
  const { file, setRoute, setLoading, setError, clearRouteFile } = useCourseContext();

  const uploadFile = useCallback(
    async (uploaded: File) => {
      setLoading();
      try {
        const parsed = await parseRouteFile(uploaded);
        setRoute(parsed, uploaded.name);
      } catch (err) {
        setError(err instanceof RouteParseError ? err.message : GENERIC_PARSE_ERROR_MESSAGE);
      }
    },
    [setRoute, setLoading, setError],
  );

  return { ...file, uploadFile, clear: clearRouteFile };
}
