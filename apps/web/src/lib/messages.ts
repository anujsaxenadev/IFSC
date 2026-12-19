import { isAppError, type BankDetails, type ErrorCode } from '@ifsc/shared';

export function describeError(error: unknown): string {
  if (!isAppError(error)) {
    return 'Something went wrong. Check your connection and try again.';
  }
  const messages: Partial<Record<ErrorCode, string>> = {
    NOT_FOUND: 'No bank branch was found for this IFSC code. Check the code and try again.',
    UPSTREAM_TIMEOUT:
      'The bank directory took too long to answer. Check your connection and try again.',
    UPSTREAM_ERROR: 'The bank directory is not reachable right now. Try again in a moment.',
    VALIDATION_ERROR: error.message,
  };
  return messages[error.code] ?? 'Something went wrong. Try again.';
}

export function formatBoolean(value: boolean): string {
  return value ? 'Available' : 'Not available';
}

export interface DetailRow {
  label: string;
  value: string;
}

export function bankDetailRows(details: BankDetails): DetailRow[] {
  const rows: DetailRow[] = [
    { label: 'Bank', value: details.bank },
    { label: 'Branch', value: details.branch },
    { label: 'Address', value: details.address },
    { label: 'City', value: details.city },
    { label: 'District', value: details.district },
    { label: 'State', value: details.state },
    { label: 'MICR code', value: details.micr },
    { label: 'Contact', value: details.contact },
    { label: 'SWIFT code', value: details.swift },
    { label: 'Centre', value: details.centre },
  ];
  return rows.filter((row) => row.value.trim().length > 0);
}
