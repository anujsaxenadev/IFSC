import { z } from 'zod';

/** Canonical bank details returned by every API in this repo. */
export const BankDetailsSchema = z.object({
  ifsc: z.string(),
  bank: z.string(),
  branch: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  district: z.string(),
  contact: z.string(),
  micr: z.string(),
  rtgs: z.boolean(),
  neft: z.boolean(),
  imps: z.boolean(),
  upi: z.boolean(),
  swift: z.string(),
  centre: z.string(),
});
export type BankDetails = z.infer<typeof BankDetailsSchema>;

/** Raw JSON shape from the public Razorpay IFSC API. */
export const RazorpayIfscPayloadSchema = z
  .object({
    IFSC: z.string(),
    BANK: z.string().optional(),
    BRANCH: z.string().optional(),
    ADDRESS: z.string().optional(),
    CITY: z.string().optional(),
    STATE: z.string().optional(),
    DISTRICT: z.string().optional(),
    CONTACT: z.string().optional(),
    MICR: z.string().optional(),
    RTGS: z.boolean().optional(),
    NEFT: z.boolean().optional(),
    IMPS: z.boolean().optional(),
    UPI: z.boolean().optional(),
    SWIFT: z.string().optional(),
    CENTRE: z.string().optional(),
  })
  .loose();
export type RazorpayIfscPayload = z.infer<typeof RazorpayIfscPayloadSchema>;

export function toBankDetails(payload: RazorpayIfscPayload): BankDetails {
  const text = (value: string | null | undefined): string => value ?? '';
  return {
    ifsc: text(payload.IFSC),
    bank: text(payload.BANK),
    branch: text(payload.BRANCH),
    address: text(payload.ADDRESS),
    city: text(payload.CITY),
    state: text(payload.STATE),
    district: text(payload.DISTRICT),
    contact: text(payload.CONTACT),
    micr: text(payload.MICR),
    rtgs: payload.RTGS ?? false,
    neft: payload.NEFT ?? false,
    imps: payload.IMPS ?? false,
    upi: payload.UPI ?? false,
    swift: text(payload.SWIFT),
    centre: text(payload.CENTRE),
  };
}

export const ValidationRequestSchema = z.object({
  ifsc: z.string(),
});
export type ValidationRequest = z.infer<typeof ValidationRequestSchema>;

export const IfscValidationIssueSchema = z.object({
  field: z.literal('ifsc'),
  message: z.string(),
});

export const ValidateIfscResponseSchema = z.object({
  valid: z.boolean(),
  ifsc: z.string(),
  parts: z
    .object({ bankCode: z.string(), zero: z.literal('0'), branchCode: z.string() })
    .nullable(),
  issues: z.array(IfscValidationIssueSchema),
});
export type ValidateIfscResponse = z.infer<typeof ValidateIfscResponseSchema>;

export const LookupResponseSchema = z.object({
  data: BankDetailsSchema,
  meta: z.object({ source: z.literal('lookup'), timestamp: z.string() }),
});
export type LookupResponse = z.infer<typeof LookupResponseSchema>;

export const GatewayIfscResponseSchema = z.object({
  data: BankDetailsSchema,
  meta: z.object({ source: z.literal('gateway'), timestamp: z.string() }),
});
export type GatewayIfscResponse = z.infer<typeof GatewayIfscResponseSchema>;

export const ErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
  requestId: z.string().optional(),
});
export type ErrorEnvelopeDto = z.infer<typeof ErrorEnvelopeSchema>;

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
  uptimeSeconds: z.number(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const IfscCodeParamSchema = z
  .string()
  .transform((value) => value.trim().toUpperCase())
  .refine((value) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value), {
    message: 'IFSC format: 4 letters, a 0, then 6 letters or digits.',
  });
