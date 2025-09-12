import cookieApiClient from './cookie-client';
import type {
  Employee,
  CreateEmployeeRequest,
  UpdateEmployeeRequest,
  EmployeeFilters,
  EmployeesResponse,
  EmployeeStatistics,
  BulkUpdateRequest,
  BulkUpdateResponse,
} from '@/types/employee';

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
    
    const response = await cookieApiClient.get<EmployeesResponse>(url);
    return response.data || response as any;
  }

  static async getEmployeeById(id: string): Promise<Employee> {
    const response = await cookieApiClient.get<Employee>(`${this.baseUrl}/${id}`);
    return response.data || response as any;
  }

  static async getEmployeeByEmployeeId(employeeId: string): Promise<Employee> {
    const response = await cookieApiClient.get<Employee>(`${this.baseUrl}/by-employee-id/${employeeId}`);
    return response.data || response as any;
  }

  static async createEmployee(data: CreateEmployeeRequest): Promise<Employee> {
    const response = await cookieApiClient.post<Employee>(this.baseUrl, data);
    return response.data || response as any;
  }

  static async updateEmployee(id: string, data: UpdateEmployeeRequest): Promise<Employee> {
    const response = await cookieApiClient.patch<Employee>(`${this.baseUrl}/${id}`, data);
    return response.data || response as any;
  }

  static async deleteEmployee(id: string): Promise<void> {
    await cookieApiClient.delete(`${this.baseUrl}/${id}`);
  }

  static async getEmployeeStatistics(): Promise<EmployeeStatistics> {
    const response = await cookieApiClient.get<EmployeeStatistics>(`${this.baseUrl}/statistics`);
    return response.data || response as any;
  }

  static async bulkUpdateEmployees(data: BulkUpdateRequest): Promise<BulkUpdateResponse> {
    const response = await cookieApiClient.patch<BulkUpdateResponse>(`${this.baseUrl}/bulk-update`, data);
    return response.data || response as any;
  }
}

// Re-export types and constants from the types module
export type {
  Employee,
  CreateEmployeeRequest,
  UpdateEmployeeRequest,
  EmployeeFilters,
  EmployeesResponse,
  EmployeeStatistics,
  BulkUpdateRequest,
  BulkUpdateResponse,
} from '@/types/employee';

export { EmployeeType, EMPLOYEE_TYPE_LABELS } from '@/types/employee';