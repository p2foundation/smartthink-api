import pino from 'pino';
import { LoggerOptions } from 'pino';

const isDevelopment = process.env.NODE_ENV === 'development';

export const loggerConfig: LoggerOptions = {
  level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
  formatters: {
    level: (label) => ({ level: label }),
    log: (object) => {
      if (object.err && object.err instanceof Error) {
        object.err = {
          type: object.err.constructor.name,
          message: object.err.message,
          stack: object.err.stack,
        };
      }
      return object;
    },
  },
  base: {
    pid: process.pid,
    hostname: require('os').hostname(),
    service: 'smartthink-api',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  ...(isDevelopment
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            levelFirst: true,
            translateTime: 'HH:MM:ss Z',
            messageFormat: '{reqId} [{context}] {msg}',
          },
        },
      }
    : {}),
};
