export const configuration = () => {
  const config = {
  // Environment
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3001,
  apiPrefix: process.env.API_PREFIX || 'api/v1',
  appUrl: process.env.APP_URL || 'http://localhost:3001',
  
  // Application Info
  app: {
    name: process.env.APP_NAME || 'Agrinova API',
    version: process.env.APP_VERSION || '1.0.0',
    description: process.env.APP_DESCRIPTION || 'Palm oil harvest management system API',
  },

  // Database
  database: {
    url: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'true',
    sslRejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false',
  },

  // Events Configuration (in-memory instead of Redis)
  events: {
    useInMemory: process.env.USE_IN_MEMORY_EVENTS === 'true' || true,
    maxListeners: parseInt(process.env.MAX_EVENT_LISTENERS, 10) || 100,
  },

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRATION || '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRATION || '7d',
  },


  // CORS
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
    methods: process.env.CORS_METHODS?.split(',') || ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    credentials: process.env.CORS_CREDENTIALS === 'true' || false,
  },

  // File Upload
  fileUpload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 10485760, // 10MB
    uploadDest: process.env.UPLOAD_DEST || './uploads',
  },

  // Firebase
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID,
    privateKey: process.env.FIREBASE_PRIVATE_KEY,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  },

  // Email
  email: {
    smtp: {
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT, 10) || 587,
      user: process.env.SMTP_USER,
      password: process.env.SMTP_PASSWORD,
    },
    from: process.env.EMAIL_FROM || 'noreply@agrinova.com',
  },

  // Security
  security: {
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS, 10) || 12,
    maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS, 10) || 5,
    accountLockTime: parseInt(process.env.ACCOUNT_LOCK_TIME, 10) || 900000, // 15 minutes
    sessionTimeout: parseInt(process.env.SESSION_TIMEOUT, 10) || 900000, // 15 minutes
  },

  // Rate Limiting
  rateLimit: {
    ttl: parseInt(process.env.RATE_LIMIT_TTL, 10) || 60000, // 1 minute
    max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,
  },

  // Offline Authentication
  offline: {
    tokenExpiry: parseInt(process.env.OFFLINE_TOKEN_EXPIRY, 10) || 604800000, // 7 days
    maxDuration: parseInt(process.env.MAX_OFFLINE_DURATION, 10) || 604800000, // 7 days
  },

  // PKS Integration
  pks: {
    apiUrl: process.env.PKS_API_URL,
    apiKey: process.env.PKS_API_KEY,
    webhookSecret: process.env.PKS_WEBHOOK_SECRET,
  },

  // Monitoring
  monitoring: {
    logLevel: process.env.LOG_LEVEL || 'info',
    logFileEnabled: process.env.LOG_FILE_ENABLED === 'true',
    logFilePath: process.env.LOG_FILE_PATH || './logs',
  },

  // Development
  development: {
    swaggerEnabled: process.env.SWAGGER_ENABLED === 'true',
    devToolsEnabled: process.env.DEV_TOOLS_ENABLED === 'true',
  },
};

  // Log loaded configuration in development
  if (config.nodeEnv === 'development' || process.env.DEBUG_CONFIG === 'true') {
    console.log('\n🔧 Configuration Factory Called');
    console.log(`📊 Config Object Keys: ${Object.keys(config).length}`);
    console.log(`🌍 Environment: ${config.nodeEnv}`);
    console.log(`🚀 Port: ${config.port}`);
    console.log(`🔗 API Prefix: ${config.apiPrefix}`);
    console.log(`🌐 App URL: ${config.appUrl}`);
    
    // Log which environment variables were actually loaded
    const envVarsLoaded = [];
    if (process.env.DATABASE_URL) envVarsLoaded.push('DATABASE_URL');
    if (process.env.JWT_SECRET) envVarsLoaded.push('JWT_SECRET');
    if (process.env.FIREBASE_PROJECT_ID) envVarsLoaded.push('FIREBASE_PROJECT_ID');
    if (process.env.CORS_ORIGIN) envVarsLoaded.push('CORS_ORIGIN');
    
    console.log(`📋 Environment Variables Loaded: ${envVarsLoaded.join(', ') || 'None from .env files'}`);
  }

  return config;
};