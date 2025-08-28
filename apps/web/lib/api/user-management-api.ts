import { apiClient } from './client';
import { User, UserRole } from '@/types/auth';

export interface UserFilters {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole | 'all';
  estate?: string;
  division?: string;
  status?: string;
  assignmentType?: string;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  fullName: string;
  password: string;
  role: UserRole;
  companyId: string;
  phone?: string;
  employeeId?: string;
  // For single assignments (legacy roles)
  estateId?: string;
  divisionId?: string;
  // For multi-assignments
  assignedEstateIds?: string[];
  assignedDivisionIds?: string[];
  assignedCompanyIds?: string[];
  mustChangePassword?: boolean;
  emailVerified?: boolean;
  isActive?: boolean;
}

export interface UpdateUserRequest extends Partial<Omit<CreateUserRequest, 'password' | 'companyId'>> {}

export interface BulkUserActionRequest {
  userIds: string[];
  action: 'activate' | 'deactivate' | 'suspend' | 'delete';
}

export interface UserStatistics {
  total: number;
  active: number;
  inactive: number;
  suspended: number;
  byRole: Record<string, number>;
  byEstate: Record<string, number>;
  byDivision: Record<string, number>;
}

export interface UsersResponse {
  data: User[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface Estate {
  id: string;
  name: string;
  code: string;
}

export interface Division {
  id: string;
  name: string;
  code: string;
}

export interface Company {
  id: string;
  name: string;
  code: string;
}

export class UserManagementAPI {
  /**
   * Get users with filtering and pagination
   */
  static async getUsers(filters: UserFilters = {}): Promise<UsersResponse> {
    const params = new URLSearchParams();
    
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.limit) params.append('limit', filters.limit.toString());
    if (filters.search) params.append('search', filters.search);
    if (filters.role && filters.role !== 'all') params.append('role', filters.role);
    if (filters.estate && filters.estate !== 'all') params.append('estate', filters.estate);
    if (filters.division && filters.division !== 'all') params.append('division', filters.division);
    if (filters.status && filters.status !== 'all') params.append('status', filters.status);
    if (filters.assignmentType && filters.assignmentType !== 'all') params.append('assignmentType', filters.assignmentType);
    
    const response = await apiClient.get(`/users?${params.toString()}`);
    return response.data || response; // Handle both wrapped and direct responses
  }

  /**
   * Get user statistics
   */
  static async getUserStatistics(): Promise<UserStatistics> {
    const response = await apiClient.get('/users/statistics');
    return response.data || response;
  }

  /**
   * Get user by ID
   */
  static async getUser(id: string): Promise<User> {
    const response = await apiClient.get(`/users/${id}`);
    return response.data || response;
  }

  /**
   * Create new user
   */
  static async createUser(userData: CreateUserRequest): Promise<User> {
    const response = await apiClient.post('/users', userData);
    return response.data || response;
  }

  /**
   * Update user
   */
  static async updateUser(id: string, userData: UpdateUserRequest): Promise<User> {
    const response = await apiClient.put(`/users/${id}`, userData);
    return response.data || response;
  }

  /**
   * Delete user
   */
  static async deleteUser(id: string): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.delete(`/users/${id}`);
    return response.data || response;
  }

  /**
   * Perform bulk action on users
   */
  static async bulkAction(actionData: BulkUserActionRequest): Promise<{ 
    success: boolean; 
    message: string; 
    affectedUsers: number; 
  }> {
    const response = await apiClient.post('/users/bulk-action', actionData);
    return response.data || response;
  }

  /**
   * Get estates for a company
   */
  static async getCompanyEstates(companyId: string): Promise<Estate[]> {
    const response = await apiClient.get(`/users/companies/${companyId}/estates`);
    return response.data || response;
  }

  /**
   * Get divisions for an estate
   */
  static async getEstateDivisions(estateId: string): Promise<Division[]> {
    const response = await apiClient.get(`/users/estates/${estateId}/divisions`);
    return response.data || response;
  }

  /**
   * Get roles that current user can manage
   */
  static async getManageableRoles(): Promise<{ roles: UserRole[] }> {
    const response = await apiClient.get('/users/manageable-roles');
    return response.data || response;
  }

  /**
   * Get companies accessible by current user
   */
  static async getAccessibleCompanies(): Promise<Company[]> {
    const response = await apiClient.get('/users/accessible-companies');
    return response.data || response;
  }
}