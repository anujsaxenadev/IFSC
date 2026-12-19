import express, { type Express, type RequestHandler } from 'express';
import {
  asyncHandler,
  createErrorHandler,
  createHealthHandler,
  createNotFoundHandler,
  createRequestLogger,
  type GatewayIfscResponse,
  type Logger,
} from '@ifsc/shared';
import type { IfscGatewayService } from './service.js';

export interface GatewayAppDependencies {
  logger: Logger;
  gatewayService: IfscGatewayService;
  allowedOrigins?: string[];
  version?: string;
  startedAt?: number;
  now?: () => Date;
}

/** Small CORS middleware. Echoes the origin when a list is configured, or allows all. */
export function createCors(allowedOrigins: string[]): RequestHandler {
  const allowAll = allowedOrigins.includes('*');
  return (req, res, next) => {
    const origin = req.header('origin');
    if (allowAll) {
      res.setHeader('access-control-allow-origin', '*');
    } else if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'Origin');
    }
    res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS');
    res.setHeader('access-control-allow-headers', 'content-type,x-request-id');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}

export function createApp(deps: GatewayAppDependencies): Express {
  const {
    logger,
    gatewayService,
    allowedOrigins = ['*'],
    version = '2.0.0',
    startedAt = Date.now(),
    now = () => new Date(),
  } = deps;
  const app = express();
  app.disable('x-powered-by');
  app.use(createCors(allowedOrigins));
  app.use(createRequestLogger(logger));

  app.get('/health', createHealthHandler('gateway', version, startedAt));

  app.get(
    '/api/ifsc/:ifsc',
    asyncHandler(async (req, res) => {
      const rawIfsc = req.params.ifsc;
      const data = await gatewayService.getIfscDetails(typeof rawIfsc === 'string' ? rawIfsc : '');
      const body: GatewayIfscResponse = {
        data,
        meta: { source: 'gateway', timestamp: now().toISOString() },
      };
      res.setHeader('cache-control', 'public, max-age=300');
      res.json(body);
    }),
  );

  app.use(createNotFoundHandler());
  app.use(createErrorHandler(logger));
  return app;
}
