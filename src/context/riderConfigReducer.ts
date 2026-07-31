import type { RiderConfig } from '../physics/types';

export type RiderConfigAction =
  | { type: 'SET_PHYSIOLOGY_FIELD'; field: keyof RiderConfig['physiology']; value: number }
  | { type: 'SET_AERO_FIELD'; field: keyof RiderConfig['aero']; value: number }
  | { type: 'SET_ENVIRONMENT_FIELD'; field: keyof RiderConfig['environment']; value: number }
  | { type: 'SET_DISTANCE_KM'; value: number }
  | { type: 'LOAD_PRESET'; preset: RiderConfig }
  | { type: 'RESET'; initial: RiderConfig };

/**
 * Pure reducer, independent of React — one instance of this drives each of
 * the two rider contexts (see riderConfigContext.tsx). Kept as a plain
 * function so it's directly unit-testable without rendering anything.
 */
export function riderConfigReducer(state: RiderConfig, action: RiderConfigAction): RiderConfig {
  switch (action.type) {
    case 'SET_PHYSIOLOGY_FIELD':
      return { ...state, physiology: { ...state.physiology, [action.field]: action.value } };
    case 'SET_AERO_FIELD':
      return { ...state, aero: { ...state.aero, [action.field]: action.value } };
    case 'SET_ENVIRONMENT_FIELD':
      return { ...state, environment: { ...state.environment, [action.field]: action.value } };
    case 'SET_DISTANCE_KM':
      return { ...state, distanceKm: action.value };
    case 'LOAD_PRESET':
      return action.preset;
    case 'RESET':
      return action.initial;
    default:
      return state;
  }
}
