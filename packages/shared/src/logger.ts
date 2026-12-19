export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

export type LogFields = Record<string, unknown>;

export interface Logger {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child(bindings: LogFields): Logger;
}

export interface LoggerOptions {
  name: string;
  level?: LogLevel;
  sink?: (line: string) => void;
  base?: LogFields;
}

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

function defaultSink(line: string): void {
  if (typeof process !== 'undefined' && process.stdout?.write) {
    process.stdout.write(`${line}\n`);
  } else {
    console.log(line);
  }
}

function serializeError(value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  return value;
}

/** Structured JSON logger. Logs one JSON object per line. */
export function createLogger(options: LoggerOptions): Logger {
  const threshold = LEVEL_WEIGHT[options.level ?? 'info'];
  const sink = options.sink ?? defaultSink;
  const base: LogFields = { ...options.base };

  const write = (level: Exclude<LogLevel, 'silent'>, message: string, fields?: LogFields): void => {
    if (LEVEL_WEIGHT[level] < threshold) return;
    const entry: LogFields = {
      ...base,
      level,
      time: new Date().toISOString(),
      service: options.name,
      message,
    };
    if (fields) {
      for (const [key, value] of Object.entries(fields)) {
        entry[key] = key === 'err' || key === 'error' ? serializeError(value) : value;
      }
    }
    sink(JSON.stringify(entry));
  };

  return {
    debug: (message, fields) => write('debug', message, fields),
    info: (message, fields) => write('info', message, fields),
    warn: (message, fields) => write('warn', message, fields),
    error: (message, fields) => write('error', message, fields),
    child: (bindings) =>
      createLogger({
        name: options.name,
        level: options.level,
        sink,
        base: { ...base, ...bindings },
      }),
  };
}

export function errorToLogValue(error: unknown): unknown {
  return serializeError(error);
}
