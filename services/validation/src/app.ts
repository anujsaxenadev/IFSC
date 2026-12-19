import express, { type Express } from 'express';
import {
  BadRequestError,
  IfscCodeParamSchema,
  ValidationRequestSchema,
  ValidationError,
  asyncHandler,
  createErrorHandler,
  createHealthHandler,
  createNotFoundHandler,
  createRequestLogger,
  type Logger,
} from '@ifsc/shared';
import type { IfscValidationService } from './service.js';

export interface ValidationAppDependencies {
  logger: Logger;
  validationService: IfscValidationService;
  version?: string;
  startedAt?: number;
}

export function createApp(deps: ValidationAppDependencies): Express {
  const { logger, validationService, version = '2.0.0', startedAt = Date.now() } = deps;
  const app = express();
  app.disable('x-powered-by');
  app.use(createRequestLogger(logger));
  app.use(express.json({ limit: '16kb' }));

  app.get('/health', createHealthHandler('validation', version, startedAt));

  app.get(
    '/validate/:ifsc',
    asyncHandler(async (req, res) => {
      const parsed = IfscCodeParamSchema.safeParse(req.params.ifsc);
      if (!parsed.success) {
        throw new ValidationError('Invalid IFSC code', parsed.error.issues);
      }
      res.json(validationService.validate(parsed.data));
    }),
  );

  app.post(
    '/validate',
    asyncHandler(async (req, res) => {
      const parsed = ValidationRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new BadRequestError(
          'Request body must include an "ifsc" string',
          parsed.error.issues,
        );
      }
      res.json(validationService.validate(parsed.data.ifsc));
    }),
  );

  app.use(createNotFoundHandler());
  app.use(createErrorHandler(logger));
  return app;
}
