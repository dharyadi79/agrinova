import * as LocalAuthentication from 'expo-local-authentication';
import * as Crypto from 'expo-crypto';
import { StorageService } from '../storage/storageService';
import { OfflineAuthService } from './offlineAuthService';
import { LoginRequest } from '../../../../domains/auth/entities/User';

export interface BiometricAuthConfig {
  promptMessage: string;
  cancelLabel: string;
  fallbackLabel: string;
  disableDeviceFallback?: boolean;
}

export interface BiometricCredentials {
  email: string;
  encryptedPassword: string;
  iv: string;
  biometricKey: string;
  createdAt: string;
  lastUsed: string;
}

export class BiometricAuthService {
  private static readonly BIOMETRIC_KEY_PREFIX = 'biometric_auth_';
  private static readonly MASTER_KEY = 'biometric_master_key';

  /**
   * Check if biometric authentication is supported and enrolled
   */
  static async isBiometricSupported(): Promise<{
    isSupported: boolean;
    isEnrolled: boolean;
    availableTypes: LocalAuthentication.AuthenticationType[];
  }> {
    try {
      const isSupported = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const availableTypes = await LocalAuthentication.supportedAuthenticationTypesAsync();

      return {
        isSupported,
        isEnrolled,
        availableTypes
      };
    } catch (error) {
      console.error('Failed to check biometric support:', error);
      return {
        isSupported: false,
        isEnrolled: false,
        availableTypes: []
      };
    }
  }

  /**
   * Get biometric authentication types as readable strings
   */
  static getBiometricTypeNames(types: LocalAuthentication.AuthenticationType[]): string[] {
    const typeNames: string[] = [];
    
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      typeNames.push('Sidik Jari');
    }
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      typeNames.push('Pengenalan Wajah');
    }
    if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      typeNames.push('Iris');
    }

    return typeNames;
  }

  /**
   * Generate or retrieve master key for encryption
   */
  private static async getMasterKey(): Promise<string> {
    let masterKey = await StorageService.getItem<string>(this.MASTER_KEY);
    
    if (!masterKey) {
      // Generate new master key
      const randomBytes = await Crypto.getRandomBytesAsync(32);
      masterKey = Array.from(randomBytes, byte => byte.toString(16).padStart(2, '0')).join('');
      await StorageService.setItem(this.MASTER_KEY, masterKey);
    }

    return masterKey;
  }

  /**
   * Encrypt password for biometric storage
   */
  private static async encryptPassword(password: string): Promise<{
    encryptedPassword: string;
    iv: string;
  }> {
    const masterKey = await this.getMasterKey();
    const iv = await Crypto.getRandomBytesAsync(16);
    const ivHex = Array.from(iv, byte => byte.toString(16).padStart(2, '0')).join('');
    
    // Simple XOR encryption (in production, use proper AES encryption)
    const passwordBytes = new TextEncoder().encode(password);
    const keyBytes = new TextEncoder().encode(masterKey);
    
    const encrypted = passwordBytes.map((byte, index) => 
      byte ^ keyBytes[index % keyBytes.length] ^ iv[index % iv.length]
    );
    
    const encryptedHex = Array.from(encrypted, byte => byte.toString(16).padStart(2, '0')).join('');

    return {
      encryptedPassword: encryptedHex,
      iv: ivHex
    };
  }

  /**
   * Decrypt password from biometric storage
   */
  private static async decryptPassword(encryptedPassword: string, iv: string): Promise<string> {
    try {
      const masterKey = await this.getMasterKey();
      const encryptedBytes = encryptedPassword.match(/.{2}/g)?.map(byte => parseInt(byte, 16)) || [];
      const ivBytes = iv.match(/.{2}/g)?.map(byte => parseInt(byte, 16)) || [];
      const keyBytes = new TextEncoder().encode(masterKey);
      
      const decrypted = encryptedBytes.map((byte, index) => 
        byte ^ keyBytes[index % keyBytes.length] ^ ivBytes[index % ivBytes.length]
      );
      
      return new TextDecoder().decode(new Uint8Array(decrypted));
    } catch (error) {
      console.error('Failed to decrypt password:', error);
      throw new Error('Failed to decrypt stored credentials');
    }
  }

  /**
   * Store credentials for biometric authentication
   */
  static async storeBiometricCredentials(email: string, password: string): Promise<void> {
    try {
      const biometricSupport = await this.isBiometricSupported();
      
      if (!biometricSupport.isSupported || !biometricSupport.isEnrolled) {
        throw new Error('Biometric authentication not available');
      }

      // Authenticate user before storing credentials
      const authResult = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Autentikasi untuk menyimpan kredensial',
        cancelLabel: 'Batal',
        fallbackLabel: 'Gunakan PIN',
      });

      if (!authResult.success) {
        throw new Error('Biometric authentication failed');
      }

      const { encryptedPassword, iv } = await this.encryptPassword(password);
      const biometricKey = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        email + new Date().toISOString(),
        { encoding: Crypto.CryptoEncoding.HEX }
      );

      const credentials: BiometricCredentials = {
        email,
        encryptedPassword,
        iv,
        biometricKey,
        createdAt: new Date().toISOString(),
        lastUsed: new Date().toISOString()
      };

      await StorageService.setItem(`${this.BIOMETRIC_KEY_PREFIX}${email}`, credentials);
      await StorageService.setItem('biometric_enabled_user', email);

      console.log('Biometric credentials stored successfully');
    } catch (error) {
      console.error('Failed to store biometric credentials:', error);
      throw error;
    }
  }

  /**
   * Authenticate using biometric and return credentials
   */
  static async authenticateWithBiometric(
    email?: string,
    config?: BiometricAuthConfig
  ): Promise<LoginRequest | null> {
    try {
      const biometricSupport = await this.isBiometricSupported();
      
      if (!biometricSupport.isSupported || !biometricSupport.isEnrolled) {
        throw new Error('Biometric authentication not available');
      }

      // If no email provided, get the last biometric user
      const targetEmail = email || await StorageService.getItem<string>('biometric_enabled_user');
      
      if (!targetEmail) {
        throw new Error('No biometric credentials found');
      }

      // Check if biometric credentials exist
      const credentials = await StorageService.getItem<BiometricCredentials>(
        `${this.BIOMETRIC_KEY_PREFIX}${targetEmail}`
      );

      if (!credentials) {
        throw new Error('No biometric credentials found for this user');
      }

      // Perform biometric authentication
      const defaultConfig: BiometricAuthConfig = {
        promptMessage: 'Login dengan biometrik',
        cancelLabel: 'Batal',
        fallbackLabel: 'Gunakan password',
        disableDeviceFallback: false
      };

      const authConfig = { ...defaultConfig, ...config };
      
      const authResult = await LocalAuthentication.authenticateAsync({
        promptMessage: authConfig.promptMessage,
        cancelLabel: authConfig.cancelLabel,
        fallbackLabel: authConfig.fallbackLabel,
        disableDeviceFallback: authConfig.disableDeviceFallback,
      });

      if (!authResult.success) {
        console.log('Biometric authentication cancelled or failed');
        return null;
      }

      // Decrypt password
      const decryptedPassword = await this.decryptPassword(
        credentials.encryptedPassword,
        credentials.iv
      );

      // Update last used timestamp
      credentials.lastUsed = new Date().toISOString();
      await StorageService.setItem(`${this.BIOMETRIC_KEY_PREFIX}${targetEmail}`, credentials);

      return {
        email: targetEmail,
        password: decryptedPassword
      };

    } catch (error) {
      console.error('Biometric authentication failed:', error);
      throw error;
    }
  }

  /**
   * Check if biometric credentials exist for a user
   */
  static async hasBiometricCredentials(email: string): Promise<boolean> {
    try {
      const credentials = await StorageService.getItem<BiometricCredentials>(
        `${this.BIOMETRIC_KEY_PREFIX}${email}`
      );
      return credentials !== null;
    } catch (error) {
      console.error('Failed to check biometric credentials:', error);
      return false;
    }
  }

  /**
   * Remove biometric credentials for a user
   */
  static async removeBiometricCredentials(email: string): Promise<void> {
    try {
      await StorageService.removeItem(`${this.BIOMETRIC_KEY_PREFIX}${email}`);
      
      // If this was the enabled user, clear that too
      const enabledUser = await StorageService.getItem<string>('biometric_enabled_user');
      if (enabledUser === email) {
        await StorageService.removeItem('biometric_enabled_user');
      }

      console.log('Biometric credentials removed for user:', email);
    } catch (error) {
      console.error('Failed to remove biometric credentials:', error);
      throw error;
    }
  }

  /**
   * Clear all biometric credentials
   */
  static async clearAllBiometricCredentials(): Promise<void> {
    try {
      // This is a simplified cleanup - in production, you'd want to enumerate all keys
      await StorageService.removeItem('biometric_enabled_user');
      await StorageService.removeItem(this.MASTER_KEY);
      
      console.log('All biometric credentials cleared');
    } catch (error) {
      console.error('Failed to clear biometric credentials:', error);
      throw error;
    }
  }

  /**
   * Get biometric authentication statistics
   */
  static async getBiometricStats(): Promise<{
    isEnabled: boolean;
    enabledUser: string | null;
    lastUsed: string | null;
    createdAt: string | null;
  }> {
    try {
      const enabledUser = await StorageService.getItem<string>('biometric_enabled_user');
      
      if (!enabledUser) {
        return {
          isEnabled: false,
          enabledUser: null,
          lastUsed: null,
          createdAt: null
        };
      }

      const credentials = await StorageService.getItem<BiometricCredentials>(
        `${this.BIOMETRIC_KEY_PREFIX}${enabledUser}`
      );

      return {
        isEnabled: credentials !== null,
        enabledUser: enabledUser,
        lastUsed: credentials?.lastUsed || null,
        createdAt: credentials?.createdAt || null
      };

    } catch (error) {
      console.error('Failed to get biometric stats:', error);
      return {
        isEnabled: false,
        enabledUser: null,
        lastUsed: null,
        createdAt: null
      };
    }
  }

  /**
   * Validate biometric credentials integrity
   */
  static async validateBiometricCredentials(email: string): Promise<boolean> {
    try {
      const credentials = await StorageService.getItem<BiometricCredentials>(
        `${this.BIOMETRIC_KEY_PREFIX}${email}`
      );

      if (!credentials) {
        return false;
      }

      // Basic validation checks
      if (!credentials.email || !credentials.encryptedPassword || !credentials.iv) {
        return false;
      }

      // Try to decrypt (without using the password)
      try {
        await this.decryptPassword(credentials.encryptedPassword, credentials.iv);
        return true;
      } catch {
        return false;
      }

    } catch (error) {
      console.error('Failed to validate biometric credentials:', error);
      return false;
    }
  }
}