import { EmployeeType } from '@prisma/client';
import { apiClient } from './client';

export interface Employee {
  id: string;
  companyId: string;
  employeeId: string;
  fullName: string;
  position?: string;
  department?: string;
  phone?: string;
  address?: string;
  birthDate?: string;
  hireDate?: string;
  isActive: boolean;
  employeeType: EmployeeType;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEmployeeRequest {
  employeeId: string;
  fullName: string;
  position?: string;
  department?: string;
  phone?: string;
  address?: string;
  birthDate?: string;
  hireDate?: string;
  isActive?: boolean;
  employeeType?: EmployeeType;
}

export interface UpdateEmployeeRequest extends Partial<CreateEmployeeRequest> {}

export interface EmployeeFilters {
  page?: number;
  limit?: number;
  search?: string;
  employeeType?: EmployeeType;
  department?: string;
  position?: string;
  isActive?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface EmployeesResponse {
  data: Employee[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface EmployeeStatistics {
  total: number;
  active: number;
  inactive: number;
  recentHires: number;
  byType: Record<string, number>;
  byDepartment: Record<string, number>;
}

export interface BulkUpdateRequest {
  ids: string[];
  updates: Partial<UpdateEmployeeRequest>;
}

export interface BulkUpdateResponse {
  updated: number;
}

export class EmployeeAPI {
  private static baseUrl = '/employees';

  static async getEmployees(filters?: EmployeeFilters): Promise<EmployeesResponse> {
    const params = new URLSearchParams();
    
    if (filters?.page) params.set('page', filters.page.toString());
    if (filters?.limit) params.set('limit', filters.limit.toString());
    if (filters?.search) params.set('search', filters.search);
    if (filters?.employeeType) params.set('employeeType', filters.employeeType);
    if (filters?.department) params.set('department', filters.department);
    if (filters?.position) params.set('position', filters.position);
    if (filters?.isActive !== undefined) params.set('isActive', filters.isActive.toString());
    if (filters?.sortBy) params.set('sortBy', filters.sortBy);
    if (filters?.sortOrder) params.set('sortOrder', filters.sortOrder);

    const queryString = params.toString();
    const url = queryString ? `${this.baseUrl}?${queryString}` : this.baseUrl;
    
    const response = await apiClient.get<EmployeesResponse>(url);
    return response.data || response as any;
  }

  static async getEmployeeById(id: string): Promise<Employee> {
    const response = await apiClient.get<Employee>(`${this.baseUrl}/${id}`);
    return response.data || response as any;
  }

  static async getEmployeeByEmployeeId(employeeId: string): Promise<Employee> {
    const response = await apiClient.get<Employee>(`${this.baseUrl}/by-employee-id/${employeeId}`);
    return response.data || response as any;
  }

  static async createEmployee(data: CreateEmployeeRequest): Promise<Employee> {
    const response = await apiClient.post<Employee>(this.baseUrl, data);
    return response.data || response as any;
  }

  static async updateEmployee(id: string, data: UpdateEmployeeRequest): Promise<Employee> {
    const response = await apiClient.patch<Employee>(`${this.baseUrl}/${id}`, data);
    return response.data || response as any;
  }

  static async deleteEmployee(id: string): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${id}`);
  }

  static async getEmployeeStatistics(): Promise<EmployeeStatistics> {
    const response = await apiClient.get<EmployeeStatistics>(`${this.baseUrl}/statistics`);
    return response.data || response as any;
  }

  static async bulkUpdateEmployees(data: BulkUpdateRequest): Promise<BulkUpdateResponse> {
    const response = await apiClient.patch<BulkUpdateResponse>(`${this.baseUrl}/bulk-update`, data);
    return response.data || response as any;
  }
}

export const EMPLOYEE_TYPE_LABELS: Record<EmployeeType, string> = {
  BULANAN: 'Karyawan Bulanan',
  KHT: 'Karyawan Harian Tetap',
  BORONGAN: 'Karyawan Borongan',
  KHL: 'Karyawan Harian Lepas',
};