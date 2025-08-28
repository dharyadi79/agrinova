import { WinstonModuleOptions } from 'nest-winston';
import * as winston from 'winston';
import * as DailyRotateFile from 'winston-daily-rotate-file';

const { combine, timestamp, printf, colorize, errors } = winston.format;

// Custom log format
const logFormat = printf(({ level, message, timestamp, stack, context, ...meta }) => {
  const metaString = Object.keys(meta).length ? JSON.stringify(meta) : '';
  const contextString = context ? `[${context}]` : '';
  return `${timestamp} ${level} ${contextString} ${stack || message} ${metaString}`;
});

export const LoggerConfig: WinstonModuleOptions = {
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    logFormat,
  ),
  transports: [
    // Console transport
    new winston.transports.Console({
      format: combine(
        colorize({ all: true }),
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        logFormat,
      ),
    }),

    // File transports (only in production or when enabled)
    ...(process.env.LOG_FILE_ENABLED === 'true' ? [
      // Error logs
      new DailyRotateFile({
        filename: `${process.env.LOG_FILE_PATH || './logs'}/error-%DATE%.log`,
        datePattern: 'YYYY-MM-DD',
        level: 'error',
        maxSize: '20m',
        maxFiles: '14d',
        format: combine(
          timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          errors({ stack: true }),
          logFormat,
        ),
      }),

      // Combined logs
      new DailyRotateFile({
        filename: `${process.env.LOG_FILE_PATH || './logs'}/combined-%DATE%.log`,
        datePattern: 'YYYY-MM-DD',
        maxSize: '20m',
        maxFiles: '30d',
        format: combine(
          timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          logFormat,
        ),
      }),

      // HTTP access logs
      new DailyRotateFile({
        filename: `${process.env.LOG_FILE_PATH || './logs'}/access-%DATE%.log`,
        datePattern: 'YYYY-MM-DD',
        maxSize: '20m',
        maxFiles: '30d',
        level: 'http',
      }),
    ] : []),
  ],
  
  // Exception handling
  exceptionHandlers: [
    new winston.transports.Console({
      format: combine(
        colorize({ all: true }),
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        logFormat,
      ),
    }),
    ...(process.env.LOG_FILE_ENABLED === 'true' ? [
      new DailyRotateFile({
        filename: `${process.env.LOG_FILE_PATH || './logs'}/exceptions-%DATE%.log`,
        datePattern: 'YYYY-MM-DD',
        maxSize: '20m',
        maxFiles: '30d',
      }),
    ] : []),
  ],

  // Rejection handling
  rejectionHandlers: [
    new winston.transports.Console({
      format: combine(
        colorize({ all: true }),
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        logFormat,
      ),
    }),
    ...(process.env.LOG_FILE_ENABLED === 'true' ? [
      new DailyRotateFile({
        filename: `${process.env.LOG_FILE_PATH || './logs'}/rejections-%DATE%.log`,
        datePattern: 'YYYY-MM-DD',
        maxSize: '20m',
        maxFiles: '30d',
      }),
    ] : []),
  ],
};