import * as Keychain from 'react-native-keychain';
import DeviceInfo from 'react-native-device-info';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { SecureStorageService } from '../storage/secureStorageService';

export interface DeviceInfo {
  deviceId: string;
  platform: string;
  osVersion: string;
  appVersion: string;
  buildNumber: string;
  deviceName: string;
  model: string;
  brand: string;
  fingerprint: string;
  lastSeen: string;
}

export interface SecureTokenData {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  userId: string;
  deviceId: string;
  sessionId: string;
  encryptionKey: string;
  createdAt: string;
  lastRefresh: string;
}

export interface BiometricConfig {
  enabled: boolean;
  requireBiometricForAccess: boolean;
  lockoutDuration: number; // in minutes
  maxFailedAttempts: number;
}

export interface SecurityMetrics {
  lastLogin: string;
  loginAttempts: number;
  failedAttempts: number;
  lockoutUntil: string | null;
  biometricEnabled: boolean;
  deviceTrusted: boolean;
  tokenRefreshCount: number;
  lastSecurityCheck: string;
}

export class EnhancedSecureAuthService {
  private static readonly KEYCHAIN_SERVICE = 'AgrinovaSecureAuth';
  private static readonly TOKEN_KEY = 'secure_auth_tokens';
  private static readonly DEVICE_KEY = 'device_registration';
  private static readonly BIOMETRIC_CONFIG_KEY = 'biometric_config';
  private static readonly SECURITY_METRICS_KEY = 'security_metrics';
  
  // Security constants
  private static readonly MAX_FAILED_ATTEMPTS = 5;
  private static readonly LOCKOUT_DURATION = 15; // minutes
  private static readonly TOKEN_REFRESH_THRESHOLD = 5; // minutes before expiry

  /**
   * Generate unique device fingerprint
   */
  static async generateDeviceFingerprint(): Promise<DeviceInfo> {
    try {
      const deviceId = await DeviceInfo.getUniqueId();
      const platform = Platform.OS;
      const osVersion = await DeviceInfo.getSystemVersion();
      const appVersion = await DeviceInfo.getVersion();
      const buildNumber = await DeviceInfo.getBuildNumber();
      const deviceName = await DeviceInfo.getDeviceName();
      const model = await DeviceInfo.getModel();
      const brand = await DeviceInfo.getBrand();
      
      // Create device fingerprint from multiple sources
      const fingerprintData = [
        deviceId,
        platform,
        osVersion,
        model,
        brand,
        appVersion,
      ].join('|');
      
      const fingerprint = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        fingerprintData,
        { encoding: Crypto.CryptoEncoding.HEX }
      );

      return {
        deviceId,
        platform,
        osVersion,
        appVersion,
        buildNumber,
        deviceName,
        model,
        brand,
        fingerprint,
        lastSeen: new Date().toISOString(),
      };
    } catch (error) {
      console.error('Failed to generate device fingerprint:', error);
      throw new Error('Device fingerprint generation failed');
    }
  }

  /**
   * Register device with backend and store locally
   */
  static async registerDevice(): Promise<DeviceInfo> {
    try {
      const deviceInfo = await this.generateDeviceFingerprint();
      
      // Store device info securely
      await SecureStorageService.setSecureItem(this.DEVICE_KEY, deviceInfo, {
        requireAuthentication: false,
        keychainService: `${this.KEYCHAIN_SERVICE}-device`,
      });

      console.log('Device registered successfully:', deviceInfo.deviceId);
      return deviceInfo;
    } catch (error) {
      console.error('Device registration failed:', error);
      throw error;
    }
  }

  /**
   * Get registered device info
   */
  static async getDeviceInfo(): Promise<DeviceInfo | null> {
    try {
      return await SecureStorageService.getSecureItem<DeviceInfo>(this.DEVICE_KEY);
    } catch (error) {
      console.error('Failed to get device info:', error);
      return null;
    }
  }

  /**
   * Store authentication tokens securely with enhanced security
   */
  static async storeSecureTokens(tokenData: Partial<SecureTokenData>): Promise<void> {
    try {
      let deviceInfo = await this.getDeviceInfo();
      if (!deviceInfo) {
        deviceInfo = await this.registerDevice();
      }

      // Generate session encryption key
      const encryptionKey = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        `${deviceInfo.fingerprint}${new Date().getTime()}`,
        { encoding: Crypto.CryptoEncoding.HEX }
      );

      const completeTokenData: SecureTokenData = {
        accessToken: tokenData.accessToken || '',
        refreshToken: tokenData.refreshToken || '',
        expiresAt: tokenData.expiresAt || new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        userId: tokenData.userId || '',
        deviceId: deviceInfo.deviceId,
        sessionId: tokenData.sessionId || await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          `${deviceInfo.deviceId}${Date.now()}`,
          { encoding: Crypto.CryptoEncoding.HEX }
        ),
        encryptionKey,
        createdAt: tokenData.createdAt || new Date().toISOString(),
        lastRefresh: new Date().toISOString(),
      };

      // Store in React Native Keychain with biometric protection
      const keychainOptions: Keychain.Options = {
        service: this.KEYCHAIN_SERVICE,
        accessGroup: Platform.OS === 'ios' ? 'group.com.agrinova.mobile' : undefined,
        accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET_OR_DEVICE_PASSCODE,
        authenticationType: Keychain.AUTHENTICATION_TYPE.DEVICE_PASSCODE_OR_BIOMETRICS,
        securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE,
        storage: Keychain.STORAGE_TYPE.KC,
      };

      await Keychain.setInternetCredentials(
        this.TOKEN_KEY,
        completeTokenData.userId,
        JSON.stringify(completeTokenData),
        keychainOptions
      );

      // Update security metrics
      await this.updateSecurityMetrics({
        lastLogin: new Date().toISOString(),
        tokenRefreshCount: 0,
        lastSecurityCheck: new Date().toISOString(),
      });

      console.log('Secure tokens stored successfully');
    } catch (error) {
      console.error('Failed to store secure tokens:', error);
      throw new Error('Secure token storage failed');
    }
  }

  /**
   * Retrieve authentication tokens securely
   */
  static async getSecureTokens(): Promise<SecureTokenData | null> {
    try {
      const biometricConfig = await this.getBiometricConfig();
      
      // Check if biometric authentication is required
      if (biometricConfig.requireBiometricForAccess) {
        const securityCheck = await this.performSecurityCheck();
        if (!securityCheck.passed) {
          throw new Error(securityCheck.reason);
        }
      }

      const credentials = await Keychain.getInternetCredentials(this.TOKEN_KEY, {
        service: this.KEYCHAIN_SERVICE,
        authenticationPrompt: {
          title: 'Autentikasi Diperlukan',
          subtitle: 'Gunakan biometrik untuk mengakses aplikasi',
          description: 'Autentikasi diperlukan untuk mengamankan data Anda',
          fallbackLabel: 'Gunakan PIN',
          negativeText: 'Batal',
        },
      });

      if (!credentials || !credentials.password) {
        return null;
      }

      const tokenData: SecureTokenData = JSON.parse(credentials.password);
      
      // Validate token data integrity
      const isValid = await this.validateTokenIntegrity(tokenData);
      if (!isValid) {
        throw new Error('Token integrity validation failed');
      }

      return tokenData;
    } catch (error) {
      console.error('Failed to retrieve secure tokens:', error);
      
      // Update security metrics on failure
      await this.updateSecurityMetrics({
        failedAttempts: (await this.getSecurityMetrics())?.failedAttempts + 1 || 1,
      });
      
      return null;
    }
  }

  /**
   * Validate token integrity and expiry
   */
  static async validateTokenIntegrity(tokenData: SecureTokenData): Promise<boolean> {
    try {
      // Check token expiry
      const expiresAt = new Date(tokenData.expiresAt);
      const now = new Date();
      
      if (expiresAt <= now) {
        console.log('Token has expired');
        return false;
      }

      // Validate device binding
      const deviceInfo = await this.getDeviceInfo();
      if (!deviceInfo || deviceInfo.deviceId !== tokenData.deviceId) {
        console.log('Device binding validation failed');
        return false;
      }

      // Check if token needs refresh (within threshold)
      const refreshThreshold = new Date(expiresAt.getTime() - this.TOKEN_REFRESH_THRESHOLD * 60 * 1000);
      if (now >= refreshThreshold) {
        console.log('Token needs refresh soon');
        // Don't fail validation, but indicate refresh needed
      }

      return true;
    } catch (error) {
      console.error('Token integrity validation failed:', error);
      return false;
    }
  }

  /**
   * Refresh authentication tokens
   */
  static async refreshSecureTokens(): Promise<boolean> {
    try {
      const currentTokens = await this.getSecureTokens();
      if (!currentTokens) {
        return false;
      }

      // This would typically call the backend refresh endpoint
      // For now, we'll simulate the refresh process
      
      const deviceInfo = await this.getDeviceInfo();
      const newExpiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

      const refreshedTokens: SecureTokenData = {
        ...currentTokens,
        expiresAt: newExpiresAt,
        lastRefresh: new Date().toISOString(),
      };

      await this.storeSecureTokens(refreshedTokens);
      
      // Update security metrics
      const metrics = await this.getSecurityMetrics();
      await this.updateSecurityMetrics({
        tokenRefreshCount: (metrics?.tokenRefreshCount || 0) + 1,
        lastSecurityCheck: new Date().toISOString(),
      });

      console.log('Tokens refreshed successfully');
      return true;
    } catch (error) {
      console.error('Token refresh failed:', error);
      return false;
    }
  }

  /**
   * Clear all secure authentication data
   */
  static async clearSecureAuth(): Promise<void> {
    try {
      // Remove from Keychain
      await Keychain.resetInternetCredentials(this.TOKEN_KEY, {
        service: this.KEYCHAIN_SERVICE,
      });

      // Clear secure storage items
      await SecureStorageService.removeSecureItem(this.DEVICE_KEY);
      await SecureStorageService.removeSecureItem(this.BIOMETRIC_CONFIG_KEY);
      await SecureStorageService.removeSecureItem(this.SECURITY_METRICS_KEY);

      console.log('All secure authentication data cleared');
    } catch (error) {
      console.error('Failed to clear secure auth data:', error);
      throw error;
    }
  }

  /**
   * Configure biometric authentication
   */
  static async setBiometricConfig(config: Partial<BiometricConfig>): Promise<void> {
    try {
      const currentConfig = await this.getBiometricConfig();
      const newConfig: BiometricConfig = {
        ...currentConfig,
        ...config,
      };

      await SecureStorageService.setSecureItem(this.BIOMETRIC_CONFIG_KEY, newConfig);
      console.log('Biometric config updated:', newConfig);
    } catch (error) {
      console.error('Failed to set biometric config:', error);
      throw error;
    }
  }

  /**
   * Get biometric configuration
   */
  static async getBiometricConfig(): Promise<BiometricConfig> {
    try {
      const config = await SecureStorageService.getSecureItem<BiometricConfig>(
        this.BIOMETRIC_CONFIG_KEY
      );
      
      return config || {
        enabled: false,
        requireBiometricForAccess: false,
        lockoutDuration: this.LOCKOUT_DURATION,
        maxFailedAttempts: this.MAX_FAILED_ATTEMPTS,
      };
    } catch (error) {
      console.error('Failed to get biometric config:', error);
      return {
        enabled: false,
        requireBiometricForAccess: false,
        lockoutDuration: this.LOCKOUT_DURATION,
        maxFailedAttempts: this.MAX_FAILED_ATTEMPTS,
      };
    }
  }

  /**
   * Update security metrics
   */
  static async updateSecurityMetrics(updates: Partial<SecurityMetrics>): Promise<void> {
    try {
      const currentMetrics = await this.getSecurityMetrics();
      const newMetrics: SecurityMetrics = {
        ...currentMetrics,
        ...updates,
      };

      await SecureStorageService.setSecureItem(this.SECURITY_METRICS_KEY, newMetrics);
    } catch (error) {
      console.error('Failed to update security metrics:', error);
    }
  }

  /**
   * Get security metrics
   */
  static async getSecurityMetrics(): Promise<SecurityMetrics | null> {
    try {
      return await SecureStorageService.getSecureItem<SecurityMetrics>(
        this.SECURITY_METRICS_KEY
      );
    } catch (error) {
      console.error('Failed to get security metrics:', error);
      return null;
    }
  }

  /**
   * Perform comprehensive security check
   */
  static async performSecurityCheck(): Promise<{ passed: boolean; reason: string }> {
    try {
      const metrics = await this.getSecurityMetrics();
      const biometricConfig = await this.getBiometricConfig();
      
      // Check if device is locked out
      if (metrics?.lockoutUntil) {
        const lockoutUntil = new Date(metrics.lockoutUntil);
        if (new Date() < lockoutUntil) {
          const remainingMinutes = Math.ceil((lockoutUntil.getTime() - Date.now()) / 60000);
          return {
            passed: false,
            reason: `Device locked. Try again in ${remainingMinutes} minutes.`,
          };
        }
      }

      // Check failed attempts
      if (metrics?.failedAttempts >= biometricConfig.maxFailedAttempts) {
        const lockoutUntil = new Date(Date.now() + biometricConfig.lockoutDuration * 60 * 1000);
        await this.updateSecurityMetrics({
          lockoutUntil: lockoutUntil.toISOString(),
        });
        
        return {
          passed: false,
          reason: `Too many failed attempts. Device locked for ${biometricConfig.lockoutDuration} minutes.`,
        };
      }

      // Check device binding
      const deviceInfo = await this.getDeviceInfo();
      if (!deviceInfo) {
        return {
          passed: false,
          reason: 'Device not registered. Please re-authenticate.',
        };
      }

      return { passed: true, reason: 'Security check passed' };
    } catch (error) {
      console.error('Security check failed:', error);
      return { passed: false, reason: 'Security check failed' };
    }
  }

  /**
   * Check if keychain/secure storage is available
   */
  static async checkSecurityCapabilities(): Promise<{
    keychainAvailable: boolean;
    biometricAvailable: boolean;
    securityLevel: 'HIGH' | 'MEDIUM' | 'LOW';
    features: string[];
  }> {
    const features: string[] = [];
    let securityLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';

    try {
      // Check Keychain availability
      const keychainAvailable = await Keychain.getSupportedBiometryType();
      const biometricAvailable = keychainAvailable !== null;

      if (keychainAvailable) {
        features.push(`Keychain (${keychainAvailable})`);
        securityLevel = 'MEDIUM';
      }

      if (biometricAvailable) {
        features.push('Biometric Authentication');
        securityLevel = 'HIGH';
      }

      // Check secure hardware
      const secureStorageTest = await SecureStorageService.testSecureStorage();
      if (secureStorageTest.features.encryption) {
        features.push('Hardware Encryption');
      }

      if (secureStorageTest.features.authentication) {
        features.push('Hardware Authentication');
        securityLevel = 'HIGH';
      }

      return {
        keychainAvailable: !!keychainAvailable,
        biometricAvailable,
        securityLevel,
        features,
      };
    } catch (error) {
      console.error('Failed to check security capabilities:', error);
      return {
        keychainAvailable: false,
        biometricAvailable: false,
        securityLevel: 'LOW',
        features: [],
      };
    }
  }

  /**
   * Validate device integrity (jailbreak/root detection)
   */
  static async validateDeviceIntegrity(): Promise<{
    isCompromised: boolean;
    reasons: string[];
  }> {
    const reasons: string[] = [];

    try {
      // Check if device is rooted/jailbroken
      const isEmulator = await DeviceInfo.isEmulator();
      if (isEmulator) {
        reasons.push('Running on emulator');
      }

      // For production, you'd want to add more sophisticated checks:
      // - Check for root/jailbreak detection
      // - Verify app signature
      // - Check for debugging tools
      // - Validate system integrity
      
      return {
        isCompromised: reasons.length > 0,
        reasons,
      };
    } catch (error) {
      console.error('Device integrity check failed:', error);
      return {
        isCompromised: true,
        reasons: ['Integrity check failed'],
      };
    }
  }
}