import { validateIfsc, type ValidateIfscResponse } from '@ifsc/shared';

export interface IfscValidationService {
  validate(ifsc: string): ValidateIfscResponse;
}

/** Pure validation use case. No transport or framework code lives here. */
export function createIfscValidationService(): IfscValidationService {
  return {
    validate: (ifsc) => validateIfsc(ifsc),
  };
}
