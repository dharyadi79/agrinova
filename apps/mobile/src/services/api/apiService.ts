import { StorageService } from '../storage/storageService';
import { SyncRequest, SyncResponse } from '../../../core/dto/SyncDto';
import { LoginRequest, LoginResponse } from '../../../domains/auth/entities/User';

const API_BASE_URL = 'http://localhost:3001/api'; // Replace with actual API URL

class ApiClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    const token = await StorageService.getAuthToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return headers;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const headers = await this.getAuthHeaders();

    const config: RequestInit = {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, config);

      if (!response.ok) {
        if (response.status === 401) {
          // Token expired, clear auth data
          await StorageService.removeAuthToken();
          await StorageService.removeUserData();
          throw new Error('Authentication required');
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

const apiClient = new ApiClient(API_BASE_URL);

export class ApiService {
  // Auth endpoints
  static async login(credentials: LoginRequest): Promise<LoginResponse> {
    return apiClient.post<LoginResponse>('/auth/login', credentials);
  }

  static async logout(): Promise<void> {
    return apiClient.post<void>('/auth/logout');
  }

  static async refreshToken(): Promise<{ token: string }> {
    return apiClient.post<{ token: string }>('/auth/refresh');
  }

  // Sync endpoint
  static async sync(syncRequest: SyncRequest): Promise<SyncResponse> {
    return apiClient.post<SyncResponse>('/sync', syncRequest);
  }

  // Panen endpoints
  static async getPanen(filters?: any): Promise<any[]> {
    const queryParams = filters ? new URLSearchParams(filters).toString() : '';
    const endpoint = queryParams ? `/panen?${queryParams}` : '/panen';
    return apiClient.get<any[]>(endpoint);
  }

  static async createPanen(data: any): Promise<any> {
    return apiClient.post<any>('/panen', data);
  }

  static async updatePanen(id: string, data: any): Promise<any> {
    return apiClient.put<any>(`/panen/${id}`, data);
  }

  // Gate Check endpoints
  static async getGateChecks(filters?: any): Promise<any[]> {
    const queryParams = filters ? new URLSearchParams(filters).toString() : '';
    const endpoint = queryParams ? `/gate-check?${queryParams}` : '/gate-check';
    return apiClient.get<any[]>(endpoint);
  }

  static async createGateCheck(data: any): Promise<any> {
    return apiClient.post<any>('/gate-check', data);
  }

  static async updateGateCheck(id: string, data: any): Promise<any> {
    return apiClient.put<any>(`/gate-check/${id}`, data);
  }

  // Approval endpoints
  static async getApprovals(filters?: any): Promise<any[]> {
    const queryParams = filters ? new URLSearchParams(filters).toString() : '';
    const endpoint = queryParams ? `/approval?${queryParams}` : '/approval';
    return apiClient.get<any[]>(endpoint);
  }

  static async createApproval(data: any): Promise<any> {
    return apiClient.post<any>('/approval', data);
  }

  // Master data endpoints
  static async getCompanies(): Promise<any[]> {
    return apiClient.get<any[]>('/companies');
  }

  static async getEstates(companyId?: string): Promise<any[]> {
    const endpoint = companyId ? `/estates?companyId=${companyId}` : '/estates';
    return apiClient.get<any[]>(endpoint);
  }

  static async getDivisi(estateId?: string): Promise<any[]> {
    const endpoint = estateId ? `/divisi?estateId=${estateId}` : '/divisi';
    return apiClient.get<any[]>(endpoint);
  }

  static async getBlok(divisiId?: string): Promise<any[]> {
    const endpoint = divisiId ? `/blok?divisiId=${divisiId}` : '/blok';
    return apiClient.get<any[]>(endpoint);
  }

  static async getKaryawan(divisiId?: string): Promise<any[]> {
    const endpoint = divisiId ? `/karyawan?divisiId=${divisiId}` : '/karyawan';
    return apiClient.get<any[]>(endpoint);
  }
}