import { useCallback } from 'react';
import { useRouteContext } from '../context/routeContext';
import { RouteParseError } from '../parsers/errors';
import { parseRouteFile } from '../parsers/routeParser';

const GENERIC_PARSE_ERROR_MESSAGE = 'Could not read this file — please check it is a valid GPX, TCX, or FIT export.';

/**
 * Wraps parseRouteFile with loading/error state, feeding RouteContext.
 * Kept separate from RouteContext itself so the context stays a plain state
 * container and this hook holds the only place file-parsing errors are
 * interpreted for the user.
 */
export function useRouteUpload() {
  const { route, status, error, setRoute, setLoading, setError, clear } = useRouteContext();

  const uploadFile = useCallback(
    async (file: File) => {
      setLoading();
      try {
        const parsed = await parseRouteFile(file);
        setRoute(parsed);
      } catch (err) {
        setError(err instanceof RouteParseError ? err.message : GENERIC_PARSE_ERROR_MESSAGE);
      }
    },
    [setRoute, setLoading, setError],
  );

  return { route, status, error, uploadFile, clear };
}
