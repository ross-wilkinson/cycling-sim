import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Route } from '../parsers/types';

export interface RouteState {
  route: Route | null;
  status: 'idle' | 'loading' | 'error' | 'ready';
  error?: string;
}

export interface RouteContextValue extends RouteState {
  setRoute: (route: Route) => void;
  setLoading: () => void;
  setError: (message: string) => void;
  clear: () => void;
}

const RouteContext = createContext<RouteContextValue | null>(null);

/**
 * Kept as its own context, separate from the two rider contexts, so
 * uploading/re-uploading a route never re-renders the rider parameter
 * panels, and editing rider parameters never re-runs route parsing state.
 * The actual upload orchestration (calling parseRouteFile, catching
 * errors) lives in hooks/useRouteUpload.ts, not here — this context is
 * just the state container.
 */
export function RouteProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RouteState>({ route: null, status: 'idle' });

  const setRoute = useCallback((route: Route) => setState({ route, status: 'ready' }), []);
  const setLoading = useCallback(() => setState((prev) => ({ route: prev.route, status: 'loading' })), []);
  const setError = useCallback(
    (message: string) => setState((prev) => ({ route: prev.route, status: 'error', error: message })),
    [],
  );
  const clear = useCallback(() => setState({ route: null, status: 'idle' }), []);

  const value = useMemo<RouteContextValue>(
    () => ({ ...state, setRoute, setLoading, setError, clear }),
    [state, setRoute, setLoading, setError, clear],
  );

  return <RouteContext.Provider value={value}>{children}</RouteContext.Provider>;
}

export function useRouteContext(): RouteContextValue {
  const value = useContext(RouteContext);
  if (!value) {
    throw new Error('useRouteContext must be used within RouteProvider.');
  }
  return value;
}
