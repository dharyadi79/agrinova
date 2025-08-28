import cookieApiClient, { ApiResponse, CookieLoginResponse } from '@/lib/api/cookie-client';
import { LoginFormData, User, AuthSession, LoginResponse, UserRole } from '@/types/auth';

export interface CookieAuthSession {
  user: User;
  csrfToken: string;
  expiresAt: Date;
  isAuthenticated: boolean;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
  passwordConfirmation: string;
}

export interface UpdateProfileRequest {
  name?: string;
  phoneNumber?: string;
  position?: string;
  avatar?: string;
  notes?: string;
}

// Login attempt tracking (client-side)
let loginAttempts: Record<string, { count: number; lastAttempt: Date; isLocked: boolean }> = {};

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

class CookieAuthService {
  private currentSession: CookieAuthSession | null = null;
  private sessionCheckInterval?: NodeJS.Timeout;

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

  // Cookie-based login
  async login(data: LoginFormData): Promise<LoginResponse> {
    try {
      const { email, password, rememberMe } = data;

      // Check client-side lockout
      const lockoutCheck = this.checkLockout(email);
      if (lockoutCheck.isLocked) {
        return {
          success: false,
          message: `Akun terkunci. Coba lagi dalam ${lockoutCheck.remainingTime} menit.`,
          errors: {
            email: [`Terlalu banyak percobaan login. Coba lagi dalam ${lockoutCheck.remainingTime} menit.`],
          },
        };
      }

      // Make API call to cookie-based login endpoint
      const response = await cookieApiClient.login({
        username: email,
        password,
        rememberMe,
        platform: 'WEB',
      });

      console.log('🔍 [CookieAuthService] Login response:', response);

      if (response.success && response.data) {
        // Reset login attempts on successful login
        this.resetLoginAttempts(email);

        const loginData = response.data;
        
        // Ensure user has permissions from role-based mapping if not provided by API
        const userData = loginData.user;
        if (!userData.permissions || !Array.isArray(userData.permissions) || userData.permissions.length === 0) {
          // Import role permissions dynamically to avoid circular imports
          const { ROLE_PERMISSIONS } = await import('@/types/auth');
          userData.permissions = ROLE_PERMISSIONS[userData.role] || [];
        }

        // Create cookie-based auth session
        const cookieSession: CookieAuthSession = {
          user: {
            ...userData,
            lastLogin: new Date(),
          },
          csrfToken: loginData.csrfToken,
          expiresAt: new Date(loginData.expiresAt),
          isAuthenticated: true,
        };

        // Store current session
        this.currentSession = cookieSession;

        // Start session monitoring
        this.startSessionMonitoring();

        const userName = userData?.name || userData?.email || 'User';
        const userRole = userData?.role || 'user';
        
        return {
          success: true,
          message: `Selamat datang, ${userName}! Login sebagai ${userRole}.`,
          data: {
            user: cookieSession.user,
            // Note: No access/refresh tokens in cookie-based auth
            accessToken: '', // Empty for cookie-based auth
            refreshToken: '', // Empty for cookie-based auth
            expiresAt: cookieSession.expiresAt,
          } as AuthSession,
        };
      }

      // If login failed, increment attempts
      this.incrementFailedAttempts(email);

      return {
        success: false,
        message: response.message || 'Login gagal. Periksa email dan password Anda.',
        errors: (response as any).errors,
      };
    } catch (error: any) {
      // Increment failed attempts on error
      this.incrementFailedAttempts(data.email);

      if (error.errors) {
        return {
          success: false,
          message: error.message || 'Login gagal.',
          errors: error.errors,
        };
      }

      return {
        success: false,
        message: error.message || 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
      };
    }
  }

  // Cookie-based logout
  async logout(): Promise<{ success: boolean; message: string }> {
    try {
      // Call API logout endpoint
      await cookieApiClient.logout();

      // Clear local session
      this.currentSession = null;

      // Clear session monitoring
      if (this.sessionCheckInterval) {
        clearInterval(this.sessionCheckInterval);
        this.sessionCheckInterval = undefined;
      }

      return {
        success: true,
        message: 'Logout berhasil.',
      };
    } catch (error: any) {
      // Even if API call fails, clear local session
      this.currentSession = null;
      
      if (this.sessionCheckInterval) {
        clearInterval(this.sessionCheckInterval);
        this.sessionCheckInterval = undefined;
      }
      
      return {
        success: true,
        message: 'Logout berhasil.',
      };
    }
  }

  // Get current session
  getCurrentSession(): CookieAuthSession | null {
    return this.currentSession;
  }

  // Check if user is authenticated
  async checkAuth(): Promise<boolean> {
    try {
      const isAuthenticated = await cookieApiClient.checkAuth();
      
      if (!isAuthenticated) {
        this.currentSession = null;
        return false;
      }

      // If we don't have a current session, try to get user profile
      if (!this.currentSession) {
        await this.loadCurrentUser();
      }

      return this.currentSession?.isAuthenticated || false;
    } catch {
      this.currentSession = null;
      return false;
    }
  }

  // Load current user from API
  async loadCurrentUser(): Promise<void> {
    try {
      const response = await cookieApiClient.getCurrentUser();
      
      if (response.success && response.data) {
        const userData = response.data;
        
        // Ensure user has permissions
        if (!userData.permissions || !Array.isArray(userData.permissions) || userData.permissions.length === 0) {
          const { ROLE_PERMISSIONS } = await import('@/types/auth');
          userData.permissions = ROLE_PERMISSIONS[userData.role] || [];
        }

        this.currentSession = {
          user: userData,
          csrfToken: cookieApiClient.getCSRFToken() || '',
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
          isAuthenticated: true,
        };

        this.startSessionMonitoring();
      }
    } catch (error) {
      console.warn('Failed to load current user:', error);
      this.currentSession = null;
    }
  }

  // Start session monitoring
  private startSessionMonitoring(): void {
    if (this.sessionCheckInterval) {
      clearInterval(this.sessionCheckInterval);
    }

    // Check session every 5 minutes
    this.sessionCheckInterval = setInterval(async () => {
      const isValid = await this.checkAuth();
      if (!isValid) {
        // Session expired, redirect to login
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
    }, 5 * 60 * 1000); // 5 minutes
  }

  // Get current user profile
  async getProfile(): Promise<ApiResponse<User>> {
    try {
      return await cookieApiClient.getCurrentUser();
    } catch (error: any) {
      throw error;
    }
  }

  // Update user profile
  async updateProfile(data: UpdateProfileRequest): Promise<ApiResponse<User>> {
    try {
      return await cookieApiClient.put<User>('/auth/profile', data);
    } catch (error: any) {
      throw error;
    }
  }

  // Forgot password
  async forgotPassword(email: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await cookieApiClient.post<void>('/auth/forgot-password', { email });
      
      return {
        success: response.success,
        message: response.message || 'Link reset password telah dikirim ke email Anda.',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Gagal mengirim link reset password.',
      };
    }
  }

  // Reset password
  async resetPassword(token: string, password: string, passwordConfirmation: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      const response = await cookieApiClient.post<void>('/auth/reset-password', {
        token,
        password,
        passwordConfirmation,
      });

      return {
        success: response.success,
        message: response.message || 'Password berhasil direset.',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Gagal reset password.',
      };
    }
  }

  // Refresh CSRF token
  async refreshCSRFToken(): Promise<string | null> {
    try {
      const response = await cookieApiClient.refreshCSRFToken();
      
      if (response.success && response.data?.csrfToken) {
        if (this.currentSession) {
          this.currentSession.csrfToken = response.data.csrfToken;
        }
        return response.data.csrfToken;
      }
      
      return null;
    } catch (error) {
      console.warn('Failed to refresh CSRF token:', error);
      return null;
    }
  }

  // Get CSRF token
  getCSRFToken(): string | null {
    return this.currentSession?.csrfToken || cookieApiClient.getCSRFToken();
  }

  // Clean up on component unmount
  destroy(): void {
    if (this.sessionCheckInterval) {
      clearInterval(this.sessionCheckInterval);
      this.sessionCheckInterval = undefined;
    }
  }
}

// Create and export singleton instance
const cookieAuthService = new CookieAuthService();
export default cookieAuthService;