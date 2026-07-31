import { createRiderConfigContext } from './riderConfigContext';
import { defaultRiderConfig } from './defaultRiderConfig';

export const { RiderConfigProvider: RiderTwoProvider, useRiderConfig: useRiderTwoConfig } =
  createRiderConfigContext(defaultRiderConfig());
