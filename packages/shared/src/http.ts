import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { BadRequestError, NotFoundError, toErrorEnvelope } from './errors.js';
import type { Logger } from './logger.js';

export interface RequestWithId extends Request {
  requestId?: string;
}

/** Adds a request id and logs one structured line when the response finishes. */
export function createRequestLogger(logger: Logger): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const requestId = req.header('x-request-id') ?? globalThis.crypto.randomUUID();
    (req as RequestWithId).requestId = requestId;
    res.setHeader('x-request-id', requestId);
    const startedAt = performance.now();
    res.on('finish', () => {
      logger.info('request completed', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
      });
    });
    next();
  };
}

/** Wraps async handlers so rejected promises reach the error middleware. */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}

export function createNotFoundHandler(): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    next(new NotFoundError(`Route not found: ${req.method} ${req.path}`));
  };
}

export function createErrorHandler(
  logger: Logger,
): (error: unknown, req: Request, res: Response, next: NextFunction) => void {
  return (error: unknown, req: Request, res: Response, _next: NextFunction): void => {
    const requestId = (req as RequestWithId).requestId;
    const envelope = toErrorEnvelope(error, requestId);

    if (
      error instanceof SyntaxError &&
      'status' in error &&
      (error as { status?: number }).status === 400
    ) {
      const badRequest = new BadRequestError('Request body is not valid JSON');
      const mapped = toErrorEnvelope(badRequest, requestId);
      res.status(badRequest.statusCode).json(mapped);
      return;
    }

    const statusCode =
      'statusCode' in (error as object) ? (error as { statusCode: number }).statusCode : 500;
    if (statusCode >= 500) {
      logger.error('request failed', { requestId, err: error });
    } else {
      logger.warn('request rejected', {
        requestId,
        code: envelope.error.code,
        message: envelope.error.message,
      });
    }
    res.status(statusCode).json(envelope);
  };
}

export function createHealthHandler(
  service: string,
  version: string,
  startedAt: number,
): RequestHandler {
  return (_req: Request, res: Response): void => {
    res.json({
      status: 'ok',
      service,
      version,
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    });
  };
}
