import { apiClient, ApiResponse, PaginatedResponse } from './client';
import { Company } from '@/types/auth';

export interface CreateCompanyDto {
  code: string;
  name: string;
  description?: string;
  isActive?: boolean;
}

export interface UpdateCompanyDto {
  code?: string;
  name?: string;
  description?: string;
  isActive?: boolean;
}

export interface CompanyQueryDto {
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

class CompanyApiService {
  private readonly basePath = '/companies';

  async getCompanies(query?: CompanyQueryDto): Promise<PaginatedResponse<Company[]>> {
    const params = new URLSearchParams();
    
    if (query?.search) params.append('search', query.search);
    if (query?.isActive !== undefined) params.append('isActive', query.isActive.toString());
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());

    const queryString = params.toString();
    const url = queryString ? `${this.basePath}?${queryString}` : this.basePath;
    
    return apiClient.get<Company[]>(url);
  }

  async getCompany(id: string): Promise<ApiResponse<Company>> {
    return apiClient.get<Company>(`${this.basePath}/${id}`);
  }

  async createCompany(data: CreateCompanyDto): Promise<ApiResponse<Company>> {
    return apiClient.post<Company>(this.basePath, data);
  }

  async updateCompany(id: string, data: UpdateCompanyDto): Promise<ApiResponse<Company>> {
    return apiClient.put<Company>(`${this.basePath}/${id}`, data);
  }

  async deleteCompany(id: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
    return apiClient.delete<{ success: boolean; message: string }>(`${this.basePath}/${id}`);
  }

  async getCompanyStats(id: string): Promise<ApiResponse<{
    estateCount: number;
    divisionCount: number;
    userCount: number;
    totalArea: number;
  }>> {
    return apiClient.get<{
      estateCount: number;
      divisionCount: number;
      userCount: number;
      totalArea: number;
    }>(`${this.basePath}/${id}/stats`);
  }
}

export const companyApiService = new CompanyApiService();
export default companyApiService;