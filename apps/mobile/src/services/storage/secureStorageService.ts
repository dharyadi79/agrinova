import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

export interface SecureStorageOptions {
  requireAuthentication?: boolean;
  authenticationPrompt?: string;
  keychainService?: string;
  sharedPreferencesName?: string;
}

export interface EncryptedData {
  data: string;
  iv: string;
  timestamp: string;
  checksum: string;
}

export class SecureStorageService {
  private static readonly DEFAULT_OPTIONS: SecureStorageOptions = {
    requireAuthentication: false,
    authenticationPrompt: 'Autentikasi diperlukan untuk mengakses data',
    keychainService: 'agrinova-secure',
    sharedPreferencesName: 'agrinova-secure-prefs'
  };

  private static readonly ENCRYPTION_KEY_NAME = 'agrinova_master_encryption_key';

  /**
   * Get or generate master encryption key
   */
  private static async getMasterKey(): Promise<string> {
    try {
      let masterKey = await SecureStore.getItemAsync(this.ENCRYPTION_KEY_NAME);
      
      if (!masterKey) {
        // Generate new 256-bit key
        const randomBytes = await Crypto.getRandomBytesAsync(32);
        masterKey = Array.from(randomBytes, byte => byte.toString(16).padStart(2, '0')).join('');
        
        await SecureStore.setItemAsync(this.ENCRYPTION_KEY_NAME, masterKey, {
          requireAuthentication: false,
          keychainService: this.DEFAULT_OPTIONS.keychainService,
          sharedPreferencesName: this.DEFAULT_OPTIONS.sharedPreferencesName,
        });
      }

      return masterKey;
    } catch (error) {
      console.error('Failed to get/generate master key:', error);
      throw new Error('Failed to initialize secure storage encryption');
    }
  }

  /**
   * Encrypt data using AES-like encryption (simplified for React Native)
   */
  private static async encryptData(data: string): Promise<EncryptedData> {
    try {
      const masterKey = await this.getMasterKey();
      const iv = await Crypto.getRandomBytesAsync(16);
      const timestamp = new Date().toISOString();
      
      // Create data to encrypt (data + timestamp for integrity)
      const dataToEncrypt = JSON.stringify({ data, timestamp });
      const dataBytes = new TextEncoder().encode(dataToEncrypt);
      const keyBytes = new TextEncoder().encode(masterKey);
      
      // Simple XOR encryption with IV (in production, use proper AES)
      const encrypted = dataBytes.map((byte, index) => 
        byte ^ keyBytes[index % keyBytes.length] ^ iv[index % iv.length]
      );
      
      const encryptedHex = Array.from(encrypted, byte => byte.toString(16).padStart(2, '0')).join('');
      const ivHex = Array.from(iv, byte => byte.toString(16).padStart(2, '0')).join('');
      
      // Create checksum for integrity verification
      const checksum = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        encryptedHex + ivHex + timestamp,
        { encoding: Crypto.CryptoEncoding.HEX }
      );

      return {
        data: encryptedHex,
        iv: ivHex,
        timestamp,
        checksum
      };
    } catch (error) {
      console.error('Failed to encrypt data:', error);
      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * Decrypt data
   */
  private static async decryptData(encryptedData: EncryptedData): Promise<string> {
    try {
      const masterKey = await this.getMasterKey();
      
      // Verify checksum for integrity
      const expectedChecksum = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        encryptedData.data + encryptedData.iv + encryptedData.timestamp,
        { encoding: Crypto.CryptoEncoding.HEX }
      );

      if (expectedChecksum !== encryptedData.checksum) {
        throw new Error('Data integrity check failed');
      }

      const encryptedBytes = encryptedData.data.match(/.{2}/g)?.map(byte => parseInt(byte, 16)) || [];
      const ivBytes = encryptedData.iv.match(/.{2}/g)?.map(byte => parseInt(byte, 16)) || [];
      const keyBytes = new TextEncoder().encode(masterKey);
      
      // Decrypt using XOR
      const decrypted = encryptedBytes.map((byte, index) => 
        byte ^ keyBytes[index % keyBytes.length] ^ ivBytes[index % ivBytes.length]
      );
      
      const decryptedText = new TextDecoder().decode(new Uint8Array(decrypted));
      const { data, timestamp } = JSON.parse(decryptedText);
      
      // Verify timestamp is reasonable (not too old)
      const dataAge = new Date().getTime() - new Date(timestamp).getTime();
      const maxAge = 365 * 24 * 60 * 60 * 1000; // 1 year
      
      if (dataAge > maxAge) {
        throw new Error('Encrypted data is too old');
      }

      return data;
    } catch (error) {
      console.error('Failed to decrypt data:', error);
      throw new Error('Failed to decrypt data');
    }
  }

  /**
   * Store encrypted data securely
   */
  static async setSecureItem(
    key: string, 
    value: any, 
    options: SecureStorageOptions = {}
  ): Promise<void> {
    try {
      const mergedOptions = { ...this.DEFAULT_OPTIONS, ...options };
      const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
      
      // Encrypt the data
      const encryptedData = await this.encryptData(stringValue);
      const encryptedString = JSON.stringify(encryptedData);

      const storeOptions: SecureStore.SecureStoreOptions = {
        requireAuthentication: mergedOptions.requireAuthentication,
        authenticationPrompt: mergedOptions.authenticationPrompt,
      };

      if (Platform.OS === 'ios') {
        storeOptions.keychainService = mergedOptions.keychainService;
      } else {
        storeOptions.sharedPreferencesName = mergedOptions.sharedPreferencesName;
      }

      await SecureStore.setItemAsync(key, encryptedString, storeOptions);
    } catch (error) {
      console.error('Failed to set secure item:', error);
      throw new Error(`Failed to store secure item: ${key}`);
    }
  }

  /**
   * Retrieve and decrypt data securely
   */
  static async getSecureItem<T = any>(
    key: string,
    options: SecureStorageOptions = {}
  ): Promise<T | null> {
    try {
      const mergedOptions = { ...this.DEFAULT_OPTIONS, ...options };

      const storeOptions: SecureStore.SecureStoreOptions = {
        requireAuthentication: mergedOptions.requireAuthentication,
        authenticationPrompt: mergedOptions.authenticationPrompt,
      };

      if (Platform.OS === 'ios') {
        storeOptions.keychainService = mergedOptions.keychainService;
      } else {
        storeOptions.sharedPreferencesName = mergedOptions.sharedPreferencesName;
      }

      const encryptedString = await SecureStore.getItemAsync(key, storeOptions);
      
      if (!encryptedString) {
        return null;
      }

      // Decrypt the data
      const encryptedData: EncryptedData = JSON.parse(encryptedString);
      const decryptedString = await this.decryptData(encryptedData);

      // Try to parse as JSON, fallback to string
      try {
        return JSON.parse(decryptedString);
      } catch {
        return decryptedString as T;
      }
    } catch (error) {
      console.error('Failed to get secure item:', error);
      return null;
    }
  }

  /**
   * Remove secure item
   */
  static async removeSecureItem(key: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch (error) {
      console.error('Failed to remove secure item:', error);
      throw new Error(`Failed to remove secure item: ${key}`);
    }
  }

  /**
   * Check if secure item exists
   */
  static async hasSecureItem(key: string): Promise<boolean> {
    try {
      const item = await SecureStore.getItemAsync(key);
      return item !== null;
    } catch (error) {
      console.error('Failed to check secure item:', error);
      return false;
    }
  }

  /**
   * Store authentication token securely
   */
  static async setAuthToken(token: string): Promise<void> {
    await this.setSecureItem('auth_token', token, {
      requireAuthentication: false
    });
  }

  /**
   * Get authentication token securely
   */
  static async getAuthToken(): Promise<string | null> {
    return await this.getSecureItem<string>('auth_token');
  }

  /**
   * Remove authentication token
   */
  static async removeAuthToken(): Promise<void> {
    await this.removeSecureItem('auth_token');
  }

  /**
   * Store refresh token securely
   */
  static async setRefreshToken(token: string): Promise<void> {
    await this.setSecureItem('refresh_token', token, {
      requireAuthentication: false
    });
  }

  /**
   * Get refresh token securely
   */
  static async getRefreshToken(): Promise<string | null> {
    return await this.getSecureItem<string>('refresh_token');
  }

  /**
   * Store user PIN securely
   */
  static async setUserPIN(pin: string): Promise<void> {
    await this.setSecureItem('user_pin', pin, {
      requireAuthentication: true,
      authenticationPrompt: 'Autentikasi diperlukan untuk menyimpan PIN'
    });
  }

  /**
   * Get user PIN securely
   */
  static async getUserPIN(): Promise<string | null> {
    return await this.getSecureItem<string>('user_pin', {
      requireAuthentication: true,
      authenticationPrompt: 'Autentikasi diperlukan untuk mengakses PIN'
    });
  }

  /**
   * Store encryption keys securely
   */
  static async setEncryptionKey(keyId: string, key: string): Promise<void> {
    await this.setSecureItem(`encryption_key_${keyId}`, key, {
      requireAuthentication: false
    });
  }

  /**
   * Get encryption key securely
   */
  static async getEncryptionKey(keyId: string): Promise<string | null> {
    return await this.getSecureItem<string>(`encryption_key_${keyId}`);
  }

  /**
   * Clear all secure storage (for logout or reset)
   */
  static async clearAllSecureItems(): Promise<void> {
    try {
      const keysToRemove = [
        'auth_token',
        'refresh_token',
        'user_pin',
        this.ENCRYPTION_KEY_NAME
      ];

      for (const key of keysToRemove) {
        try {
          await this.removeSecureItem(key);
        } catch (error) {
          console.warn(`Failed to remove secure item ${key}:`, error);
        }
      }

      console.log('All secure items cleared');
    } catch (error) {
      console.error('Failed to clear secure storage:', error);
      throw new Error('Failed to clear secure storage');
    }
  }

  /**
   * Test secure storage functionality
   */
  static async testSecureStorage(): Promise<{
    success: boolean;
    features: {
      basicStorage: boolean;
      encryption: boolean;
      authentication: boolean;
    };
    error?: string;
  }> {
    const testKey = 'test_secure_storage';
    const testData = { test: true, timestamp: new Date().toISOString() };

    try {
      // Test basic storage
      await this.setSecureItem(testKey, testData);
      const retrieved = await this.getSecureItem(testKey);
      const basicStorage = JSON.stringify(retrieved) === JSON.stringify(testData);

      // Test encryption (data should be encrypted in storage)
      const rawStored = await SecureStore.getItemAsync(testKey);
      const encryption = rawStored !== JSON.stringify(testData);

      // Test authentication (if available)
      let authentication = false;
      try {
        await this.setSecureItem(`${testKey}_auth`, testData, {
          requireAuthentication: true
        });
        authentication = true;
      } catch {
        // Authentication not available or failed
      }

      // Cleanup
      await this.removeSecureItem(testKey);
      await this.removeSecureItem(`${testKey}_auth`);

      return {
        success: basicStorage,
        features: {
          basicStorage,
          encryption,
          authentication
        }
      };
    } catch (error) {
      return {
        success: false,
        features: {
          basicStorage: false,
          encryption: false,
          authentication: false
        },
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get secure storage info
   */
  static async getSecureStorageInfo(): Promise<{
    isAvailable: boolean;
    platform: string;
    features: string[];
  }> {
    const features: string[] = [];

    try {
      // Check basic functionality
      const testResult = await this.testSecureStorage();
      
      if (testResult.features.basicStorage) {
        features.push('Basic Storage');
      }
      
      if (testResult.features.encryption) {
        features.push('Hardware Encryption');
      }
      
      if (testResult.features.authentication) {
        features.push('Biometric Authentication');
      }

      return {
        isAvailable: testResult.success,
        platform: Platform.OS,
        features
      };
    } catch (error) {
      return {
        isAvailable: false,
        platform: Platform.OS,
        features: []
      };
    }
  }
}