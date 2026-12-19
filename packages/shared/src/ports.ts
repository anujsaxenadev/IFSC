import type { BankDetails, ValidateIfscResponse } from './dto/ifsc.js';

export interface RequestOptions {
  signal?: AbortSignal;
}

/** Port for IFSC validation. Implemented by the validation HTTP client and in-process validator. */
export interface IfscValidatorPort {
  validate(ifsc: string, options?: RequestOptions): Promise<ValidateIfscResponse>;
}

/** Port for IFSC bank detail lookup. Implemented by HTTP clients and the Razorpay client. */
export interface IfscLookupPort {
  lookup(ifsc: string, options?: RequestOptions): Promise<BankDetails>;
}
