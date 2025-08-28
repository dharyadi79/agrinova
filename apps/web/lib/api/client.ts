import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { runtimeConfig } from '@/lib/config/runtime-config';
import { secureTokenStorage } from '@/lib/auth/secure-storage';

// API Configuration using runtime config
const API_BASE_URL = runtimeConfig.apiUrl;
const API_TIMEOUT = 15000; // 15 seconds (shorter for faster feedback)

// Debug logging for production
if (typeof window !== 'undefined' && runtimeConfig.debug) {
  console.group('🔧 API Client Configuration');
  console.log('🔗 API_BASE_URL:', API_BASE_URL);
  console.log('⏱️ API_TIMEOUT:', API_TIMEOUT);
  console.log('🌍 Environment:', runtimeConfig.environment);
  console.log('🐛 Debug Mode:', runtimeConfig.debug);
  console.groupEnd();
}

// Environment-based storage strategy
const USE_SECURE_STORAGE = process.env.NODE_ENV === 'production' || runtimeConfig.useSecureStorage;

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

class ApiClient {
  private axiosInstance: AxiosInstance;
  private isRefreshing = false;
  private failedQueue: Array<{
    resolve: (value?: any) => void;
    reject: (reason?: any) => void;
  }> = [];

  constructor() {
    this.axiosInstance = axios.create({
      baseURL: API_BASE_URL,
      timeout: API_TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    // Request interceptor to add auth token and platform header
    this.axiosInstance.interceptors.request.use(
      (config) => {
        const token = USE_SECURE_STORAGE 
          ? secureTokenStorage.getAccessToken()
          : this.getAccessToken();
          
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        
        // Add platform header for web requests
        config.headers['x-platform'] = 'WEB';
        
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor to handle token refresh
    this.axiosInstance.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
          if (this.isRefreshing) {
            // If we're already refreshing, queue the request
            return new Promise((resolve, reject) => {
              this.failedQueue.push({ resolve, reject });
            }).then((token) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return this.axiosInstance(originalRequest);
            }).catch((err) => {
              return Promise.reject(err);
            });
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            const refreshToken = USE_SECURE_STORAGE 
              ? secureTokenStorage.getRefreshToken()
              : this.getRefreshToken();
              
            if (!refreshToken) {
              throw new Error('No refresh token available');
            }

            const response = await this.axiosInstance.post('/auth/refresh', {
              refreshToken,
            });

            const { accessToken, refreshToken: newRefreshToken, expiresAt } = response.data.data;
            
            if (USE_SECURE_STORAGE) {
              secureTokenStorage.setTokens(accessToken, newRefreshToken, expiresAt);
            } else {
              this.setTokens(accessToken, newRefreshToken);
            }
            
            // Process queued requests
            this.processQueue(accessToken, null);
            
            // Retry original request
            originalRequest.headers.Authorization = `Bearer ${accessToken}`;
            return this.axiosInstance(originalRequest);
          } catch (refreshError) {
            this.processQueue(null, refreshError);
            if (USE_SECURE_STORAGE) {
              secureTokenStorage.clearTokens();
            } else {
              this.clearTokens();
            }
            
            // Redirect to login if on client side
            if (typeof window !== 'undefined') {
              window.location.href = '/login';
            }
            
            return Promise.reject(refreshError);
          } finally {
            this.isRefreshing = false;
          }
        }

        return Promise.reject(error);
      }
    );
  }

  private processQueue(token: string | null, error: any) {
    this.failedQueue.forEach(({ resolve, reject }) => {
      if (error) {
        reject(error);
      } else {
        resolve(token);
      }
    });
    
    this.failedQueue = [];
  }

  private getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('agrinova_access_token');
  }

  private getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('agrinova_refresh_token');
  }

  private setTokens(accessToken: string, refreshToken: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem('agrinova_access_token', accessToken);
    localStorage.setItem('agrinova_refresh_token', refreshToken);
  }

  private clearTokens(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('agrinova_access_token');
    localStorage.removeItem('agrinova_refresh_token');
    localStorage.removeItem('agrinova_auth'); // Clear old auth session
  }

  // Generic HTTP methods
  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<ApiResponse<T>> = await this.axiosInstance.get(url, config);
      return response.data;
    } catch (error) {
      throw this.handleApiError(error);
    }
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<ApiResponse<T>> = await this.axiosInstance.post(url, data, config);
      return response.data;
    } catch (error) {
      throw this.handleApiError(error);
    }
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<ApiResponse<T>> = await this.axiosInstance.put(url, data, config);
      return response.data;
    } catch (error) {
      throw this.handleApiError(error);
    }
  }

  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<ApiResponse<T>> = await this.axiosInstance.patch(url, data, config);
      return response.data;
    } catch (error) {
      throw this.handleApiError(error);
    }
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<ApiResponse<T>> = await this.axiosInstance.delete(url, config);
      return response.data;
    } catch (error) {
      throw this.handleApiError(error);
    }
  }

  // Handle API errors consistently
  private handleApiError(error: any): ApiResponse {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        // Server responded with error status
        const { status, data } = error.response;
        
        if (status === 422 && data.errors) {
          // Validation errors
          return {
            success: false,
            message: data.message || 'Validasi gagal',
            errors: data.errors,
          };
        }
        
        if (status === 401) {
          return {
            success: false,
            message: 'Sesi login telah berakhir. Silakan login kembali.',
          };
        }
        
        if (status === 403) {
          return {
            success: false,
            message: 'Anda tidak memiliki akses untuk melakukan tindakan ini.',
          };
        }
        
        if (status === 404) {
          return {
            success: false,
            message: 'Data yang diminta tidak ditemukan.',
          };
        }
        
        if (status >= 500) {
          return {
            success: false,
            message: 'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
          };
        }
        
        return {
          success: false,
          message: data.message || `Error ${status}: ${error.message}`,
          errors: data.errors,
        };
      }
      
      if (error.request) {
        // Network error
        return {
          success: false,
          message: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
        };
      }
    }
    
    return {
      success: false,
      message: 'Terjadi kesalahan yang tidak terduga.',
    };
  }

  // Token management methods
  public setAuthTokens(accessToken: string, refreshToken: string, expiresAt?: string): void {
    if (USE_SECURE_STORAGE) {
      const expiration = expiresAt || new Date(Date.now() + 15 * 60 * 1000).toISOString(); // Default 15 minutes
      secureTokenStorage.setTokens(accessToken, refreshToken, expiration);
      console.log('🔒 Tokens stored securely in memory + sessionStorage');
    } else {
      this.setTokens(accessToken, refreshToken);
      console.log('🔓 Tokens stored in localStorage (development mode)');
    }
  }

  public clearAuthTokens(): void {
    if (USE_SECURE_STORAGE) {
      secureTokenStorage.clearTokens();
      console.log('🔒 Secure tokens cleared');
    } else {
      this.clearTokens();
      console.log('🔓 localStorage tokens cleared');
    }
  }

  public hasValidToken(): boolean {
    const token = USE_SECURE_STORAGE 
      ? secureTokenStorage.getAccessToken()
      : this.getAccessToken();
      
    const hasToken = !!token;
    console.log('🔑 ApiClient.hasValidToken():', hasToken, 'Storage mode:', USE_SECURE_STORAGE ? 'SECURE' : 'DEV');
    return hasToken;
  }

  public isTokenExpired(): boolean {
    if (USE_SECURE_STORAGE) {
      return secureTokenStorage.isTokenExpired();
    } else {
      // For localStorage, we don't track expiration precisely
      return !this.hasValidToken();
    }
  }

  // Health check method - special handling since it doesn't return ApiResponse wrapper
  async healthCheck(): Promise<ApiResponse<{ status: string; timestamp: string; service: string }>> {
    try {
      console.log('🏥 Health check - API Base URL:', this.axiosInstance.defaults.baseURL);
      console.log('🏥 Health check - Making request to /health');
      
      const response: AxiosResponse<{ status: string; timestamp: string; service: string }> = await this.axiosInstance.get('/health', {
        timeout: 10000, // 10 seconds timeout
        validateStatus: (status) => status < 500 // Accept any status code below 500
      });
      
      console.log('🏥 Health check response status:', response.status);
      console.log('🏥 Health check response data:', response.data);
      
      // Check if response has expected structure
      if (response.data && response.data.status === 'ok' && response.data.service === 'Agrinova API') {
        console.log('✅ Health check successful - API is online');
        return {
          success: true,
          data: response.data,
          message: 'Health check successful'
        };
      } else {
        console.warn('⚠️ Health check - unexpected response format:', response.data);
        return {
          success: false,
          message: 'Health check failed - unexpected response format'
        };
      }
    } catch (error: any) {
      console.error('❌ Health check request failed:', error.message);
      console.error('❌ Health check error details:', {
        code: error.code,
        status: error.response?.status,
        statusText: error.response?.statusText,
        baseURL: this.axiosInstance.defaults.baseURL,
        timeout: this.axiosInstance.defaults.timeout
      });
      
      return {
        success: false,
        message: `Health check failed: ${error.message}`
      };
    }
  }

  // Auth login method - special handling since it doesn't return ApiResponse wrapper
  async login<T = any>(data: any): Promise<ApiResponse<T>> {
    try {
      console.log('🔍 [ApiClient] Making login request to:', this.axiosInstance.defaults.baseURL + '/auth/login');
      console.log('🔍 [ApiClient] Login request data:', data);
      
      const response: AxiosResponse<T> = await this.axiosInstance.post('/auth/login', data);
      
      console.log('🔍 [ApiClient] Raw HTTP response status:', response.status);
      console.log('🔍 [ApiClient] Raw HTTP response data:', response.data);
      
      // Wrap the direct response in ApiResponse format
      return {
        success: true,
        data: response.data,
        message: 'Login successful'
      };
    } catch (error) {
      console.error('🔍 [ApiClient] Login request failed:', error);
      if (error.response) {
        console.error('🔍 [ApiClient] Error response status:', error.response.status);
        console.error('🔍 [ApiClient] Error response data:', error.response.data);
      }
      return this.handleApiError(error);
    }
  }
}

// Export singleton instance
export const apiClient = new ApiClient();

// Export types and client
export { ApiClient };
export default apiClient;