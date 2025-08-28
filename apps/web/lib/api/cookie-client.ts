import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { runtimeConfig } from '@/lib/config/runtime-config';

// API Configuration
const API_BASE_URL = runtimeConfig.apiUrl;
const API_TIMEOUT = 15000; // 15 seconds

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> extends ApiResponse<T> {
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CookieLoginResponse {
  success: boolean;
  message: string;
  csrfToken: string;
  user: any;
  expiresAt: string;
}

class CookieApiClient {
  private axiosInstance: AxiosInstance;
  private csrfToken: string | null = null;
  private isRefreshing = false;

  constructor() {
    this.axiosInstance = axios.create({
      baseURL: API_BASE_URL,
      timeout: API_TIMEOUT,
      withCredentials: true, // Important: Send cookies with requests
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    // Initialize CSRF token from cookie if available
    if (typeof window !== 'undefined') {
      this.initializeCSRFToken();
    }

    // Request interceptor to add CSRF token and platform header
    this.axiosInstance.interceptors.request.use(
      (config) => {
        // Add CSRF token for non-GET requests
        if (config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
          if (this.csrfToken) {
            config.headers['x-csrf-token'] = this.csrfToken;
          }
        }

        // Add platform header for web requests
        config.headers['x-platform'] = 'WEB';

        // Add device ID if available
        const deviceId = this.getDeviceId();
        if (deviceId) {
          config.headers['x-device-id'] = deviceId;
        }

        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor to handle session refresh and CSRF token updates
    this.axiosInstance.interceptors.response.use(
      (response) => {
        // Update CSRF token if provided in response
        if (response.data?.csrfToken) {
          this.csrfToken = response.data.csrfToken;
          if (typeof window !== 'undefined') {
            // Store in a non-httpOnly cookie for JS access
            document.cookie = `csrf_token=${this.csrfToken}; path=/; SameSite=Strict${
              window.location.protocol === 'https:' ? '; Secure' : ''
            }`;
          }
        }
        return response;
      },
      async (error) => {
        const originalRequest = error.config;

        // Handle 401 Unauthorized - try to refresh session
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          if (!this.isRefreshing) {
            this.isRefreshing = true;

            try {
              const refreshResponse = await this.axiosInstance.post('/auth/web/refresh');
              
              if (refreshResponse.data?.success && refreshResponse.data?.csrfToken) {
                this.csrfToken = refreshResponse.data.csrfToken;
                this.isRefreshing = false;
                
                // Retry the original request with new CSRF token
                if (originalRequest.method && !['get', 'head', 'options'].includes(originalRequest.method.toLowerCase())) {
                  originalRequest.headers['x-csrf-token'] = this.csrfToken;
                }
                
                return this.axiosInstance(originalRequest);
              }
            } catch (refreshError) {
              this.isRefreshing = false;
              // Refresh failed, redirect to login
              if (typeof window !== 'undefined') {
                window.location.href = '/login';
              }
              return Promise.reject(refreshError);
            }
          }
        }

        return Promise.reject(this.handleApiError(error));
      }
    );
  }

  private initializeCSRFToken(): void {
    // Read CSRF token from cookie
    const csrfCookie = document.cookie
      .split('; ')
      .find(row => row.startsWith('csrf_token='));
    
    if (csrfCookie) {
      this.csrfToken = csrfCookie.split('=')[1];
    }
  }

  private getDeviceId(): string {
    if (typeof window === 'undefined') return '';
    
    let deviceId = localStorage.getItem('agrinova_device_id');
    if (!deviceId) {
      deviceId = `web_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('agrinova_device_id', deviceId);
    }
    return deviceId;
  }

  private handleApiError(error: any): any {
    if (error.response) {
      const { status, data } = error.response;
      
      if (data?.message || data?.errors) {
        return {
          message: data.message || 'Terjadi kesalahan pada server',
          errors: data.errors,
          status,
        };
      }

      return {
        message: this.getErrorMessageByStatus(status),
        status,
      };
    }

    if (error.code === 'ECONNABORTED') {
      return {
        message: 'Request timeout. Periksa koneksi internet Anda.',
        code: error.code,
      };
    }

    return {
      message: error.message || 'Tidak dapat terhubung ke server',
      code: error.code || 'NETWORK_ERROR',
    };
  }

  private getErrorMessageByStatus(status: number): string {
    const errorMessages: Record<number, string> = {
      400: 'Bad Request - Data yang dikirim tidak valid',
      401: 'Unauthorized - Silakan login ulang',
      403: 'Forbidden - Anda tidak memiliki akses',
      404: 'Not Found - Resource tidak ditemukan',
      422: 'Validation Error - Data tidak valid',
      429: 'Too Many Requests - Terlalu banyak permintaan',
      500: 'Internal Server Error - Kesalahan server',
      502: 'Bad Gateway - Server tidak dapat diakses',
      503: 'Service Unavailable - Server sedang maintenance',
      504: 'Gateway Timeout - Server tidak merespons',
    };

    return errorMessages[status] || `HTTP Error ${status}`;
  }

  // Cookie-based login
  async login(data: {
    username: string;
    password: string;
    rememberMe?: boolean;
    platform?: string;
  }): Promise<ApiResponse<CookieLoginResponse>> {
    try {
      const response = await this.axiosInstance.post<CookieLoginResponse>('/auth/web/login', {
        username: data.username,
        password: data.password,
        rememberMe: data.rememberMe,
      });

      if (response.data?.success && response.data?.csrfToken) {
        this.csrfToken = response.data.csrfToken;
      }

      return {
        success: true,
        data: response.data,
        message: response.data?.message || 'Login berhasil',
      };
    } catch (error: any) {
      throw this.handleApiError(error);
    }
  }

  // Cookie-based logout
  async logout(): Promise<ApiResponse<void>> {
    try {
      const response = await this.axiosInstance.post<{ success: boolean; message: string }>('/auth/web/logout');
      
      // Clear local CSRF token
      this.csrfToken = null;
      
      return {
        success: true,
        message: response.data?.message || 'Logout berhasil',
      };
    } catch (error: any) {
      // Even if logout fails, clear local state
      this.csrfToken = null;
      return {
        success: true,
        message: 'Logout berhasil',
      };
    }
  }

  // Get current user profile (cookie-based)
  async getCurrentUser(): Promise<ApiResponse<any>> {
    try {
      const response = await this.axiosInstance.get('/auth/web/me');
      
      return {
        success: true,
        data: response.data,
      };
    } catch (error: any) {
      throw this.handleApiError(error);
    }
  }

  // Get new CSRF token
  async refreshCSRFToken(): Promise<ApiResponse<{ csrfToken: string }>> {
    try {
      const response = await this.axiosInstance.get<{ csrfToken: string }>('/auth/web/csrf-token');
      
      if (response.data?.csrfToken) {
        this.csrfToken = response.data.csrfToken;
      }

      return {
        success: true,
        data: response.data,
      };
    } catch (error: any) {
      throw this.handleApiError(error);
    }
  }

  // Standard HTTP methods
  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.axiosInstance.get<T>(url, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error: any) {
      throw this.handleApiError(error);
    }
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.axiosInstance.post<T>(url, data, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error: any) {
      throw this.handleApiError(error);
    }
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.axiosInstance.put<T>(url, data, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error: any) {
      throw this.handleApiError(error);
    }
  }

  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.axiosInstance.patch<T>(url, data, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error: any) {
      throw this.handleApiError(error);
    }
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.axiosInstance.delete<T>(url, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error: any) {
      throw this.handleApiError(error);
    }
  }

  // Get CSRF token for manual use
  getCSRFToken(): string | null {
    return this.csrfToken;
  }

  // Check if user is authenticated (has valid session cookie)
  async checkAuth(): Promise<boolean> {
    try {
      const response = await this.getCurrentUser();
      return response.success;
    } catch {
      return false;
    }
  }
}

// Create and export singleton instance
const cookieApiClient = new CookieApiClient();
export default cookieApiClient;