import {
  IfscCodeParamSchema,
  ValidationError,
  type BankDetails,
  type IfscLookupPort,
  type IfscValidatorPort,
  type RequestOptions,
} from '@ifsc/shared';

export interface IfscGatewayService {
  getIfscDetails(ifsc: string, options?: RequestOptions): Promise<BankDetails>;
}

export interface IfscGatewayDependencies {
  validator: IfscValidatorPort;
  lookup: IfscLookupPort;
}

/**
 * Gateway use case. It depends only on ports, so the transports
 * (HTTP clients, in-memory fakes) can be swapped without changes here.
 */
export function createIfscGatewayService(deps: IfscGatewayDependencies): IfscGatewayService {
  return {
    async getIfscDetails(rawIfsc, options) {
      const parsed = IfscCodeParamSchema.safeParse(rawIfsc);
      if (!parsed.success) {
        throw new ValidationError('Invalid IFSC code', parsed.error.issues);
      }
      const ifsc = parsed.data;

      const validation = await deps.validator.validate(ifsc, options);
      if (!validation.valid) {
        throw new ValidationError(
          validation.issues[0]?.message ?? 'Invalid IFSC code',
          validation.issues,
        );
      }

      return deps.lookup.lookup(ifsc, options);
    },
  };
}
