export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'IFSC_NOT_FOUND'
  | 'UPSTREAM_ERROR'
  | 'UPSTREAM_TIMEOUT'
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR';

export interface ErrorBody {
  code: ErrorCode;
  message: string;
  details?: unknown;
}

export interface ErrorEnvelope {
  error: ErrorBody;
  requestId?: string;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(statusCode: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Invalid IFSC code', details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details?: unknown) {
    super(404, 'NOT_FOUND', message, details);
  }
}

export class UpstreamError extends AppError {
  constructor(message = 'Upstream service failed', details?: unknown) {
    super(502, 'UPSTREAM_ERROR', message, details);
  }
}

export class UpstreamTimeoutError extends AppError {
  constructor(message = 'Upstream service timed out', details?: unknown) {
    super(504, 'UPSTREAM_TIMEOUT', message, details);
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function toErrorEnvelope(error: unknown, requestId?: string): ErrorEnvelope {
  if (isAppError(error)) {
    const envelope: ErrorEnvelope = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    };
    if (requestId) envelope.requestId = requestId;
    return envelope;
  }

  const envelope: ErrorEnvelope = {
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
  };
  if (requestId) envelope.requestId = requestId;
  return envelope;
}
