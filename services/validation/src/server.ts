import { createLogger, type LogLevel } from '@ifsc/shared';
import { createApp } from './app.js';
import { createIfscValidationService } from './service.js';

const port = Number(process.env.PORT) || 4102;
const host = process.env.HOST ?? '127.0.0.1';
const logger = createLogger({
  name: 'validation',
  level: (process.env.LOG_LEVEL as LogLevel | undefined) ?? 'info',
});

const app = createApp({ logger, validationService: createIfscValidationService() });

app.listen(port, host, () => {
  logger.info('validation service listening', { host, port });
});
