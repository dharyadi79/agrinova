// Runtime configuration detection untuk production debugging

export interface RuntimeConfig {
  apiUrl: string;
  environment: string;
  siteUrl: string;
  debug: boolean;
  useSecureStorage: boolean;
  tokenExpiryMinutes: number;
  refreshTokenBeforeExpiryMinutes: number;
}

export function getRuntimeConfig(): RuntimeConfig {
  // Detect environment
  const isProduction = process.env.NODE_ENV === 'production';
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  // Get current hostname to determine environment
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const isProductionDomain = hostname === 'agronomi.kskgroup.web.id';
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
  
  // Determine API URL based on current domain
  let apiUrl: string;
  
  if (isProductionDomain) {
    // Force production API when on production domain
    apiUrl = 'https://api.kskgroup.web.id/api/v1';
  } else if (isLocalhost) {
    // Use environment variable or default to local development API
    apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';
  } else {
    // Fallback to environment variable
    apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';
  }
  
  const config: RuntimeConfig = {
    apiUrl,
    environment: isProduction ? 'production' : isDevelopment ? 'development' : 'unknown',
    siteUrl: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
    debug: !isProduction || isLocalhost, // Enable debug on development or localhost
    useSecureStorage: process.env.NEXT_PUBLIC_USE_SECURE_STORAGE === 'true' || isProduction,
    tokenExpiryMinutes: parseInt(process.env.NEXT_PUBLIC_TOKEN_EXPIRY_MINUTES || '15'),
    refreshTokenBeforeExpiryMinutes: parseInt(process.env.NEXT_PUBLIC_REFRESH_BEFORE_EXPIRY_MINUTES || '2'),
  };
  
  // Log configuration in browser
  if (typeof window !== 'undefined') {
    console.group('🔧 Runtime Configuration');
    console.log('🌐 Hostname:', hostname);
    console.log('🏠 Environment:', config.environment);
    console.log('🔗 API URL:', config.apiUrl);
    console.log('📍 Site URL:', config.siteUrl);
    console.log('🐛 Debug Mode:', config.debug);
    console.log('🔒 Secure Storage:', config.useSecureStorage);
    console.log('⏱️ Token Expiry:', config.tokenExpiryMinutes, 'minutes');
    console.log('🔄 Refresh Before Expiry:', config.refreshTokenBeforeExpiryMinutes, 'minutes');
    console.log('📦 NODE_ENV:', process.env.NODE_ENV);
    console.log('🔑 NEXT_PUBLIC_API_URL:', process.env.NEXT_PUBLIC_API_URL);
    console.groupEnd();
  }
  
  return config;
}

// Export singleton
export const runtimeConfig = getRuntimeConfig();