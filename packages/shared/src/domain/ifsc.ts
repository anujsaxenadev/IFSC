export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export interface IfscParts {
  bankCode: string;
  zero: '0';
  branchCode: string;
}

export interface IfscValidationIssue {
  field: 'ifsc';
  message: string;
}

export type IfscValidationResult =
  | { valid: true; ifsc: string; parts: IfscParts; issues: [] }
  | { valid: false; ifsc: string; parts: null; issues: IfscValidationIssue[] };

/** Trim and upper-case user input. Never throws. */
export function normalizeIfsc(input: string): string {
  return input.trim().toUpperCase();
}

export function parseIfsc(rawInput: string): IfscParts {
  const ifsc = normalizeIfsc(rawInput);
  const match = IFSC_REGEX.exec(ifsc);
  if (!match) {
    throw new Error(`Invalid IFSC code: ${rawInput}`);
  }
  return {
    bankCode: ifsc.slice(0, 4),
    zero: '0',
    branchCode: ifsc.slice(5),
  };
}

export function formatIfsc(parts: IfscParts): string {
  return `${parts.bankCode}${parts.zero}${parts.branchCode}`;
}

/** Full validation with human-readable issues. Used by the validation service and the web app. */
export function validateIfsc(rawInput: string): IfscValidationResult {
  const ifsc = normalizeIfsc(rawInput);
  const issues: IfscValidationIssue[] = [];

  if (ifsc.length === 0) {
    issues.push({ field: 'ifsc', message: 'Enter an IFSC code.' });
  } else if (ifsc.length !== 11) {
    issues.push({
      field: 'ifsc',
      message: `IFSC codes have 11 characters. You entered ${ifsc.length}.`,
    });
  } else if (!IFSC_REGEX.test(ifsc)) {
    issues.push({
      field: 'ifsc',
      message: 'IFSC format: 4 letters, a 0, then 6 letters or digits. Example: HDFC0000001.',
    });
  }

  if (issues.length > 0) {
    return { valid: false, ifsc, parts: null, issues };
  }

  return {
    valid: true,
    ifsc,
    parts: { bankCode: ifsc.slice(0, 4), zero: '0', branchCode: ifsc.slice(5) },
    issues: [],
  };
}
