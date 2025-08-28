import apiClient, { ApiResponse } from '@/lib/api/client';
import { LoginFormData, User, AuthSession, LoginResponse, UserRole } from '@/types/auth';

export interface ApiLoginResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

export interface ApiRefreshResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

export interface QRLoginRequest {
  sessionId: string;
}

export interface QRLoginResponse {
  sessionId: string;
  qrCodeUrl: string;
  expiresAt: string;
}

export interface QRLoginStatusResponse {
  status: 'pending' | 'approved' | 'expired';
  user?: User;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: string;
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

// Login attempt tracking
let loginAttempts: Record<string, { count: number; lastAttempt: Date; isLocked: boolean }> = {};

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

class AuthService {
  private sessionCheckInterval?: NodeJS.Timeout;

  // Check if user is locked out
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

  // Login with email and password
  async login(data: LoginFormData): Promise<LoginResponse> {
    try {
      const { email, password, rememberMe } = data;

      // Check if user is locked out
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

      // Make API call to login endpoint using special login method
      const response = await apiClient.login<ApiLoginResponse>({
        username: email, // API expects 'username' field for both username and email
        password,
        rememberMe,
        platform: 'WEB', // Required platform info for web login
      });

      // Debug logging to see raw API response
      console.log('🔍 [AuthService] Raw login response:', response);
      console.log('🔍 [AuthService] Response data:', response.data);
      console.log('🔍 [AuthService] User in response:', response.data?.user);

      if (response.success && response.data) {
        // Reset login attempts on successful login
        this.resetLoginAttempts(email);

        // Store tokens in API client
        apiClient.setAuthTokens(response.data.accessToken, response.data.refreshToken);

        // Ensure user has permissions from role-based mapping if not provided by API
        const userData = response.data.user;
        if (!userData.permissions || !Array.isArray(userData.permissions) || userData.permissions.length === 0) {
          // Import role permissions dynamically to avoid circular imports
          const { ROLE_PERMISSIONS } = await import('@/types/auth');
          userData.permissions = ROLE_PERMISSIONS[userData.role] || [];
        }

        // Create auth session
        const authSession: AuthSession = {
          user: {
            ...userData,
            lastLogin: new Date(),
          },
          accessToken: response.data.accessToken,
          refreshToken: response.data.refreshToken,
          expiresAt: new Date(response.data.expiresAt),
        };

        // Safe access to user name and role
        const userName = response.data.user?.name || response.data.user?.email || 'User';
        const userRole = response.data.user?.role || 'user';
        
        return {
          success: true,
          message: `Selamat datang, ${userName}! Login sebagai ${userRole}.`,
          data: authSession,
        };
      }

      // If login failed, increment attempts
      this.incrementFailedAttempts(email);

      return {
        success: false,
        message: response.message || 'Login gagal. Periksa email dan password Anda.',
        errors: response.errors,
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

  // Logout
  async logout(): Promise<{ success: boolean; message: string }> {
    try {
      // Call API logout endpoint
      await apiClient.post('/auth/logout');

      // Clear tokens from API client
      apiClient.clearAuthTokens();

      // Clear session check interval
      if (this.sessionCheckInterval) {
        clearInterval(this.sessionCheckInterval);
        this.sessionCheckInterval = undefined;
      }

      return {
        success: true,
        message: 'Logout berhasil.',
      };
    } catch (error: any) {
      // Even if API call fails, clear local tokens
      apiClient.clearAuthTokens();
      
      return {
        success: true,
        message: 'Logout berhasil.',
      };
    }
  }

  // Refresh access token
  async refreshToken(refreshToken: string): Promise<{
    success: boolean;
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: Date;
  }> {
    try {
      const response = await apiClient.post<ApiRefreshResponse>('/auth/refresh', {
        refreshToken,
      });

      if (response.success && response.data) {
        // Update tokens in API client
        apiClient.setAuthTokens(response.data.accessToken, response.data.refreshToken);

        return {
          success: true,
          accessToken: response.data.accessToken,
          refreshToken: response.data.refreshToken,
          expiresAt: new Date(response.data.expiresAt),
        };
      }

      return { success: false };
    } catch (error) {
      return { success: false };
    }
  }

  // Get current user profile
  async getProfile(): Promise<ApiResponse<User>> {
    try {
      return await apiClient.get<User>('/auth/me');
    } catch (error: any) {
      throw error;
    }
  }

  // Update user profile
  async updateProfile(data: UpdateProfileRequest): Promise<ApiResponse<User>> {
    try {
      return await apiClient.put<User>('/auth/profile', data);
    } catch (error: any) {
      throw error;
    }
  }

  // Forgot password
  async forgotPassword(email: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await apiClient.post<void>('/auth/forgot-password', { email });
      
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
      const response = await apiClient.post<void>('/auth/reset-password', {
        token,
        password,
        passwordConfirmation,
      });

      return {
        success: response.success,
        message: response.message || 'Password berhasil diubah. Silakan login dengan password baru.',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Gagal mengubah password.',
      };
    }
  }

  // Generate QR Code for mobile login
  async generateQRCode(): Promise<{
    success: boolean;
    sessionId?: string;
    qrCodeUrl?: string;
    expiresAt?: Date;
  }> {
    try {
      const response = await apiClient.post<QRLoginResponse>('/auth/qr/generate');

      if (response.success && response.data) {
        return {
          success: true,
          sessionId: response.data.sessionId,
          qrCodeUrl: response.data.qrCodeUrl,
          expiresAt: new Date(response.data.expiresAt),
        };
      }

      return { success: false };
    } catch (error) {
      return { success: false };
    }
  }

  // Check QR login status
  async checkQRLogin(sessionId: string): Promise<{
    success: boolean;
    user?: User;
    accessToken?: string;
    refreshToken?: string;
    status: 'pending' | 'approved' | 'expired';
  }> {
    try {
      const response = await apiClient.get<QRLoginStatusResponse>(`/auth/qr/status/${sessionId}`);

      if (response.success && response.data) {
        const { status, user, accessToken, refreshToken } = response.data;

        if (status === 'approved' && accessToken && refreshToken) {
          // Store tokens in API client
          apiClient.setAuthTokens(accessToken, refreshToken);

          return {
            success: true,
            user,
            accessToken,
            refreshToken,
            status,
          };
        }

        return {
          success: false,
          status,
        };
      }

      return {
        success: false,
        status: 'expired',
      };
    } catch (error) {
      return {
        success: false,
        status: 'expired',
      };
    }
  }

  // Validate current session
  async validateSession(): Promise<{ isValid: boolean; user?: User }> {
    try {
      if (!apiClient.hasValidToken()) {
        return { isValid: false };
      }

      const response = await this.getProfile();
      
      if (response.success && response.data) {
        const userData = response.data;
        
        // Ensure user has permissions from role-based mapping if not provided by API
        if (!userData.permissions || !Array.isArray(userData.permissions) || userData.permissions.length === 0) {
          const { ROLE_PERMISSIONS } = await import('@/types/auth');
          userData.permissions = ROLE_PERMISSIONS[userData.role] || [];
        }
        
        return { isValid: true, user: userData };
      }

      return { isValid: false };
    } catch (error) {
      return { isValid: false };
    }
  }

  // Start session validation interval
  startSessionCheck(onSessionExpired: () => void): void {
    // Clear existing interval
    if (this.sessionCheckInterval) {
      clearInterval(this.sessionCheckInterval);
    }

    // Check session every 5 minutes
    this.sessionCheckInterval = setInterval(async () => {
      const { isValid } = await this.validateSession();
      
      if (!isValid) {
        onSessionExpired();
      }
    }, 5 * 60 * 1000);
  }

  // Stop session check
  stopSessionCheck(): void {
    if (this.sessionCheckInterval) {
      clearInterval(this.sessionCheckInterval);
      this.sessionCheckInterval = undefined;
    }
  }

  // Check if API is available
  async checkApiHealth(): Promise<boolean> {
    try {
      console.log('🏥 [AuthService] Checking API health...');
      const response = await apiClient.healthCheck();
      console.log('🏥 [AuthService] Health check response:', response);
      
      // More strict health check - ensure we get expected response
      const isHealthy = response.success && 
                       response.data && 
                       response.data.status === 'ok' && 
                       response.data.service === 'Agrinova API';
      
      if (isHealthy) {
        console.log('✅ [AuthService] API is healthy and online');
      } else {
        console.warn('⚠️ [AuthService] API response invalid:', {
          success: response.success,
          status: response.data?.status,
          service: response.data?.service,
          expected: 'status: ok, service: Agrinova API'
        });
      }
                       
      return isHealthy;
    } catch (error: any) {
      console.error('❌ [AuthService] Health check failed:', {
        message: error.message,
        code: error.code,
        name: error.name,
        stack: error.stack?.split('\n')[0] // First line of stack trace
      });
      return false;
    }
  }

  // Helper methods for backward compatibility with mock auth
  getMockCredentials(): Array<{ 
    email: string; 
    password: string; 
    role: UserRole; 
    name: string;
    employeeId?: string;
    phoneNumber?: string;
    position?: string;
    company?: string;
    estate?: string;
    divisi?: string;
    assignedEstates?: string[];
    assignedEstateNames?: string[];
    assignedDivisions?: string[];
    assignedDivisionNames?: string[];
    assignedCompanies?: string[];
    assignedCompanyNames?: string[];
    reportingToAreaManagerName?: string;
  }> {
    // Return comprehensive test credentials with realistic data for all roles
    return [
      // Super Admin
      { 
        email: 'super-admin@agrinova.com', 
        password: 'password123', 
        role: 'super_admin', 
        name: 'Dadang Haryadi',
        employeeId: 'SA001',
        phoneNumber: '+62-811-1234-001',
        position: 'System Administrator'
      },
      
      // Company Admins
      { 
        email: 'admin-agrindo@agrinova.com', 
        password: 'password123', 
        role: 'company_admin', 
        name: 'Siti Nurhaliza',
        employeeId: 'CA001',
        phoneNumber: '+62-812-2345-001',
        position: 'Company Administrator',
        company: 'PT. Agrindo Sawit Mandiri'
      },
      { 
        email: 'admin-sawita@agrinova.com', 
        password: 'password123', 
        role: 'company_admin', 
        name: 'Bambang Sutrisno',
        employeeId: 'CA002',
        phoneNumber: '+62-813-3456-001',
        position: 'Company Administrator',
        company: 'PT. Sawita Unggul Nusantara'
      },
      
      // Area Managers (Multi-Company)
      { 
        email: 'area-manager-sumatra@agrinova.com', 
        password: 'password123', 
        role: 'area_manager', 
        name: 'Rita Sari Dewi',
        employeeId: 'AM001',
        phoneNumber: '+62-814-4567-001',
        position: 'Area Manager Sumatera',
        assignedCompanies: ['company-1', 'company-2'],
        assignedCompanyNames: ['PT. Agrindo Sawit Mandiri', 'PT. Sawita Unggul Nusantara']
      },
      { 
        email: 'area-manager-kalimantan@agrinova.com', 
        password: 'password123', 
        role: 'area_manager', 
        name: 'Hendra Wijaya',
        employeeId: 'AM002',
        phoneNumber: '+62-815-5678-001',
        position: 'Area Manager Kalimantan',
        assignedCompanies: ['company-1'],
        assignedCompanyNames: ['PT. Agrindo Sawit Mandiri']
      },
      
      // Managers (Multi-Estate)
      { 
        email: 'manager-multi@agrinova.com', 
        password: 'password123', 
        role: 'manager', 
        name: 'Andi Pratama',
        employeeId: 'MG001',
        phoneNumber: '+62-816-6789-001',
        position: 'Estate Manager',
        company: 'PT. Agrindo Sawit Mandiri',
        assignedEstates: ['estate-1', 'estate-2'],
        assignedEstateNames: ['Kebun Sari Indah', 'Kebun Maju Jaya'],
        reportingToAreaManagerName: 'Rita Sari Dewi'
      },
      { 
        email: 'manager-sawita@agrinova.com', 
        password: 'password123', 
        role: 'manager', 
        name: 'Dewi Lestari',
        employeeId: 'MG002',
        phoneNumber: '+62-817-7890-001',
        position: 'Estate Manager',
        company: 'PT. Sawita Unggul Nusantara',
        estate: 'Kebun Harapan Baru',
        reportingToAreaManagerName: 'Rita Sari Dewi'
      },
      
      // Asisten (Multi-Division)
      { 
        email: 'asisten-multi@agrinova.com', 
        password: 'password123', 
        role: 'asisten', 
        name: 'Sari Wulandari',
        employeeId: 'AS001',
        phoneNumber: '+62-818-8901-001',
        position: 'Asisten Kebun',
        company: 'PT. Agrindo Sawit Mandiri',
        estate: 'Kebun Sari Indah',
        assignedDivisions: ['divisi-1', 'divisi-2', 'divisi-3'],
        assignedDivisionNames: ['Divisi A', 'Divisi B', 'Divisi C']
      },
      { 
        email: 'asisten-produksi@agrinova.com', 
        password: 'password123', 
        role: 'asisten', 
        name: 'Maya Sartika',
        employeeId: 'AS002',
        phoneNumber: '+62-819-9012-001',
        position: 'Asisten Produksi',
        company: 'PT. Sawita Unggul Nusantara',
        estate: 'Kebun Harapan Baru',
        divisi: 'Divisi Utara'
      },
      
      // Mandor
      { 
        email: 'mandor-divisi-a@agrinova.com', 
        password: 'password123', 
        role: 'mandor', 
        name: 'Budi Santoso',
        employeeId: 'MD001',
        phoneNumber: '+62-820-0123-001',
        position: 'Mandor Panen',
        company: 'PT. Agrindo Sawit Mandiri',
        estate: 'Kebun Sari Indah',
        divisi: 'Divisi A'
      },
      { 
        email: 'mandor-divisi-b@agrinova.com', 
        password: 'password123', 
        role: 'mandor', 
        name: 'Joko Widodo',
        employeeId: 'MD002',
        phoneNumber: '+62-821-1234-001',
        position: 'Mandor Pemeliharaan',
        company: 'PT. Agrindo Sawit Mandiri',
        estate: 'Kebun Sari Indah',
        divisi: 'Divisi B'
      },
      { 
        email: 'mandor-sawita@agrinova.com', 
        password: 'password123', 
        role: 'mandor', 
        name: 'Rahman Hakim',
        employeeId: 'MD003',
        phoneNumber: '+62-822-2345-001',
        position: 'Mandor Panen',
        company: 'PT. Sawita Unggul Nusantara',
        estate: 'Kebun Harapan Baru',
        divisi: 'Divisi Utara'
      },
      
      // Satpam
      { 
        email: 'satpam-gate1@agrinova.com', 
        password: 'password123', 
        role: 'satpam', 
        name: 'Joko Susilo',
        employeeId: 'SP001',
        phoneNumber: '+62-823-3456-001',
        position: 'Satpam Gate 1',
        company: 'PT. Agrindo Sawit Mandiri',
        estate: 'Kebun Sari Indah'
      },
      { 
        email: 'satpam-gate2@agrinova.com', 
        password: 'password123', 
        role: 'satpam', 
        name: 'Udin Sedunia',
        employeeId: 'SP002',
        phoneNumber: '+62-824-4567-001',
        position: 'Satpam Gate 2',
        company: 'PT. Agrindo Sawit Mandiri',
        estate: 'Kebun Maju Jaya'
      },
      { 
        email: 'satpam-sawita@agrinova.com', 
        password: 'password123', 
        role: 'satpam', 
        name: 'Wawan Kurniawan',
        employeeId: 'SP003',
        phoneNumber: '+62-825-5678-001',
        position: 'Satpam Utama',
        company: 'PT. Sawita Unggul Nusantara',
        estate: 'Kebun Harapan Baru'
      },
    ];
  }

  // Get user by email (for compatibility)
  async getUserByEmail(email: string): Promise<User | null> {
    try {
      const response = await apiClient.get<User>(`/users/email/${encodeURIComponent(email)}`);
      return response.success ? response.data! : null;
    } catch (error) {
      return null;
    }
  }

  // User management functions (for admin users)
  async getAllUsers(): Promise<User[]> {
    try {
      const response = await apiClient.get<User[]>('/users');
      return response.success ? response.data! : [];
    } catch (error) {
      throw error;
    }
  }

  async createUser(userData: Partial<User> & { password: string }): Promise<User> {
    try {
      const response = await apiClient.post<User>('/users', userData);
      if (response.success && response.data) {
        return response.data;
      }
      throw new Error(response.message || 'Failed to create user');
    } catch (error) {
      throw error;
    }
  }

  async updateUser(userId: string, userData: Partial<User>): Promise<User> {
    try {
      const response = await apiClient.put<User>(`/users/${userId}`, userData);
      if (response.success && response.data) {
        return response.data;
      }
      throw new Error(response.message || 'Failed to update user');
    } catch (error) {
      throw error;
    }
  }

  async deleteUser(userId: string): Promise<void> {
    try {
      const response = await apiClient.delete(`/users/${userId}`);
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete user');
      }
    } catch (error) {
      throw error;
    }
  }

  async getUserById(userId: string): Promise<User | null> {
    try {
      const response = await apiClient.get<User>(`/users/${userId}`);
      return response.success ? response.data! : null;
    } catch (error) {
      return null;
    }
  }

  async searchUsers(query: string): Promise<User[]> {
    try {
      const response = await apiClient.get<User[]>(`/users/search?q=${encodeURIComponent(query)}`);
      return response.success ? response.data! : [];
    } catch (error) {
      return [];
    }
  }

  async getUsersByRole(role: UserRole): Promise<User[]> {
    try {
      const response = await apiClient.get<User[]>(`/users?role=${role}`);
      return response.success ? response.data! : [];
    } catch (error) {
      return [];
    }
  }

  async getUsersByEstate(estate: string): Promise<User[]> {
    try {
      const response = await apiClient.get<User[]>(`/users?estate=${encodeURIComponent(estate)}`);
      return response.success ? response.data! : [];
    } catch (error) {
      return [];
    }
  }

  async updateUserStatus(userId: string, status: 'active' | 'inactive' | 'suspended'): Promise<User> {
    try {
      const response = await apiClient.patch<User>(`/users/${userId}/status`, { status });
      if (response.success && response.data) {
        return response.data;
      }
      throw new Error(response.message || 'Failed to update user status');
    } catch (error) {
      throw error;
    }
  }
}

// Export singleton instance
export const authService = new AuthService();
export default authService;