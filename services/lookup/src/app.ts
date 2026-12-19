import express, { type Express } from 'express';
import {
  IfscCodeParamSchema,
  ValidationError,
  asyncHandler,
  createErrorHandler,
  createHealthHandler,
  createNotFoundHandler,
  createRequestLogger,
  type IfscLookupPort,
  type Logger,
  type LookupResponse,
} from '@ifsc/shared';

export interface LookupAppDependencies {
  logger: Logger;
  lookup: IfscLookupPort;
  version?: string;
  startedAt?: number;
  now?: () => Date;
}

export function createApp(deps: LookupAppDependencies): Express {
  const {
    logger,
    lookup,
    version = '2.0.0',
    startedAt = Date.now(),
    now = () => new Date(),
  } = deps;
  const app = express();
  app.disable('x-powered-by');
  app.use(createRequestLogger(logger));

  app.get('/health', createHealthHandler('lookup', version, startedAt));

  app.get(
    '/lookup/:ifsc',
    asyncHandler(async (req, res) => {
      const parsed = IfscCodeParamSchema.safeParse(req.params.ifsc);
      if (!parsed.success) {
        throw new ValidationError('Invalid IFSC code', parsed.error.issues);
      }
      const data = await lookup.lookup(parsed.data);
      const body: LookupResponse = {
        data,
        meta: { source: 'lookup', timestamp: now().toISOString() },
      };
      res.json(body);
    }),
  );

  app.use(createNotFoundHandler());
  app.use(createErrorHandler(logger));
  return app;
}
