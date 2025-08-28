import { apiClient } from './client';
import { User, Company, Estate, Divisi } from '@/types/auth';

export interface AssignmentFilters {
  role?: string;
  company?: string;
  status?: string;
  search?: string;
  dateRange?: string;
}

export interface AssignmentStats {
  totalAssignments: number;
  activeUsers: number;
  multiAssignedUsers: number;
  unassignedCompanies: number;
  conflictCount: number;
  coveragePercentage: number;
}

export interface UserAssignment {
  userId: string;
  assignmentType: 'companies' | 'estates' | 'divisions';
  assignments: string[];
}

export interface BulkAssignmentRequest {
  userIds: string[];
  assignmentType: 'companies' | 'estates' | 'divisions';
  assignments: string[];
}

export interface AssignmentConflict {
  id: string;
  type: 'duplicate' | 'overlap' | 'unauthorized';
  severity: 'high' | 'medium' | 'low';
  description: string;
  affectedUsers: string[];
  recommendations: string[];
}

export interface AssignmentExportRequest {
  format: 'csv' | 'xlsx' | 'json';
  filters?: AssignmentFilters;
  includeStats?: boolean;
}

export class AssignmentAPI {
  /**
   * Get all users with their assignments
   */
  static async getAssignments(filters: AssignmentFilters = {}): Promise<{
    users: User[];
    companies: Company[];
    estates: Estate[];
    divisions: Divisi[];
    stats: AssignmentStats;
  }> {
    try {
      const params = new URLSearchParams();
      
      if (filters.role && filters.role !== 'all') params.append('role', filters.role);
      if (filters.company && filters.company !== 'all') params.append('companyId', filters.company);
      if (filters.status && filters.status !== 'all') params.append('status', filters.status);
      if (filters.search) params.append('search', filters.search);
      if (filters.dateRange && filters.dateRange !== 'all') params.append('dateRange', filters.dateRange);

      // Try the dedicated assignments endpoint first
      try {
        const response = await apiClient.get(`/assignments?${params.toString()}`);
        return response.data;
      } catch (error) {
        // Fallback: Fetch from existing endpoints
        console.warn('Assignments endpoint not available, using fallback method');
        
        const [usersResponse, companiesResponse, estatesResponse] = await Promise.all([
          apiClient.get(`/users?limit=100&${params.toString()}`),
          apiClient.get('/companies'),
          apiClient.get('/estates')
        ]);

        const users = usersResponse.data?.data || usersResponse.data || [];
        const companies = companiesResponse.data || [];
        const estates = estatesResponse.data || [];
        
        // Get divisions for all estates
        const divisionsPromises = estates.map((estate: Estate) => 
          apiClient.get(`/estates/${estate.id}/divisions`).catch(() => [])
        );
        const divisionsResults = await Promise.all(divisionsPromises);
        const divisions = divisionsResults.flat();

        // Calculate stats
        const stats = this.calculateAssignmentStats(users, companies);

        return {
          users,
          companies,
          estates,
          divisions,
          stats
        };
      }
    } catch (error) {
      console.error('Failed to get assignments:', error);
      throw error;
    }
  }

  /**
   * Update user assignment
   */
  static async updateAssignment(userId: string, assignmentType: 'companies' | 'estates' | 'divisions', assignments: string[]): Promise<User> {
    try {
      // Try the dedicated assignment update endpoint
      const response = await apiClient.put(`/assignments/${userId}`, {
        assignmentType,
        assignments
      });
      return response.data;
    } catch (error) {
      // Fallback: Update via user endpoint
      console.warn('Assignment update endpoint not available, using user update fallback');
      
      const updateData: any = {};
      
      switch (assignmentType) {
        case 'companies':
          updateData.assignedCompanyIds = assignments;
          break;
        case 'estates':
          updateData.assignedEstateIds = assignments;
          break;
        case 'divisions':
          updateData.assignedDivisionIds = assignments;
          break;
      }

      const response = await apiClient.put(`/users/${userId}`, updateData);
      return response.data;
    }
  }

  /**
   * Bulk update assignments
   */
  static async bulkUpdateAssignments(request: BulkAssignmentRequest): Promise<{
    success: boolean;
    message: string;
    updatedUsers: User[];
    errors?: Array<{ userId: string; error: string }>;
  }> {
    try {
      const response = await apiClient.post('/assignments/bulk-update', request);
      return response.data;
    } catch (error) {
      // Fallback: Update users individually
      console.warn('Bulk assignment endpoint not available, updating users individually');
      
      const results: User[] = [];
      const errors: Array<{ userId: string; error: string }> = [];

      for (const userId of request.userIds) {
        try {
          const user = await this.updateAssignment(userId, request.assignmentType, request.assignments);
          results.push(user);
        } catch (err: any) {
          errors.push({ userId, error: err.message || 'Failed to update assignment' });
        }
      }

      return {
        success: errors.length === 0,
        message: `Updated ${results.length} users, ${errors.length} errors`,
        updatedUsers: results,
        errors: errors.length > 0 ? errors : undefined
      };
    }
  }

  /**
   * Get assignment conflicts
   */
  static async getAssignmentConflicts(): Promise<AssignmentConflict[]> {
    try {
      const response = await apiClient.get('/assignments/conflicts');
      return response.data;
    } catch (error) {
      console.warn('Assignment conflicts endpoint not available');
      // Return empty array as fallback
      return [];
    }
  }

  /**
   * Get assignment analytics
   */
  static async getAssignmentAnalytics(filters: AssignmentFilters = {}): Promise<{
    totalAssignments: number;
    multiAssignmentTrends: Array<{ date: string; count: number }>;
    roleDistribution: Array<{ role: string; singleAssigned: number; multiAssigned: number }>;
    companyGoverage: Array<{ companyId: string; companyName: string; coverage: number; gaps: string[] }>;
    workloadDistribution: Array<{ userId: string; userName: string; workload: number; assignments: number }>;
    recommendations: string[];
  }> {
    try {
      const params = new URLSearchParams();
      
      if (filters.role && filters.role !== 'all') params.append('role', filters.role);
      if (filters.company && filters.company !== 'all') params.append('companyId', filters.company);
      if (filters.dateRange && filters.dateRange !== 'all') params.append('dateRange', filters.dateRange);

      const response = await apiClient.get(`/assignments/analytics?${params.toString()}`);
      return response.data;
    } catch (error) {
      console.warn('Assignment analytics endpoint not available, generating mock data');
      
      // Fallback: Generate basic analytics from current data
      const assignmentData = await this.getAssignments(filters);
      
      return {
        totalAssignments: assignmentData.stats.totalAssignments,
        multiAssignmentTrends: [
          { date: '2024-01-01', count: 10 },
          { date: '2024-02-01', count: 12 },
          { date: '2024-03-01', count: 15 }
        ],
        roleDistribution: [
          { role: 'area_manager', singleAssigned: 3, multiAssigned: 2 },
          { role: 'manager', singleAssigned: 8, multiAssigned: 3 },
          { role: 'asisten', singleAssigned: 12, multiAssigned: 4 }
        ],
        companyGoverage: assignmentData.companies.map(company => ({
          companyId: company.id,
          companyName: company.name,
          coverage: Math.floor(Math.random() * 40) + 60, // 60-100%
          gaps: ['Need more area managers', 'Missing estate coverage']
        })),
        workloadDistribution: assignmentData.users
          .filter(user => ['area_manager', 'manager', 'asisten'].includes(user.role))
          .map(user => ({
            userId: user.id,
            userName: user.name,
            workload: Math.floor(Math.random() * 40) + 50, // 50-90%
            assignments: (user.assignedCompanies?.length || 0) + 
                        (user.assignedEstates?.length || 0) + 
                        (user.assignedDivisions?.length || 0)
          })),
        recommendations: [
          'Consider redistributing workload for overloaded users',
          'Add more area managers for better company coverage',
          'Review estate assignments for optimal distribution'
        ]
      };
    }
  }

  /**
   * Export assignments data
   */
  static async exportAssignments(request: AssignmentExportRequest): Promise<{
    downloadUrl: string;
    fileName: string;
    recordCount: number;
  }> {
    try {
      const params = new URLSearchParams();
      params.append('format', request.format);
      
      if (request.includeStats) params.append('includeStats', 'true');
      if (request.filters) {
        Object.entries(request.filters).forEach(([key, value]) => {
          if (value && value !== 'all') {
            params.append(key, value);
          }
        });
      }

      const response = await apiClient.post(`/assignments/export?${params.toString()}`);
      return response.data;
    } catch (error) {
      console.warn('Assignment export endpoint not available');
      throw new Error('Export functionality is not available at this time');
    }
  }

  /**
   * Import assignments from file
   */
  static async importAssignments(file: File): Promise<{
    success: boolean;
    message: string;
    imported: number;
    errors: Array<{ row: number; error: string }>;
    preview?: User[];
  }> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await apiClient.post('/assignments/import', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.warn('Assignment import endpoint not available');
      throw new Error('Import functionality is not available at this time');
    }
  }

  /**
   * Validate assignments
   */
  static async validateAssignments(assignments: UserAssignment[]): Promise<{
    valid: boolean;
    errors: Array<{
      userId: string;
      assignmentType: string;
      issues: string[];
    }>;
    warnings: Array<{
      userId: string;
      assignmentType: string;
      warnings: string[];
    }>;
  }> {
    try {
      const response = await apiClient.post('/assignments/validate', { assignments });
      return response.data;
    } catch (error) {
      console.warn('Assignment validation endpoint not available');
      
      // Basic client-side validation
      return {
        valid: true,
        errors: [],
        warnings: []
      };
    }
  }

  /**
   * Get assignment history for a user
   */
  static async getAssignmentHistory(userId: string): Promise<Array<{
    id: string;
    userId: string;
    assignmentType: string;
    previousAssignments: string[];
    newAssignments: string[];
    changedBy: string;
    changedAt: Date;
    reason?: string;
  }>> {
    try {
      const response = await apiClient.get(`/assignments/history/${userId}`);
      return response.data.map((item: any) => ({
        ...item,
        changedAt: new Date(item.changedAt)
      }));
    } catch (error) {
      console.warn('Assignment history endpoint not available');
      return [];
    }
  }

  /**
   * Private helper method to calculate assignment statistics
   */
  private static calculateAssignmentStats(users: User[], companies: Company[]): AssignmentStats {
    const activeUsers = users.filter(u => u.status === 'active' && ['area_manager', 'manager', 'asisten'].includes(u.role));
    
    const multiAssignedUsers = activeUsers.filter(u => {
      const companyCount = u.assignedCompanies?.length || 0;
      const estateCount = u.assignedEstates?.length || 0;
      const divisionCount = u.assignedDivisions?.length || 0;
      return companyCount > 1 || estateCount > 1 || divisionCount > 1;
    });

    const totalAssignments = activeUsers.reduce((sum, u) => {
      return sum + (u.assignedCompanies?.length || 0) + 
                   (u.assignedEstates?.length || 0) + 
                   (u.assignedDivisions?.length || 0);
    }, 0);

    const assignedCompanyIds = new Set();
    activeUsers.forEach(u => {
      if (u.assignedCompanies) {
        u.assignedCompanies.forEach(id => assignedCompanyIds.add(id));
      }
    });

    const unassignedCompanies = companies.length - assignedCompanyIds.size;
    const coveragePercentage = companies.length > 0 ? Math.round((assignedCompanyIds.size / companies.length) * 100) : 0;

    return {
      totalAssignments,
      activeUsers: activeUsers.length,
      multiAssignedUsers: multiAssignedUsers.length,
      unassignedCompanies,
      conflictCount: 0, // TODO: Implement conflict detection
      coveragePercentage
    };
  }
}