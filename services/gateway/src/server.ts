import { createLogger, type LogLevel } from '@ifsc/shared';
import { createApp } from './app.js';
import { HttpLookupClient, HttpValidationClient } from './clients.js';
import { createIfscGatewayService } from './service.js';

const port = Number(process.env.PORT) || 4100;
const host = process.env.HOST ?? '127.0.0.1';
const logger = createLogger({
  name: 'gateway',
  level: (process.env.LOG_LEVEL as LogLevel | undefined) ?? 'info',
});
const timeoutMs = Number(process.env.UPSTREAM_TIMEOUT_MS ?? 6000);

const validator = new HttpValidationClient({
  baseUrl: process.env.VALIDATION_SERVICE_URL ?? 'http://127.0.0.1:4102',
  timeoutMs,
  serviceName: 'validation service',
});

const lookup = new HttpLookupClient({
  baseUrl: process.env.LOOKUP_SERVICE_URL ?? 'http://127.0.0.1:4101',
  timeoutMs,
  serviceName: 'lookup service',
});

const gatewayService = createIfscGatewayService({ validator, lookup });
const allowedOrigins = (process.env.CORS_ORIGINS ?? '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = createApp({ logger, gatewayService, allowedOrigins });

app.listen(port, host, () => {
  logger.info('gateway service listening', { host, port });
});
