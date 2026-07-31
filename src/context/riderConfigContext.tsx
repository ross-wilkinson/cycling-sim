import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from 'react';
import { riderConfigReducer } from './riderConfigReducer';
import type { RiderConfig } from '../physics/types';

export interface RiderConfigContextValue {
  config: RiderConfig;
  setPhysiologyField: (field: keyof RiderConfig['physiology'], value: number) => void;
  setAeroField: (field: keyof RiderConfig['aero'], value: number) => void;
  setEnvironmentField: (field: keyof RiderConfig['environment'], value: number) => void;
  setDistanceKm: (value: number) => void;
  loadPreset: (preset: RiderConfig) => void;
  reset: () => void;
}

/**
 * Builds one independent { Provider, useRiderConfig } pair. Called twice
 * (see riderOneContext.tsx / riderTwoContext.tsx) to produce two entirely
 * separate context objects and reducers — not one context shared by both
 * riders — so editing Rider 1's fields can never re-render Rider 2's panel
 * or vice versa. See HOWTO.md Milestone 5 for why this matters more than it
 * might look like it should.
 */
export function createRiderConfigContext(initialConfig: RiderConfig) {
  const Context = createContext<RiderConfigContextValue | null>(null);

  function RiderConfigProvider({ children }: { children: ReactNode }) {
    const [config, dispatch] = useReducer(riderConfigReducer, initialConfig);

    const setPhysiologyField = useCallback(
      (field: keyof RiderConfig['physiology'], value: number) =>
        dispatch({ type: 'SET_PHYSIOLOGY_FIELD', field, value }),
      [],
    );
    const setAeroField = useCallback(
      (field: keyof RiderConfig['aero'], value: number) => dispatch({ type: 'SET_AERO_FIELD', field, value }),
      [],
    );
    const setEnvironmentField = useCallback(
      (field: keyof RiderConfig['environment'], value: number) =>
        dispatch({ type: 'SET_ENVIRONMENT_FIELD', field, value }),
      [],
    );
    const setDistanceKm = useCallback((value: number) => dispatch({ type: 'SET_DISTANCE_KM', value }), []);
    const loadPreset = useCallback((preset: RiderConfig) => dispatch({ type: 'LOAD_PRESET', preset }), []);
    const reset = useCallback(() => dispatch({ type: 'RESET', initial: initialConfig }), []);

    const value = useMemo<RiderConfigContextValue>(
      () => ({ config, setPhysiologyField, setAeroField, setEnvironmentField, setDistanceKm, loadPreset, reset }),
      [config, setPhysiologyField, setAeroField, setEnvironmentField, setDistanceKm, loadPreset, reset],
    );

    return <Context.Provider value={value}>{children}</Context.Provider>;
  }

  function useRiderConfig(): RiderConfigContextValue {
    const value = useContext(Context);
    if (!value) {
      throw new Error('useRiderConfig must be used within its matching Provider.');
    }
    return value;
  }

  return { RiderConfigProvider, useRiderConfig };
}
