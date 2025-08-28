export interface Environment {
  name: string;
  apiUrl: string;
  websocketUrl: string;
  enableLogging: boolean;
  enableAnalytics: boolean;
  pushNotificationKey: string;
  cryptoKey: string;
  offlineMode: boolean;
  syncInterval: number;
  maxRetries: number;
  timeout: number;
  debugMode: boolean;
  cacheSize: number;
  enableBiometric: boolean;
  enableQRScanner: boolean;
  version: string;
  buildNumber: string;
}

const baseConfig: Partial<Environment> = {
  syncInterval: 30000, // 30 seconds
  maxRetries: 3,
  timeout: 10000, // 10 seconds
  cacheSize: 50 * 1024 * 1024, // 50MB
  enableBiometric: true,
  enableQRScanner: true,
};

export const environments: { [key: string]: Environment } = {
  development: {
    ...baseConfig,
    name: 'development',
    apiUrl: 'http://192.168.1.100:3000/api',
    websocketUrl: 'ws://192.168.1.100:3000',
    enableLogging: true,
    enableAnalytics: false,
    pushNotificationKey: 'dev-push-key',
    cryptoKey: 'dev-crypto-key-32-characters-long',
    offlineMode: true,
    debugMode: true,
    version: '1.0.0-dev',
    buildNumber: '1',
  },
  staging: {
    ...baseConfig,
    name: 'staging',
    apiUrl: 'https://staging-api.agrinova.com/api',
    websocketUrl: 'wss://staging-api.agrinova.com',
    enableLogging: true,
    enableAnalytics: true,
    pushNotificationKey: 'staging-push-key',
    cryptoKey: 'staging-crypto-key-32-characters-long',
    offlineMode: true,
    debugMode: false,
    version: '1.0.0-staging',
    buildNumber: '2',
  },
  production: {
    ...baseConfig,
    name: 'production',
    apiUrl: 'https://api.agrinova.com/api',
    websocketUrl: 'wss://api.agrinova.com',
    enableLogging: false,
    enableAnalytics: true,
    pushNotificationKey: 'prod-push-key',
    cryptoKey: 'prod-crypto-key-32-characters-long',
    offlineMode: true,
    debugMode: false,
    version: '1.0.0',
    buildNumber: '3',
  },
};

// Get current environment based on build configuration
export const getCurrentEnvironment = (): Environment => {
  const env = process.env.EXPO_PUBLIC_ENV || 'development';
  return environments[env] || environments.development;
};

// Environment-specific configurations for offline-first architecture
export const getOfflineConfig = (env: Environment) => ({
  dbVersion: 1,
  dbName: `agrinova_${env.name}.db`,
  syncBatchSize: env.name === 'production' ? 100 : 50,
  conflictResolution: 'server_wins',
  retentionDays: env.name === 'production' ? 90 : 30,
  backgroundSyncEnabled: true,
  compressionEnabled: env.name === 'production',
});
