import { useMutation, useLazyQuery } from '@apollo/client/react';
import { 
  LOGIN_MUTATION, 
  ENHANCED_LOGIN_MUTATION,
  LOGOUT_MUTATION, 
  ME_QUERY, 
  REFRESH_TOKEN_MUTATION,
  type LoginInput,
  type AuthPayload,
  type User 
} from '@/lib/apollo/queries/auth';
import { updateAuthToken, clearAuthToken } from '@/lib/apollo/client';
import { LoginFormData, LoginResponse, AuthSession, UserRole } from '@/types/auth';
import { toast } from 'sonner';

export interface GraphQLAuthSession {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  refreshExpiresAt: Date;
  isAuthenticated: boolean;
}

// Login attempt tracking (client-side)
let loginAttempts: Record<string, { count: number; lastAttempt: Date; isLocked: boolean }> = {};

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

class GraphQLAuthService {
  private currentSession: GraphQLAuthSession | null = null;
  private sessionCheckInterval?: NodeJS.Timeout;
  private refreshTokenTimeout?: NodeJS.Timeout;

  // Check if user is locked out (client-side)
  private checkLockout(email: string): { isLocked: boolean; remainingTime?: number } {
    const userAttempts = loginAttempts[email];
    
    if (!userAttempts || userAttempts.count < MAX_LOGIN_ATTEMPTS) {
      return { isLocked: false };
    }

    const timeSinceLastAttempt = Date.now() - userAttempts.lastAttempt.getTime();
    
    if (timeSinceLastAttempt >= LOCKOUT_DURATION) {
      // Lockout period expired, reset attempts
      loginAttempts[email] = { count: 0, lastAttempt: new Date(), isLocked: false };
      return { isLocked: false };
    }

    const remainingTime = Math.ceil((LOCKOUT_DURATION - timeSinceLastAttempt) / 60000);
    return { isLocked: true, remainingTime };
  }

  // Increment failed login attempts
  private incrementFailedAttempts(email: string): void {
    const userAttempts = loginAttempts[email] || { count: 0, lastAttempt: new Date(), isLocked: false };
    
    loginAttempts[email] = {
      count: userAttempts.count + 1,
      lastAttempt: new Date(),
      isLocked: userAttempts.count + 1 >= MAX_LOGIN_ATTEMPTS,
    };
  }

  // Reset login attempts on successful login
  private resetLoginAttempts(email: string): void {
    delete loginAttempts[email];
  }

  // GraphQL-based login
  async login(data: LoginFormData, loginMutation: any): Promise<LoginResponse> {
    try {
      const { email, password, rememberMe } = data;
      console.log('🔍 [GraphQLAuthService] Attempting login with:', { email, rememberMe });

      // Check client-side lockout
      const lockoutCheck = this.checkLockout(email);
      if (lockoutCheck.isLocked) {
        console.log('🔒 [GraphQLAuthService] Account locked for user:', email);
        return {
          success: false,
          message: `Akun terkunci. Coba lagi dalam ${lockoutCheck.remainingTime} menit.`,
          errors: {
            email: [`Terlalu banyak percobaan login. Coba lagi dalam ${lockoutCheck.remainingTime} menit.`],
          },
        };
      }

      // Prepare login input for GraphQL
      const loginInput: LoginInput = {
        identifier: email, // Can be username or email
        password,
        platform: 'WEB',
        deviceId: this.generateDeviceId(),
        rememberDevice: rememberMe,
      };

      console.log('🔍 [GraphQLAuthService] Calling GraphQL login mutation');

      // Execute GraphQL login mutation
      const { data: result } = await loginMutation({
        variables: { input: loginInput }
      });

      console.log('🔍 [GraphQLAuthService] Login response:', result);

      if (result && result.login) {
        console.log('✅ [GraphQLAuthService] Login successful');
        // Reset login attempts on successful login
        this.resetLoginAttempts(email);

        const authPayload: AuthPayload = result.login;
        console.log('🔍 [GraphQLAuthService] Auth payload:', authPayload);
        
        // Update Apollo Client auth token
        updateAuthToken(authPayload.accessToken);

        // Store tokens securely
        this.storeTokens(authPayload);
        
        // Create GraphQL-based auth session
        const graphQLSession: GraphQLAuthSession = {
          user: {
            ...authPayload.user,
            lastLogin: new Date(),
            permissions: this.getRolePermissions(authPayload.user.role as UserRole)
          },
          accessToken: authPayload.accessToken,
          refreshToken: authPayload.refreshToken,
          expiresAt: new Date(authPayload.expiresAt),
          refreshExpiresAt: new Date(authPayload.refreshExpiresAt),
          isAuthenticated: true,
        };

        // Store current session
        this.currentSession = graphQLSession;
        console.log('✅ [GraphQLAuthService] Session stored:', graphQLSession);

        // Cache session for fast page reload recovery
        this.cacheSessionToStorage(graphQLSession);

        // Start session monitoring
        this.startSessionMonitoring();
        
        // Schedule token refresh
        this.scheduleTokenRefresh();

        const userName = authPayload.user?.nama || authPayload.user?.username || 'User';
        const userRole = authPayload.user?.role || 'user';
        
        return {
          success: true,
          message: `Selamat datang, ${userName}! Login sebagai ${userRole}.`,
          data: {
            user: graphQLSession.user,
            accessToken: authPayload.accessToken,
            refreshToken: authPayload.refreshToken,
            expiresAt: graphQLSession.expiresAt,
          } as AuthSession,
        };
      }

      console.log('❌ [GraphQLAuthService] Login failed - no data returned');
      this.incrementFailedAttempts(email);

      return {
        success: false,
        message: 'Login gagal. Periksa username/email dan password Anda.',
      };
    } catch (error: any) {
      console.error('❌ [GraphQLAuthService] Login error:', error);
      
      // Increment failed attempts on error
      this.incrementFailedAttempts(data.email);

      // Handle GraphQL errors
      if (error.graphQLErrors && error.graphQLErrors.length > 0) {
        const graphqlError = error.graphQLErrors[0];
        return {
          success: false,
          message: graphqlError.message || 'Login gagal.',
          errors: graphqlError.extensions?.validation || undefined,
        };
      }

      // Handle network errors
      if (error.networkError) {
        return {
          success: false,
          message: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
        };
      }

      return {
        success: false,
        message: error.message || 'Login gagal. Silakan coba lagi.',
      };
    }
  }

  // GraphQL-based logout
  async logout(logoutMutation: any): Promise<{ success: boolean; message: string }> {
    try {
      // Call GraphQL logout mutation
      await logoutMutation();

      // Clear tokens and session
      this.clearSession();

      return {
        success: true,
        message: 'Logout berhasil.',
      };
    } catch (error: any) {
      console.warn('⚠️ [GraphQLAuthService] Logout API error, but clearing session anyway:', error);
      
      // Even if API call fails, clear local session for security
      this.clearSession();
      
      return {
        success: true,
        message: 'Logout berhasil.',
      };
    }
  }

  // Clear session and tokens
  private clearSession(): void {
    this.currentSession = null;
    clearAuthToken();
    
    // Clear stored tokens
    if (typeof window !== 'undefined') {
      localStorage.removeItem('refreshToken');
      sessionStorage.removeItem('agrinova_device_id');
      this.clearSessionCache();
    }

    // Clear timers
    if (this.sessionCheckInterval) {
      clearInterval(this.sessionCheckInterval);
      this.sessionCheckInterval = undefined;
    }
    
    if (this.refreshTokenTimeout) {
      clearTimeout(this.refreshTokenTimeout);
      this.refreshTokenTimeout = undefined;
    }
  }

  // Get current session
  getCurrentSession(): GraphQLAuthSession | null {
    return this.currentSession;
  }

  // Update current session (for AuthProvider integration)
  updateCurrentSession(session: GraphQLAuthSession): void {
    console.log('🔄 [GraphQLAuthService] Updating current session:', session.user?.username, session.user?.role);
    this.currentSession = session;
  }

  // Check authentication status
  async checkAuth(meQuery?: any): Promise<boolean> {
    try {
      console.log('🔍 [GraphQLAuthService] Checking authentication...');
      
      // Step 1: Check for valid cached session first (fast path)
      if (this.currentSession?.isAuthenticated && this.currentSession.expiresAt > new Date()) {
        console.log('✅ [GraphQLAuthService] Using valid cached session');
        return true;
      }
      
      // Step 2: Try to restore from sessionStorage cache (immediate page reload recovery)
      if (typeof window !== 'undefined' && !this.currentSession) {
        const cachedSession = this.restoreSessionFromStorage();
        if (cachedSession) {
          console.log('✅ [GraphQLAuthService] Restored session from storage cache');
          return true;
        }
      }
      
      // Step 3: Check for stored tokens
      const storedTokens = this.getStoredTokens();
      if (!storedTokens.accessToken) {
        console.log('❌ [GraphQLAuthService] No stored tokens found');
        return false;
      }

      // Step 4: Validate with GraphQL API if we have meQuery
      if (meQuery) {
        try {
          const { data } = await meQuery();
          
          if (data && data.me) {
            // Create session from stored tokens and user data
            const user = data.me;
            this.currentSession = {
              user: {
                ...user,
                lastLogin: new Date(),
                permissions: this.getRolePermissions(user.role as UserRole)
              },
              accessToken: storedTokens.accessToken,
              refreshToken: storedTokens.refreshToken,
              expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes from now
              refreshExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
              isAuthenticated: true,
            };

            console.log('✅ [GraphQLAuthService] Authentication validated with GraphQL API');
            this.cacheSessionToStorage(this.currentSession);
            this.startSessionMonitoring();
            this.scheduleTokenRefresh();
            return true;
          }
        } catch (apiError: any) {
          console.error('❌ [GraphQLAuthService] API validation failed:', apiError);
          // Clear invalid tokens
          this.clearSession();
          return false;
        }
      }

      return false;
    } catch (error: any) {
      console.error('❌ [GraphQLAuthService] Error checking authentication:', error);
      this.clearSession();
      return false;
    }
  }

  // Store tokens securely
  private storeTokens(authPayload: AuthPayload): void {
    if (typeof window !== 'undefined') {
      // Store refresh token in localStorage (longer term)
      localStorage.setItem('refreshToken', authPayload.refreshToken);
      // Access token is managed by Apollo Client automatically
    }
  }

  // Get stored tokens
  private getStoredTokens(): { accessToken: string; refreshToken: string } {
    if (typeof window === 'undefined') {
      return { accessToken: '', refreshToken: '' };
    }

    const accessToken = localStorage.getItem('accessToken') || '';
    const refreshToken = localStorage.getItem('refreshToken') || '';
    
    return { accessToken, refreshToken };
  }

  // Generate device ID for web platform
  private generateDeviceId(): string {
    if (typeof window !== 'undefined') {
      let deviceId = sessionStorage.getItem('agrinova_device_id');
      if (!deviceId) {
        deviceId = `web_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        sessionStorage.setItem('agrinova_device_id', deviceId);
      }
      return deviceId;
    }
    return `web_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Get role permissions
  private getRolePermissions(role: UserRole): string[] {
    // Import role permissions dynamically to avoid circular imports
    const rolePermissions: Record<UserRole, string[]> = {
      'SUPER_ADMIN': ['read:all', 'write:all', 'delete:all', 'admin:system'],
      'COMPANY_ADMIN': ['read:company', 'write:company', 'read:users', 'write:users'],
      'AREA_MANAGER': ['read:companies', 'read:estates', 'read:harvest', 'read:reports'],
      'MANAGER': ['read:estate', 'write:estate', 'read:harvest', 'write:harvest'],
      'ASISTEN': ['read:division', 'write:division', 'read:harvest', 'approve:harvest'],
      'MANDOR': ['read:division', 'write:harvest', 'create:harvest'],
      'SATPAM': ['read:gatecheck', 'write:gatecheck', 'create:gatecheck'],
    };
    
    return rolePermissions[role] || [];
  }

  // Cache session to storage for fast page reload recovery
  private cacheSessionToStorage(session: GraphQLAuthSession): void {
    try {
      if (typeof window !== 'undefined') {
        const sessionData = {
          user: session.user,
          expiresAt: session.expiresAt.toISOString(),
          refreshExpiresAt: session.refreshExpiresAt.toISOString(),
          isAuthenticated: session.isAuthenticated,
          cachedAt: new Date().toISOString(),
        };
        sessionStorage.setItem('agrinova_graphql_session_cache', JSON.stringify(sessionData));
        console.log('📦 [GraphQLAuthService] Session cached to storage');
      }
    } catch (error) {
      console.warn('⚠️ [GraphQLAuthService] Failed to cache session:', error);
    }
  }

  // Restore session from storage cache
  private restoreSessionFromStorage(): GraphQLAuthSession | null {
    try {
      if (typeof window !== 'undefined') {
        const cached = sessionStorage.getItem('agrinova_graphql_session_cache');
        if (cached) {
          const sessionData = JSON.parse(cached);
          const expiresAt = new Date(sessionData.expiresAt);
          const cachedAt = new Date(sessionData.cachedAt);
          const cacheAge = Date.now() - cachedAt.getTime();
          
          // Use cache if it's less than 5 minutes old and not expired
          if (cacheAge < 5 * 60 * 1000 && expiresAt > new Date()) {
            console.log('📦 [GraphQLAuthService] Restored valid session from cache (age:', Math.round(cacheAge / 1000), 'seconds)');
            
            const storedTokens = this.getStoredTokens();
            if (storedTokens.accessToken && storedTokens.refreshToken) {
              this.currentSession = {
                user: sessionData.user,
                accessToken: storedTokens.accessToken,
                refreshToken: storedTokens.refreshToken,
                expiresAt: expiresAt,
                refreshExpiresAt: new Date(sessionData.refreshExpiresAt),
                isAuthenticated: sessionData.isAuthenticated,
              };
              
              return this.currentSession;
            }
          } else {
            console.log('📦 [GraphQLAuthService] Session cache expired or no tokens, clearing...');
            this.clearSessionCache();
          }
        }
      }
    } catch (error) {
      console.warn('⚠️ [GraphQLAuthService] Failed to restore session from cache:', error);
      this.clearSessionCache();
    }
    return null;
  }

  // Clear session cache
  private clearSessionCache(): void {
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('agrinova_graphql_session_cache');
      }
    } catch (error) {
      console.warn('⚠️ [GraphQLAuthService] Failed to clear session cache:', error);
    }
  }

  // Schedule token refresh
  private scheduleTokenRefresh(): void {
    if (this.refreshTokenTimeout) {
      clearTimeout(this.refreshTokenTimeout);
    }

    if (this.currentSession) {
      const now = Date.now();
      const expiresAt = this.currentSession.expiresAt.getTime();
      const timeUntilExpiry = expiresAt - now;
      
      // Refresh 2 minutes before expiry (13 minutes for 15-minute tokens)
      const refreshTime = Math.max(timeUntilExpiry - 2 * 60 * 1000, 30 * 1000); // Minimum 30 seconds
      
      console.log('⏰ [GraphQLAuthService] Scheduling token refresh in', Math.round(refreshTime / 1000), 'seconds');
      
      this.refreshTokenTimeout = setTimeout(async () => {
        await this.refreshTokenSilently();
      }, refreshTime);
    }
  }

  // Refresh token silently
  private async refreshTokenSilently(): Promise<void> {
    try {
      if (!this.currentSession?.refreshToken) {
        console.log('❌ [GraphQLAuthService] No refresh token available');
        this.clearSession();
        return;
      }

      console.log('🔄 [GraphQLAuthService] Refreshing token silently...');
      
      // This would need to be passed from a component that has access to the mutation
      // For now, we'll handle this in the AuthProvider
      
    } catch (error) {
      console.error('❌ [GraphQLAuthService] Token refresh failed:', error);
      this.clearSession();
      // Redirect to login
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
  }

  // Start session monitoring
  private startSessionMonitoring(): void {
    if (this.sessionCheckInterval) {
      clearInterval(this.sessionCheckInterval);
    }

    // Check session every 5 minutes
    this.sessionCheckInterval = setInterval(async () => {
      if (this.currentSession && this.currentSession.expiresAt <= new Date()) {
        console.log('⏰ [GraphQLAuthService] Session expired, attempting refresh...');
        await this.refreshTokenSilently();
      }
    }, 5 * 60 * 1000); // 5 minutes
  }

  // Clean up on component unmount
  destroy(): void {
    if (this.sessionCheckInterval) {
      clearInterval(this.sessionCheckInterval);
      this.sessionCheckInterval = undefined;
    }
    
    if (this.refreshTokenTimeout) {
      clearTimeout(this.refreshTokenTimeout);
      this.refreshTokenTimeout = undefined;
    }
  }
}

// Create and export singleton instance
const graphQLAuthService = new GraphQLAuthService();
export default graphQLAuthService;