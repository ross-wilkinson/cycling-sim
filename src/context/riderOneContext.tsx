import { createRiderConfigContext } from './riderConfigContext';
import { defaultRiderConfig } from './defaultRiderConfig';

export const { RiderConfigProvider: RiderOneProvider, useRiderConfig: useRiderOneConfig } =
  createRiderConfigContext(defaultRiderConfig());
