import * as Crypto from 'expo-crypto';
import { StorageService } from '../storage/storageService';
import { executeQuery } from '../storage/database';
import { User, LoginRequest } from '../../../../domains/auth/entities/User';

export interface CachedCredentials {
  email: string;
  passwordHash: string;
  salt: string;
  lastLogin: string;
  loginCount: number;
}

export interface OfflineAuthResult {
  success: boolean;
  user?: User;
  error?: string;
}

export class OfflineAuthService {
  private static readonly SALT_LENGTH = 32;
  private static readonly HASH_ITERATIONS = 100000;

  /**
   * Hash password with salt for secure offline storage
   */
  private static async hashPassword(password: string, salt: string): Promise<string> {
    const saltedPassword = password + salt;
    return await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      saltedPassword,
      { encoding: Crypto.CryptoEncoding.HEX }
    );
  }

  /**
   * Generate a random salt for password hashing
   */
  private static async generateSalt(): Promise<string> {
    const randomBytes = await Crypto.getRandomBytesAsync(this.SALT_LENGTH);
    return Array.from(randomBytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Cache user credentials securely for offline authentication
   */
  static async cacheCredentials(
    email: string, 
    password: string, 
    user: User
  ): Promise<void> {
    try {
      const salt = await this.generateSalt();
      const passwordHash = await this.hashPassword(password, salt);
      
      const credentials: CachedCredentials = {
        email,
        passwordHash,
        salt,
        lastLogin: new Date().toISOString(),
        loginCount: 1
      };

      // Store in database
      await executeQuery(
        `INSERT OR REPLACE INTO cached_credentials 
         (email, password_hash, salt, user_data, last_login, login_count, created_at, updated_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          email,
          passwordHash,
          salt,
          JSON.stringify(user),
          credentials.lastLogin,
          credentials.loginCount,
          new Date().toISOString(),
          new Date().toISOString()
        ]
      );

      // Also store in secure storage as backup
      await StorageService.setItem(`offline_auth_${email}`, credentials);
      await StorageService.setItem('last_offline_user', email);

      console.log('Credentials cached successfully for offline auth');
    } catch (error) {
      console.error('Failed to cache credentials:', error);
      throw new Error('Failed to cache credentials for offline use');
    }
  }

  /**
   * Authenticate user offline using cached credentials
   */
  static async authenticateOffline(credentials: LoginRequest): Promise<OfflineAuthResult> {
    try {
      // First try database lookup
      const result = await executeQuery(
        `SELECT password_hash, salt, user_data, login_count 
         FROM cached_credentials 
         WHERE email = ? AND active = 1`,
        [credentials.email]
      );

      if (result.rows.length === 0) {
        // Fallback to storage
        const cachedData = await StorageService.getItem<CachedCredentials>(
          `offline_auth_${credentials.email}`
        );
        
        if (!cachedData) {
          return {
            success: false,
            error: 'No cached credentials found. Please login online first.'
          };
        }

        return await this.validateCredentialsFromStorage(credentials, cachedData);
      }

      const row = result.rows.item(0);
      const passwordHash = await this.hashPassword(credentials.password, row.salt);

      if (passwordHash !== row.password_hash) {
        return {
          success: false,
          error: 'Invalid credentials'
        };
      }

      // Update login count and last access
      await executeQuery(
        `UPDATE cached_credentials 
         SET last_login = ?, login_count = login_count + 1, updated_at = ?
         WHERE email = ?`,
        [new Date().toISOString(), new Date().toISOString(), credentials.email]
      );

      const user: User = JSON.parse(row.user_data);
      
      return {
        success: true,
        user
      };

    } catch (error) {
      console.error('Offline authentication failed:', error);
      return {
        success: false,
        error: 'Offline authentication failed'
      };
    }
  }

  /**
   * Validate credentials from storage fallback
   */
  private static async validateCredentialsFromStorage(
    credentials: LoginRequest,
    cachedData: CachedCredentials
  ): Promise<OfflineAuthResult> {
    const passwordHash = await this.hashPassword(credentials.password, cachedData.salt);

    if (passwordHash !== cachedData.passwordHash) {
      return {
        success: false,
        error: 'Invalid credentials'
      };
    }

    // Try to get user data from storage
    const userData = await StorageService.getUserData();
    if (!userData) {
      return {
        success: false,
        error: 'User data not available offline'
      };
    }

    return {
      success: true,
      user: userData
    };
  }

  /**
   * Check if offline authentication is available for a user
   */
  static async isOfflineAuthAvailable(email: string): Promise<boolean> {
    try {
      const result = await executeQuery(
        `SELECT COUNT(*) as count FROM cached_credentials WHERE email = ? AND active = 1`,
        [email]
      );

      if (result.rows.length > 0 && result.rows.item(0).count > 0) {
        return true;
      }

      // Fallback check in storage
      const cachedData = await StorageService.getItem<CachedCredentials>(
        `offline_auth_${email}`
      );
      
      return cachedData !== null;
    } catch (error) {
      console.error('Failed to check offline auth availability:', error);
      return false;
    }
  }

  /**
   * Get last offline user for quick login
   */
  static async getLastOfflineUser(): Promise<string | null> {
    try {
      return await StorageService.getItem<string>('last_offline_user');
    } catch (error) {
      console.error('Failed to get last offline user:', error);
      return null;
    }
  }

  /**
   * Get cached user data for offline mode
   */
  static async getCachedUserData(email: string): Promise<User | null> {
    try {
      const result = await executeQuery(
        `SELECT user_data FROM cached_credentials WHERE email = ? AND active = 1`,
        [email]
      );

      if (result.rows.length > 0) {
        return JSON.parse(result.rows.item(0).user_data);
      }

      return null;
    } catch (error) {
      console.error('Failed to get cached user data:', error);
      return null;
    }
  }

  /**
   * Clear cached credentials (for logout or security)
   */
  static async clearCachedCredentials(email?: string): Promise<void> {
    try {
      if (email) {
        // Clear specific user
        await executeQuery(
          `UPDATE cached_credentials SET active = 0 WHERE email = ?`,
          [email]
        );
        await StorageService.removeItem(`offline_auth_${email}`);
      } else {
        // Clear all cached credentials
        await executeQuery(`UPDATE cached_credentials SET active = 0`);
        
        // Clear storage items
        const lastUser = await StorageService.getItem<string>('last_offline_user');
        if (lastUser) {
          await StorageService.removeItem(`offline_auth_${lastUser}`);
        }
        await StorageService.removeItem('last_offline_user');
      }
    } catch (error) {
      console.error('Failed to clear cached credentials:', error);
    }
  }

  /**
   * Get offline auth statistics
   */
  static async getOfflineAuthStats(): Promise<{
    totalCachedUsers: number;
    lastLogin: string | null;
    mostUsedUser: string | null;
  }> {
    try {
      const totalResult = await executeQuery(
        `SELECT COUNT(*) as count FROM cached_credentials WHERE active = 1`
      );

      const lastLoginResult = await executeQuery(
        `SELECT email, last_login FROM cached_credentials 
         WHERE active = 1 ORDER BY last_login DESC LIMIT 1`
      );

      const mostUsedResult = await executeQuery(
        `SELECT email, login_count FROM cached_credentials 
         WHERE active = 1 ORDER BY login_count DESC LIMIT 1`
      );

      return {
        totalCachedUsers: totalResult.rows.item(0).count,
        lastLogin: lastLoginResult.rows.length > 0 ? lastLoginResult.rows.item(0).last_login : null,
        mostUsedUser: mostUsedResult.rows.length > 0 ? mostUsedResult.rows.item(0).email : null
      };
    } catch (error) {
      console.error('Failed to get offline auth stats:', error);
      return {
        totalCachedUsers: 0,
        lastLogin: null,
        mostUsedUser: null
      };
    }
  }

  /**
   * Validate cached credentials integrity
   */
  static async validateCachedCredentials(): Promise<boolean> {
    try {
      const result = await executeQuery(
        `SELECT email, password_hash, salt FROM cached_credentials WHERE active = 1`
      );

      for (let i = 0; i < result.rows.length; i++) {
        const row = result.rows.item(i);
        
        // Basic validation checks
        if (!row.email || !row.password_hash || !row.salt) {
          console.warn(`Invalid cached credentials for ${row.email}`);
          return false;
        }

        if (row.password_hash.length !== 64 || row.salt.length !== 64) {
          console.warn(`Invalid hash/salt length for ${row.email}`);
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error('Failed to validate cached credentials:', error);
      return false;
    }
  }
}