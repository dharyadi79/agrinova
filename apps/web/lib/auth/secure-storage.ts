/**
 * Secure token storage for web applications
 * Uses memory storage with sessionStorage backup
 */

interface TokenData {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

class SecureTokenStorage {
  private memoryTokens: TokenData | null = null;
  private readonly SESSION_KEY = 'agrinova_session';

  /**
   * Store tokens securely
   * Priority: Memory > SessionStorage (clears on tab close)
   */
  setTokens(accessToken: string, refreshToken: string, expiresAt: string): void {
    const tokenData: TokenData = {
      accessToken,
      refreshToken,
      expiresAt
    };

    // Store in memory (most secure)
    this.memoryTokens = tokenData;

    // Backup in sessionStorage (cleared on tab close)
    if (typeof window !== 'undefined') {
      try {
        // Simple Base64 encoding (not encryption, but obfuscation)
        const encoded = btoa(JSON.stringify(tokenData));
        sessionStorage.setItem(this.SESSION_KEY, encoded);
      } catch (error) {
        console.warn('Failed to store tokens in sessionStorage:', error);
      }
    }
  }

  /**
   * Get access token
   * Check memory first, then sessionStorage backup
   */
  getAccessToken(): string | null {
    // Check memory first
    if (this.memoryTokens?.accessToken) {
      return this.memoryTokens.accessToken;
    }

    // Fallback to sessionStorage
    if (typeof window !== 'undefined') {
      try {
        const stored = sessionStorage.getItem(this.SESSION_KEY);
        if (stored) {
          const decoded = JSON.parse(atob(stored)) as TokenData;
          
          // Check if token is expired
          if (new Date() < new Date(decoded.expiresAt)) {
            // Restore to memory
            this.memoryTokens = decoded;
            return decoded.accessToken;
          } else {
            // Token expired, clear it
            this.clearTokens();
          }
        }
      } catch (error) {
        console.warn('Failed to retrieve tokens from sessionStorage:', error);
        this.clearTokens();
      }
    }

    return null;
  }

  /**
   * Get refresh token
   */
  getRefreshToken(): string | null {
    // Check memory first
    if (this.memoryTokens?.refreshToken) {
      return this.memoryTokens.refreshToken;
    }

    // Fallback to sessionStorage
    if (typeof window !== 'undefined') {
      try {
        const stored = sessionStorage.getItem(this.SESSION_KEY);
        if (stored) {
          const decoded = JSON.parse(atob(stored)) as TokenData;
          
          // Check if token is expired
          if (new Date() < new Date(decoded.expiresAt)) {
            // Restore to memory
            this.memoryTokens = decoded;
            return decoded.refreshToken;
          } else {
            // Token expired, clear it
            this.clearTokens();
          }
        }
      } catch (error) {
        console.warn('Failed to retrieve refresh token from sessionStorage:', error);
        this.clearTokens();
      }
    }

    return null;
  }

  /**
   * Check if we have valid tokens
   */
  hasValidToken(): boolean {
    const token = this.getAccessToken();
    return !!token;
  }

  /**
   * Clear all stored tokens
   */
  clearTokens(): void {
    // Clear memory
    this.memoryTokens = null;

    // Clear sessionStorage
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(this.SESSION_KEY);
      // Also clear old localStorage for migration
      localStorage.removeItem('agrinova_access_token');
      localStorage.removeItem('agrinova_refresh_token');
    }
  }

  /**
   * Get token expiration time
   */
  getTokenExpiration(): Date | null {
    if (this.memoryTokens?.expiresAt) {
      return new Date(this.memoryTokens.expiresAt);
    }

    if (typeof window !== 'undefined') {
      try {
        const stored = sessionStorage.getItem(this.SESSION_KEY);
        if (stored) {
          const decoded = JSON.parse(atob(stored)) as TokenData;
          return new Date(decoded.expiresAt);
        }
      } catch (error) {
        console.warn('Failed to get token expiration:', error);
      }
    }

    return null;
  }

  /**
   * Check if tokens are expired
   */
  isTokenExpired(): boolean {
    const expiration = this.getTokenExpiration();
    if (!expiration) return true;
    
    return new Date() >= expiration;
  }
}

// Export singleton
export const secureTokenStorage = new SecureTokenStorage();
export default secureTokenStorage;