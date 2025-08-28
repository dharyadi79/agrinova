/**
 * Auto-refresh token manager for proactive token renewal
 * Prevents token expiration and improves user experience
 */

import { secureTokenStorage } from './secure-storage';
import { authService } from './auth-service';
import { runtimeConfig } from '@/lib/config/runtime-config';

class TokenRefreshManager {
  private refreshTimer?: NodeJS.Timeout;
  private isRefreshing = false;
  private onTokenExpiredCallback?: () => void;

  /**
   * Start automatic token refresh
   * Refreshes token before expiry to prevent authentication interruption
   */
  startAutoRefresh(onTokenExpired?: () => void): void {
    this.onTokenExpiredCallback = onTokenExpired;
    
    // Clear existing timer
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }

    // Check every minute for tokens that need refreshing
    this.refreshTimer = setInterval(() => {
      this.checkAndRefreshToken();
    }, 60 * 1000); // Check every minute

    console.log('🔄 Token auto-refresh started');
    
    // Initial check
    this.checkAndRefreshToken();
  }

  /**
   * Stop automatic token refresh
   */
  stopAutoRefresh(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = undefined;
    }
    
    this.isRefreshing = false;
    console.log('🛑 Token auto-refresh stopped');
  }

  /**
   * Check if token needs refreshing and refresh if necessary
   */
  private async checkAndRefreshToken(): Promise<void> {
    try {
      // Skip if already refreshing
      if (this.isRefreshing) {
        console.log('⏳ Token refresh already in progress, skipping');
        return;
      }

      // Check if using secure storage
      if (!runtimeConfig.useSecureStorage) {
        console.log('🔓 Development mode: skipping auto-refresh');
        return;
      }

      // Get token expiration
      const expiration = secureTokenStorage.getTokenExpiration();
      if (!expiration) {
        console.log('⚠️ No token expiration found, skipping refresh');
        return;
      }

      // Calculate time until expiry
      const now = new Date();
      const timeUntilExpiry = expiration.getTime() - now.getTime();
      const minutesUntilExpiry = Math.floor(timeUntilExpiry / (60 * 1000));

      console.log(`⏰ Token expires in ${minutesUntilExpiry} minutes`);

      // Refresh if token expires within the threshold
      if (minutesUntilExpiry <= runtimeConfig.refreshTokenBeforeExpiryMinutes) {
        console.log(`🔄 Token needs refresh (expires in ${minutesUntilExpiry}min, threshold: ${runtimeConfig.refreshTokenBeforeExpiryMinutes}min)`);
        
        await this.refreshToken();
      }
    } catch (error) {
      console.error('❌ Error checking token expiration:', error);
    }
  }

  /**
   * Manually refresh the access token
   */
  async refreshToken(): Promise<boolean> {
    if (this.isRefreshing) {
      console.log('⏳ Token refresh already in progress');
      return false;
    }

    try {
      this.isRefreshing = true;
      console.log('🔄 Starting token refresh...');

      const refreshToken = secureTokenStorage.getRefreshToken();
      if (!refreshToken) {
        console.log('❌ No refresh token available');
        this.handleTokenExpired();
        return false;
      }

      const result = await authService.refreshToken(refreshToken);
      
      if (result.success && result.accessToken && result.refreshToken) {
        console.log('✅ Token refresh successful');
        
        // Update stored tokens
        const expiresAt = result.expiresAt?.toISOString() || 
          new Date(Date.now() + runtimeConfig.tokenExpiryMinutes * 60 * 1000).toISOString();
          
        secureTokenStorage.setTokens(
          result.accessToken,
          result.refreshToken,
          expiresAt
        );

        return true;
      } else {
        console.log('❌ Token refresh failed');
        this.handleTokenExpired();
        return false;
      }
    } catch (error) {
      console.error('❌ Token refresh error:', error);
      this.handleTokenExpired();
      return false;
    } finally {
      this.isRefreshing = false;
    }
  }

  /**
   * Handle token expiration
   */
  private handleTokenExpired(): void {
    console.log('🚪 Token expired, clearing session');
    
    // Clear all tokens
    secureTokenStorage.clearTokens();
    
    // Stop auto-refresh
    this.stopAutoRefresh();
    
    // Notify callback
    if (this.onTokenExpiredCallback) {
      this.onTokenExpiredCallback();
    }
  }

  /**
   * Get time until token expires (in minutes)
   */
  getTimeUntilExpiry(): number | null {
    const expiration = secureTokenStorage.getTokenExpiration();
    if (!expiration) return null;

    const now = new Date();
    const timeUntilExpiry = expiration.getTime() - now.getTime();
    return Math.floor(timeUntilExpiry / (60 * 1000));
  }

  /**
   * Check if token will expire soon
   */
  willExpireSoon(): boolean {
    const minutesLeft = this.getTimeUntilExpiry();
    if (minutesLeft === null) return true;
    
    return minutesLeft <= runtimeConfig.refreshTokenBeforeExpiryMinutes;
  }

  /**
   * Force refresh token now (for testing or manual refresh)
   */
  async forceRefresh(): Promise<boolean> {
    console.log('🔄 Force refreshing token...');
    return await this.refreshToken();
  }
}

// Export singleton
export const tokenRefreshManager = new TokenRefreshManager();
export default tokenRefreshManager;