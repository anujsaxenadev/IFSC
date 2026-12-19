import { RazorpayIfscClient, createLogger, type LogLevel } from '@ifsc/shared';
import { createApp } from './app.js';
import { CachingLookupClient } from './cache.js';

const port = Number(process.env.PORT) || 4101;
const host = process.env.HOST ?? '127.0.0.1';
const logger = createLogger({
  name: 'lookup',
  level: (process.env.LOG_LEVEL as LogLevel | undefined) ?? 'info',
});

const upstream = new RazorpayIfscClient({
  baseUrl: process.env.RAZORPAY_BASE_URL ?? 'https://ifsc.razorpay.com',
  timeoutMs: Number(process.env.RAZORPAY_TIMEOUT_MS ?? 8000),
  logger: logger.child({ component: 'razorpay-client' }),
});

const lookup = new CachingLookupClient(upstream, {
  ttlMs: Number(process.env.CACHE_TTL_MS ?? 10 * 60 * 1000),
  maxEntries: Number(process.env.CACHE_MAX_ENTRIES ?? 500),
});

const app = createApp({ logger, lookup });

app.listen(port, host, () => {
  logger.info('lookup service listening', { host, port });
});
