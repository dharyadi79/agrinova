import * as Joi from 'joi';

export const validationSchema = Joi.object({
  // Environment
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3001),
  API_PREFIX: Joi.string().default('api/v1'),

  // Database
  DATABASE_URL: Joi.string().required(),

  // JWT
  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRATION: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().required(),
  JWT_REFRESH_EXPIRATION: Joi.string().default('7d'),


  // CORS
  CORS_ORIGIN: Joi.string().default('http://localhost:3000'),

  // File Upload
  MAX_FILE_SIZE: Joi.number().default(10485760),
  UPLOAD_DEST: Joi.string().default('./uploads'),

  // Firebase
  FIREBASE_PROJECT_ID: Joi.string().when('NODE_ENV', {
    is: 'production',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  FIREBASE_PRIVATE_KEY: Joi.string().when('NODE_ENV', {
    is: 'production',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  FIREBASE_CLIENT_EMAIL: Joi.string().when('NODE_ENV', {
    is: 'production',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),

  // Email
  SMTP_HOST: Joi.string().optional(),
  SMTP_PORT: Joi.number().default(587),
  SMTP_USER: Joi.string().optional(),
  SMTP_PASSWORD: Joi.string().optional(),
  EMAIL_FROM: Joi.string().email().default('noreply@agrinova.com'),

  // Security
  BCRYPT_ROUNDS: Joi.number().min(10).max(15).default(12),
  MAX_LOGIN_ATTEMPTS: Joi.number().default(5),
  ACCOUNT_LOCK_TIME: Joi.number().default(900000),
  SESSION_TIMEOUT: Joi.number().default(900000),

  // Rate Limiting
  RATE_LIMIT_TTL: Joi.number().default(60000),
  RATE_LIMIT_MAX: Joi.number().default(100),

  // Offline Authentication
  OFFLINE_TOKEN_EXPIRY: Joi.number().default(604800000),
  MAX_OFFLINE_DURATION: Joi.number().default(604800000),

  // PKS Integration
  PKS_API_URL: Joi.string().uri().optional(),
  PKS_API_KEY: Joi.string().optional(),
  PKS_WEBHOOK_SECRET: Joi.string().optional(),

  // Monitoring
  LOG_LEVEL: Joi.string().valid('error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly').default('info'),
  LOG_FILE_ENABLED: Joi.boolean().default(false),
  LOG_FILE_PATH: Joi.string().default('./logs'),

  // Development
  SWAGGER_ENABLED: Joi.boolean().default(false),
  DEV_TOOLS_ENABLED: Joi.boolean().default(false),
});