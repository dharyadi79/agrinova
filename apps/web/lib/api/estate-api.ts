import { apiClient, ApiResponse, PaginatedResponse } from './client';
import { Estate } from '@/types/auth';

export interface CreateEstateDto {
  code: string;
  name: string;
  description?: string;
  location?: string;
  area?: number;
  companyId: string;
  isActive?: boolean;
}

export interface UpdateEstateDto {
  code?: string;
  name?: string;
  description?: string;
  location?: string;
  area?: number;
  isActive?: boolean;
}

export interface EstateQueryDto {
  companyId?: string;
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

class EstateApiService {
  private readonly basePath = '/estates';

  async getEstates(query?: EstateQueryDto): Promise<PaginatedResponse<Estate[]>> {
    const params = new URLSearchParams();
    
    if (query?.companyId) params.append('companyId', query.companyId);
    if (query?.search) params.append('search', query.search);
    if (query?.isActive !== undefined) params.append('isActive', query.isActive.toString());
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());

    const queryString = params.toString();
    const url = queryString ? `${this.basePath}?${queryString}` : this.basePath;
    
    return apiClient.get<Estate[]>(url);
  }

  async getEstatesByCompany(companyId: string): Promise<ApiResponse<Estate[]>> {
    return this.getEstates({ companyId });
  }

  async getEstate(id: string): Promise<ApiResponse<Estate>> {
    return apiClient.get<Estate>(`${this.basePath}/${id}`);
  }

  async createEstate(data: CreateEstateDto): Promise<ApiResponse<Estate>> {
    return apiClient.post<Estate>(this.basePath, data);
  }

  async updateEstate(id: string, data: UpdateEstateDto): Promise<ApiResponse<Estate>> {
    return apiClient.put<Estate>(`${this.basePath}/${id}`, data);
  }

  async deleteEstate(id: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
    return apiClient.delete<{ success: boolean; message: string }>(`${this.basePath}/${id}`);
  }

  async getEstateStats(id: string): Promise<ApiResponse<{
    divisionCount: number;
    blockCount: number;
    userCount: number;
  }>> {
    return apiClient.get<{
      divisionCount: number;
      blockCount: number;
      userCount: number;
    }>(`${this.basePath}/${id}/stats`);
  }
}

export const estateApiService = new EstateApiService();
export default estateApiService;