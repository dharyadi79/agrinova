import { apiClient } from './client';

export interface ApiKey {
  id: string;
  name: string;
  application: 'TIMBANGAN' | 'GRADING' | 'FINANCE' | 'HRIS';
  key?: string;
  keyPrefix: string;
  isActive: boolean;
  lastUsedAt?: Date;
  expiresAt?: Date;
  createdAt: Date;
  description?: string;
}

export interface CreateApiKeyRequest {
  name: string;
  application: 'TIMBANGAN' | 'GRADING' | 'FINANCE' | 'HRIS';
  description?: string;
  expiresAt?: string;
}

export interface ApiKeyStats {
  total: number;
  active: number;
  inactive: number;
  byApplication: {
    TIMBANGAN: number;
    GRADING: number;
    FINANCE: number;
    HRIS: number;
  };
  recentlyUsed: number;
  expiringSoon: number;
}

export class ApiManagementService {
  /**
   * Get all API keys
   */
  static async getAllApiKeys(): Promise<ApiKey[]> {
    const response = await apiClient.get('/api-keys');
    return response.data.data;
  }

  /**
   * Get API key by ID
   */
  static async getApiKeyById(id: string): Promise<ApiKey> {
    const response = await apiClient.get(`/api-keys/${id}`);
    return response.data.data;
  }

  /**
   * Create new API key
   */
  static async createApiKey(data: CreateApiKeyRequest): Promise<ApiKey> {
    const response = await apiClient.post('/api-keys', data);
    return response.data.data;
  }

  /**
   * Toggle API key status (activate/deactivate)
   */
  static async toggleApiKeyStatus(id: string): Promise<ApiKey> {
    const response = await apiClient.put(`/api-keys/${id}/toggle`);
    return response.data.data;
  }

  /**
   * Regenerate API key
   */
  static async regenerateApiKey(id: string): Promise<ApiKey> {
    const response = await apiClient.put(`/api-keys/${id}/regenerate`);
    return response.data.data;
  }

  /**
   * Delete API key
   */
  static async deleteApiKey(id: string): Promise<void> {
    await apiClient.delete(`/api-keys/${id}`);
  }

  /**
   * Get API key statistics
   */
  static async getApiKeyStats(): Promise<ApiKeyStats> {
    const response = await apiClient.get('/api-keys/stats/overview');
    return response.data.data;
  }

  /**
   * Test API connectivity for different integrations
   */
  static async testIntegrationConnectivity(application: string): Promise<{
    success: boolean;
    responseTime: number;
    status: string;
  }> {
    try {
      const startTime = Date.now();
      let endpoint = '';
      
      switch (application) {
        case 'TIMBANGAN':
          endpoint = '/pks/timbang';
          break;
        case 'GRADING':
          endpoint = '/pks/grading';
          break;
        case 'FINANCE':
          endpoint = '/finance/transactions';
          break;
        case 'HRIS':
          endpoint = '/hris/employees';
          break;
        default:
          throw new Error('Invalid application type');
      }

      // This is a mock test - in real implementation, you might want to have
      // a dedicated health check endpoint for each integration
      const response = await apiClient.get(`${endpoint}/health`);
      const responseTime = Date.now() - startTime;

      return {
        success: response.success,
        responseTime,
        status: 'Connected'
      };
    } catch (error) {
      return {
        success: false,
        responseTime: 0,
        status: 'Connection Failed'
      };
    }
  }

  /**
   * Get integration logs for specific application
   */
  static async getIntegrationLogs(application: string, limit: number = 100): Promise<any[]> {
    try {
      let endpoint = '';
      
      switch (application) {
        case 'TIMBANGAN':
          endpoint = '/pks/timbang/history';
          break;
        case 'GRADING':
          endpoint = '/pks/grading/history';
          break;
        case 'FINANCE':
          endpoint = '/finance/transactions/history';
          break;
        case 'HRIS':
          endpoint = '/hris/employees/history';
          break;
        default:
          throw new Error('Invalid application type');
      }

      const response = await apiClient.get(`${endpoint}?limit=${limit}`);
      return response.data.data || [];
    } catch (error) {
      console.error('Failed to fetch integration logs:', error);
      return [];
    }
  }

  /**
   * Get integration statistics
   */
  static async getIntegrationStats(companyId: string): Promise<{
    timbang?: any;
    grading?: any;
    finance?: any;
    hris?: any;
  }> {
    try {
      const [timbangStats, gradingStats, financeStats, hrisStats] = await Promise.allSettled([
        apiClient.get(`/pks/stats/${companyId}`),
        apiClient.get(`/pks/grading/stats/${companyId}`),
        apiClient.get(`/finance/stats/${companyId}`),
        apiClient.get(`/hris/stats/${companyId}`)
      ]);

      return {
        timbang: timbangStats.status === 'fulfilled' ? timbangStats.value.data.data : null,
        grading: gradingStats.status === 'fulfilled' ? gradingStats.value.data.data : null,
        finance: financeStats.status === 'fulfilled' ? financeStats.value.data.data : null,
        hris: hrisStats.status === 'fulfilled' ? hrisStats.value.data.data : null,
      };
    } catch (error) {
      console.error('Failed to fetch integration statistics:', error);
      return {};
    }
  }
}