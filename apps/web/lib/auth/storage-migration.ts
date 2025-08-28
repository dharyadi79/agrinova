/**
 * Migration utility for moving from localStorage to secure storage
 * Handles backward compatibility and smooth transition
 */

import { secureTokenStorage } from './secure-storage';
import { AuthSession } from '@/types/auth';
import { runtimeConfig } from '@/lib/config/runtime-config';

export class StorageMigration {
  private static readonly OLD_KEYS = [
    'agrinova_access_token',
    'agrinova_refresh_token',
    'agrinova_auth'
  ];

  /**
   * Migrate from old localStorage to secure storage
   * Called during app initialization
   */
  static migrateToSecureStorage(): boolean {
    try {
      console.log('🔄 Starting storage migration to secure storage...');
      
      // Only migrate in secure storage mode
      if (!runtimeConfig.useSecureStorage) {
        console.log('🔓 Development mode: skipping migration to secure storage');
        return false;
      }

      // Check if we already have tokens in secure storage
      if (secureTokenStorage.hasValidToken()) {
        console.log('🔒 Secure tokens already exist, skipping migration');
        this.cleanupOldStorage();
        return true;
      }

      // Try to migrate from old localStorage tokens
      const migrated = this.migrateFromOldTokenStorage() || this.migrateFromAuthSession();

      if (migrated) {
        console.log('✅ Storage migration successful');
        this.cleanupOldStorage();
        return true;
      } else {
        console.log('ℹ️ No tokens to migrate');
        return false;
      }
    } catch (error) {
      console.error('❌ Storage migration error:', error);
      // Clean up on error
      this.cleanupOldStorage();
      return false;
    }
  }

  /**
   * Migrate from old token storage format (separate keys)
   */
  private static migrateFromOldTokenStorage(): boolean {
    try {
      const accessToken = localStorage.getItem('agrinova_access_token');
      const refreshToken = localStorage.getItem('agrinova_refresh_token');

      if (accessToken && refreshToken) {
        console.log('🔄 Migrating from old token storage format');
        
        // Default expiry if not available
        const expiresAt = new Date(Date.now() + runtimeConfig.tokenExpiryMinutes * 60 * 1000).toISOString();
        
        secureTokenStorage.setTokens(accessToken, refreshToken, expiresAt);
        
        console.log('✅ Migrated tokens from old format');
        return true;
      }

      return false;
    } catch (error) {
      console.error('❌ Error migrating from old token storage:', error);
      return false;
    }
  }

  /**
   * Migrate from auth session format
   */
  private static migrateFromAuthSession(): boolean {
    try {
      const authSessionStr = localStorage.getItem('agrinova_auth');
      if (!authSessionStr) return false;

      const authSession: AuthSession = JSON.parse(authSessionStr);
      
      if (authSession.accessToken && authSession.refreshToken && authSession.expiresAt) {
        console.log('🔄 Migrating from auth session format');
        
        // Check if session is still valid
        const expiresAt = new Date(authSession.expiresAt);
        if (expiresAt > new Date()) {
          secureTokenStorage.setTokens(
            authSession.accessToken,
            authSession.refreshToken,
            authSession.expiresAt.toString()
          );
          
          console.log('✅ Migrated tokens from auth session');
          return true;
        } else {
          console.log('⏰ Auth session expired, not migrating');
          return false;
        }
      }

      return false;
    } catch (error) {
      console.error('❌ Error migrating from auth session:', error);
      return false;
    }
  }

  /**
   * Clean up old localStorage entries
   */
  private static cleanupOldStorage(): void {
    try {
      let cleaned = 0;
      
      this.OLD_KEYS.forEach(key => {
        if (localStorage.getItem(key)) {
          localStorage.removeItem(key);
          cleaned++;
        }
      });

      if (cleaned > 0) {
        console.log(`🧹 Cleaned up ${cleaned} old storage entries`);
      }
    } catch (error) {
      console.error('❌ Error cleaning up old storage:', error);
    }
  }

  /**
   * Check if migration is needed
   */
  static needsMigration(): boolean {
    if (!runtimeConfig.useSecureStorage) return false;
    if (secureTokenStorage.hasValidToken()) return false;

    // Check if old storage exists
    return this.OLD_KEYS.some(key => !!localStorage.getItem(key));
  }

  /**
   * Force clean all storage (for testing/debugging)
   */
  static cleanAllStorage(): void {
    console.log('🧹 Force cleaning all storage...');
    
    // Clear secure storage
    secureTokenStorage.clearTokens();
    
    // Clear old localStorage
    this.cleanupOldStorage();
    
    // Clear session storage
    try {
      sessionStorage.clear();
    } catch (error) {
      console.warn('Warning: Could not clear sessionStorage:', error);
    }
    
    console.log('✅ All storage cleared');
  }

  /**
   * Get migration status for debugging
   */
  static getMigrationStatus(): {
    useSecureStorage: boolean;
    hasSecureTokens: boolean;
    hasOldTokens: boolean;
    needsMigration: boolean;
  } {
    return {
      useSecureStorage: runtimeConfig.useSecureStorage,
      hasSecureTokens: secureTokenStorage.hasValidToken(),
      hasOldTokens: this.OLD_KEYS.some(key => !!localStorage.getItem(key)),
      needsMigration: this.needsMigration()
    };
  }
}

// Auto-migrate on module load if in browser
if (typeof window !== 'undefined') {
  // Small delay to ensure all modules are loaded
  setTimeout(() => {
    if (StorageMigration.needsMigration()) {
      StorageMigration.migrateToSecureStorage();
    }
  }, 100);
}

export default StorageMigration;