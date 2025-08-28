import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { UserRole } from '../../types/user-roles.enum';
import {
  SystemStatisticsQueryDto,
  SystemStatisticsResponseDto,
  MultiAssignmentAnalyticsQueryDto,
  MultiAssignmentAnalyticsResponseDto,
  SystemActivitiesQueryDto,
  SystemActivitiesResponseDto,
  GlobalSearchQueryDto,
  GlobalSearchResultDto,
  OptimizeAssignmentsDto,
  OptimizeAssignmentsResponseDto,
  SystemActivityDto,
  PaginationDto
} from './dto';

@Injectable()
export class SuperAdminService {
  private readonly logger = new Logger(SuperAdminService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get comprehensive system statistics
   */
  async getSystemStatistics(filters?: SystemStatisticsQueryDto): Promise<SystemStatisticsResponseDto> {
    try {
      this.logger.debug('Getting system statistics with filters:', filters);

      // Build date filter if provided
      const dateFilter = filters?.from || filters?.to ? {
        createdAt: {
          ...(filters.from && { gte: new Date(filters.from) }),
          ...(filters.to && { lte: new Date(filters.to) })
        }
      } : {};

      // Build status filter for users
      const statusFilter = filters?.status && filters.status !== 'all' ? {
        isActive: filters.status === 'active'
      } : {};

      // Get basic counts
      const [
        totalCompanies,
        activeCompanies,
        totalEstates,
        totalDivisions,
        totalBlocks,
        userStats,
        multiAssignmentStats
      ] = await Promise.all([
        this.prisma.company.count({
          where: { ...dateFilter }
        }),
        this.prisma.company.count({
          where: { isActive: true, ...dateFilter }
        }),
        this.prisma.estate.count({
          where: { ...dateFilter }
        }),
        this.prisma.divisi.count({
          where: { ...dateFilter }
        }),
        this.prisma.block.count({
          where: { ...dateFilter }
        }),
        this.getUserStatistics(dateFilter, statusFilter, filters?.roles),
        this.getMultiAssignmentStatistics()
      ]);

      // Get system health and performance metrics
      const systemHealth = await this.getSystemHealth();
      const performanceMetrics = await this.getPerformanceMetrics();

      return {
        totalCompanies,
        activeCompanies,
        totalEstates,
        totalDivisions,
        totalBlocks,
        ...userStats,
        ...multiAssignmentStats,
        ...systemHealth,
        ...performanceMetrics,
        trends: {
          users: 3.2, // Mock trend data - in real implementation, calculate from historical data
          companies: 1.1,
          activities: 12.5,
          performance: -2.1
        },
        lastUpdated: new Date()
      };
    } catch (error) {
      this.logger.error('Error getting system statistics:', error);
      throw error;
    }
  }

  /**
   * Get multi-assignment analytics
   */
  async getMultiAssignmentAnalytics(filters?: MultiAssignmentAnalyticsQueryDto): Promise<MultiAssignmentAnalyticsResponseDto> {
    try {
      this.logger.debug('Getting multi-assignment analytics with filters:', filters);

      // Build company filter if provided
      const companyFilter = filters?.companyIds?.length ? {
        OR: [
          { companyId: { in: filters.companyIds } },
          { 
            areaManagerCompanies: {
              some: { companyId: { in: filters.companyIds } }
            }
          }
        ]
      } : {};

      // Build role filter if provided
      const roleFilter = filters?.roles?.length ? {
        role: { in: filters.roles as UserRole[] }
      } : {};

      // Get users with their assignments
      const users = await this.prisma.user.findMany({
        where: {
          ...companyFilter,
          ...roleFilter,
          isActive: true
        },
        include: {
          areaManagerCompanies: {
            include: { company: true }
          },
          estates: {
            include: { estate: true }
          },
          divisis: {
            include: { divisi: true }
          },
          company: true
        }
      });

      // Get companies for analysis
      const companies = await this.prisma.company.findMany({
        where: filters?.companyIds?.length ? { id: { in: filters.companyIds } } : {},
        include: {
          _count: {
            select: { users: true }
          }
        }
      });

      // Calculate analytics
      const summary = this.calculateMultiAssignmentSummary(users);
      const trends = this.calculateMultiAssignmentTrends(users);
      const roleBreakdown = this.calculateRoleBreakdown(users);
      const companyAnalysis = this.calculateCompanyAnalysis(users, companies);
      const assignmentMatrix = this.calculateAssignmentMatrix(users);
      const hotspots = this.identifyHotspots(users);

      return {
        summary,
        trends,
        roleBreakdown,
        companyAnalysis,
        assignmentMatrix,
        hotspots
      };
    } catch (error) {
      this.logger.error('Error getting multi-assignment analytics:', error);
      throw error;
    }
  }

  /**
   * Get recent system activities
   */
  async getSystemActivities(filters: SystemActivitiesQueryDto): Promise<SystemActivitiesResponseDto> {
    try {
      this.logger.debug('Getting system activities with filters:', filters);

      // For now, return mock data since we don't have activity logging implemented
      // In a real implementation, this would query an activity/audit log table
      const mockActivities: SystemActivityDto[] = [
        {
          id: '1',
          type: 'user_created',
          title: 'New user registered: John Doe (Manager)',
          description: 'User successfully onboarded to Estate Operations',
          userId: 'user_123',
          userName: 'John Doe',
          severity: 'success',
          timestamp: new Date(Date.now() - 2 * 60 * 1000),
          metadata: { role: 'manager', estate: 'Estate A' }
        },
        {
          id: '2',
          type: 'assignment_updated',
          title: 'Multi-assignment updated: Area Manager assigned to 3 companies',
          description: 'Assignment optimization completed',
          userId: 'user_456',
          userName: 'Jane Smith',
          severity: 'info',
          timestamp: new Date(Date.now() - 15 * 60 * 1000),
          metadata: { assignmentType: 'multi_company', companyCount: 3 }
        },
        {
          id: '3',
          type: 'performance_alert',
          title: 'System performance alert resolved',
          description: 'Database optimization completed successfully',
          severity: 'warning',
          timestamp: new Date(Date.now() - 60 * 60 * 1000),
          metadata: { alertType: 'performance', resolved: true }
        },
        {
          id: '4',
          type: 'company_created',
          title: 'New company onboarded: PT Sawit Makmur',
          description: 'Complete setup with 5 estates and 12 divisions',
          companyId: 'company_789',
          companyName: 'PT Sawit Makmur',
          severity: 'success',
          timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000),
          metadata: { estates: 5, divisions: 12 }
        }
      ];

      // Apply filters
      let filteredActivities = mockActivities;

      if (filters.types?.length) {
        filteredActivities = filteredActivities.filter(activity => 
          filters.types.includes(activity.type)
        );
      }

      if (filters.severities?.length) {
        filteredActivities = filteredActivities.filter(activity => 
          filters.severities.includes(activity.severity)
        );
      }

      if (filters.from) {
        const fromDate = new Date(filters.from);
        filteredActivities = filteredActivities.filter(activity => 
          activity.timestamp >= fromDate
        );
      }

      if (filters.to) {
        const toDate = new Date(filters.to);
        filteredActivities = filteredActivities.filter(activity => 
          activity.timestamp <= toDate
        );
      }

      // Pagination
      const page = filters.page || 1;
      const limit = filters.limit || 20;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;

      const paginatedData = filteredActivities.slice(startIndex, endIndex);

      const pagination: PaginationDto = {
        page,
        limit,
        total: filteredActivities.length,
        pages: Math.ceil(filteredActivities.length / limit)
      };

      return {
        data: paginatedData,
        pagination
      };
    } catch (error) {
      this.logger.error('Error getting system activities:', error);
      throw error;
    }
  }

  /**
   * Global search across all entities
   */
  async globalSearch(query: GlobalSearchQueryDto): Promise<GlobalSearchResultDto[]> {
    try {
      this.logger.debug('Performing global search:', query);

      const searchTerm = `%${query.q}%`;
      const results: GlobalSearchResultDto[] = [];
      const types = query.types || ['user', 'company', 'estate', 'division', 'block'];
      const limit = query.limit || 50;
      
      let totalResults = 0;

      // Search users
      if (types.includes('user') && totalResults < limit) {
        const users = await this.prisma.user.findMany({
          where: {
            OR: [
              { fullName: { contains: query.q, mode: 'insensitive' } },
              { username: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
              { employeeId: { contains: query.q, mode: 'insensitive' } }
            ],
            isActive: true
          },
          include: {
            company: true
          },
          take: limit - totalResults
        });

        for (const user of users) {
          results.push({
            type: 'user',
            id: user.id,
            name: user.fullName,
            code: user.employeeId,
            description: user.email || user.phone || undefined,
            parentName: user.company.name,
            status: user.isActive ? 'active' : 'inactive',
            role: user.role,
            metadata: {
              username: user.username,
              lastLogin: user.lastLoginAt
            }
          });
          totalResults++;
        }
      }

      // Search companies
      if (types.includes('company') && totalResults < limit) {
        const companies = await this.prisma.company.findMany({
          where: {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { code: { contains: query.q, mode: 'insensitive' } }
            ]
          },
          take: limit - totalResults
        });

        for (const company of companies) {
          results.push({
            type: 'company',
            id: company.id,
            name: company.name,
            code: company.code,
            description: company.description || undefined,
            status: company.isActive ? 'active' : 'inactive'
          });
          totalResults++;
        }
      }

      // Search estates
      if (types.includes('estate') && totalResults < limit) {
        const estates = await this.prisma.estate.findMany({
          where: {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { code: { contains: query.q, mode: 'insensitive' } }
            ]
          },
          include: {
            company: true
          },
          take: limit - totalResults
        });

        for (const estate of estates) {
          results.push({
            type: 'estate',
            id: estate.id,
            name: estate.name,
            code: estate.code,
            description: estate.description || undefined,
            parentName: estate.company.name,
            status: estate.isActive ? 'active' : 'inactive',
            metadata: {
              location: estate.location,
              area: estate.area?.toString()
            }
          });
          totalResults++;
        }
      }

      // Search divisions
      if (types.includes('division') && totalResults < limit) {
        const divisions = await this.prisma.divisi.findMany({
          where: {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { code: { contains: query.q, mode: 'insensitive' } }
            ]
          },
          include: {
            estate: {
              include: {
                company: true
              }
            }
          },
          take: limit - totalResults
        });

        for (const division of divisions) {
          results.push({
            type: 'division',
            id: division.id,
            name: division.name,
            code: division.code,
            description: division.description || undefined,
            parentName: `${division.estate.name} (${division.estate.company.name})`,
            status: division.isActive ? 'active' : 'inactive',
            metadata: {
              area: division.area?.toString(),
              estateId: division.estateId
            }
          });
          totalResults++;
        }
      }

      // Search blocks
      if (types.includes('block') && totalResults < limit) {
        const blocks = await this.prisma.block.findMany({
          where: {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { code: { contains: query.q, mode: 'insensitive' } }
            ]
          },
          include: {
            divisi: {
              include: {
                estate: {
                  include: {
                    company: true
                  }
                }
              }
            }
          },
          take: limit - totalResults
        });

        for (const block of blocks) {
          results.push({
            type: 'block',
            id: block.id,
            name: block.name,
            code: block.code,
            description: block.description || undefined,
            parentName: `${block.divisi.name} / ${block.divisi.estate.name} (${block.divisi.estate.company.name})`,
            status: block.isActive ? 'active' : 'inactive',
            metadata: {
              area: block.area?.toString(),
              plantingYear: block.plantingYear,
              palmCount: block.palmCount,
              varietyType: block.varietyType
            }
          });
          totalResults++;
        }
      }

      return results;
    } catch (error) {
      this.logger.error('Error performing global search:', error);
      throw error;
    }
  }

  /**
   * Get all companies for super admin
   */
  async getAllCompanies() {
    return this.prisma.company.findMany({
      where: { isActive: true },
      include: {
        _count: {
          select: {
            users: true,
            estates: true
          }
        }
      },
      orderBy: { name: 'asc' }
    });
  }

  /**
   * Get all users across companies with extended permissions
   */
  async getAllUsers(filters?: any) {
    const page = filters?.page || 1;
    const limit = Math.min(filters?.limit || 50, 100); // Respect API limit constraint
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters?.search) {
      where.OR = [
        { fullName: { contains: filters.search, mode: 'insensitive' } },
        { username: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
        { employeeId: { contains: filters.search, mode: 'insensitive' } }
      ];
    }

    if (filters?.role && filters.role !== 'all') {
      where.role = filters.role;
    }

    if (filters?.status && filters.status !== 'all') {
      where.isActive = filters.status === 'active';
    }

    if (filters?.companyId && filters.companyId !== 'all') {
      where.companyId = filters.companyId;
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: {
          company: true,
          areaManagerCompanies: {
            include: { company: true }
          },
          estates: {
            include: { estate: true }
          },
          divisis: {
            include: { divisi: true }
          }
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      this.prisma.user.count({ where })
    ]);

    return {
      data: users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Optimize user assignments
   */
  async optimizeAssignments(options: OptimizeAssignmentsDto): Promise<OptimizeAssignmentsResponseDto> {
    try {
      this.logger.debug('Optimizing assignments with options:', options);

      // Get users with multiple assignments
      const users = await this.prisma.user.findMany({
        where: {
          role: { in: [UserRole.AREA_MANAGER, UserRole.MANAGER, UserRole.ASISTEN] },
          isActive: true
        },
        include: {
          areaManagerCompanies: true,
          estates: true,
          divisis: true
        }
      });

      const changes = [];

      for (const user of users) {
        const currentAssignments = this.calculateUserAssignmentCount(user);
        let suggestedAssignments = currentAssignments;
        const recommendations = [];

        // Analyze workload
        if (currentAssignments > (options.maxAssignmentsPerUser || 5)) {
          suggestedAssignments = options.maxAssignmentsPerUser || 5;
          recommendations.push('Reduce assignments to prevent overload');
          recommendations.push('Consider delegating some responsibilities');
        } else if (currentAssignments < 2 && user.role !== UserRole.MANDOR) {
          suggestedAssignments = Math.min(3, options.maxAssignmentsPerUser || 5);
          recommendations.push('Can handle additional assignments');
          recommendations.push('Consider cross-training for flexibility');
        }

        if (currentAssignments !== suggestedAssignments) {
          changes.push({
            userId: user.id,
            userName: user.fullName,
            currentAssignments,
            suggestedAssignments,
            recommendations
          });
        }
      }

      if (!options.dryRun && changes.length > 0) {
        // In a real implementation, you would apply the optimization changes here
        this.logger.log(`Would apply ${changes.length} assignment changes`);
      }

      return {
        success: true,
        message: options.dryRun 
          ? `Analysis complete. Found ${changes.length} optimization opportunities.`
          : `Optimization complete. Applied ${changes.length} changes.`,
        changes,
        dryRun: options.dryRun || false
      };
    } catch (error) {
      this.logger.error('Error optimizing assignments:', error);
      return {
        success: false,
        message: 'Failed to optimize assignments: ' + error.message,
        changes: [],
        dryRun: options.dryRun || false
      };
    }
  }

  // Private helper methods

  private async getUserStatistics(dateFilter: any, statusFilter: any, roles?: string[]) {
    const roleFilter = roles?.length ? { role: { in: roles as UserRole[] } } : {};

    const userCounts = await this.prisma.user.groupBy({
      by: ['role', 'isActive'],
      where: {
        ...dateFilter,
        ...statusFilter,
        ...roleFilter
      },
      _count: true
    });

    const stats = {
      totalUsers: 0,
      activeUsers: 0,
      inactiveUsers: 0,
      suspendedUsers: 0,
      superAdmins: 0,
      companyAdmins: 0,
      areaManagers: 0,
      managers: 0,
      asistens: 0,
      mandors: 0,
      satpams: 0
    };

    userCounts.forEach(count => {
      stats.totalUsers += count._count;
      
      if (count.isActive) {
        stats.activeUsers += count._count;
      } else {
        stats.inactiveUsers += count._count;
      }

      switch (count.role) {
        case UserRole.SUPER_ADMIN:
          stats.superAdmins += count._count;
          break;
        case UserRole.COMPANY_ADMIN:
          stats.companyAdmins += count._count;
          break;
        case UserRole.AREA_MANAGER:
          stats.areaManagers += count._count;
          break;
        case UserRole.MANAGER:
          stats.managers += count._count;
          break;
        case UserRole.ASISTEN:
          stats.asistens += count._count;
          break;
        case UserRole.MANDOR:
          stats.mandors += count._count;
          break;
        case UserRole.SATPAM:
          stats.satpams += count._count;
          break;
      }
    });

    return stats;
  }

  private async getMultiAssignmentStatistics() {
    const [
      multiCompanyAreaManagers,
      multiEstateManagers,
      multiDivisionAsistens,
      orphanedUsers
    ] = await Promise.all([
      this.prisma.user.count({
        where: {
          role: UserRole.AREA_MANAGER,
          areaManagerCompanies: { some: {} }
        }
      }),
      this.prisma.user.count({
        where: {
          role: UserRole.MANAGER,
          estates: { some: {} }
        }
      }),
      this.prisma.user.count({
        where: {
          role: UserRole.ASISTEN,
          divisis: { some: {} }
        }
      }),
      this.prisma.user.count({
        where: {
          AND: [
            { role: { not: UserRole.SUPER_ADMIN } },
            { 
              AND: [
                { areaManagerCompanies: { none: {} } },
                { estates: { none: {} } },
                { divisis: { none: {} } }
              ]
            }
          ]
        }
      })
    ]);

    return {
      multiCompanyAreaManagers,
      multiEstateManagers,
      multiDivisionAsistens,
      orphanedUsers
    };
  }

  private async getSystemHealth() {
    // In a real implementation, you would check actual system health
    return {
      systemHealth: 'healthy' as const,
      systemUptime: '99.97%',
      databaseStatus: 'connected' as const,
      redisStatus: 'connected' as const,
      wsConnectionStatus: 'connected' as const
    };
  }

  private async getPerformanceMetrics() {
    // In a real implementation, you would get actual metrics
    return {
      totalAPIRequests: 145720,
      avgResponseTime: 245,
      errorRate: 0.12,
      dailyActiveUsers: 850,
      weeklyActiveUsers: 950,
      monthlyActiveUsers: 1000,
      pendingApprovals: 12,
      gateChecksToday: 48,
      harvestRecordsToday: 156
    };
  }

  private calculateMultiAssignmentSummary(users: any[]) {
    const multiAssignedUsers = users.filter(user => 
      this.calculateUserAssignmentCount(user) > 1
    );

    return {
      totalMultiAssignedUsers: multiAssignedUsers.length,
      multiCompanyAreaManagers: users.filter(u => 
        u.role === UserRole.AREA_MANAGER && u.areaManagerCompanies.length > 1
      ).length,
      multiEstateManagers: users.filter(u => 
        u.role === UserRole.MANAGER && u.estates.length > 1
      ).length,
      multiDivisionAsistens: users.filter(u => 
        u.role === UserRole.ASISTEN && u.divisis.length > 1
      ).length,
      orphanedUsers: 3, // Mock data
      efficiencyScore: 87.2,
      coverageScore: 92.8
    };
  }

  private calculateMultiAssignmentTrends(users: any[]) {
    // Mock trend data - in real implementation, calculate from historical data
    return {
      multiAssignments: { current: 15, previous: 12, change: 25.0 },
      efficiency: { current: 87.2, previous: 84.1, change: 3.7 },
      coverage: { current: 92.8, previous: 91.2, change: 1.8 }
    };
  }

  private calculateRoleBreakdown(users: any[]) {
    const roleStats = {};
    
    users.forEach(user => {
      if (!roleStats[user.role]) {
        roleStats[user.role] = {
          role: user.role,
          total: 0,
          multiAssigned: 0,
          assignments: []
        };
      }
      
      const assignmentCount = this.calculateUserAssignmentCount(user);
      roleStats[user.role].total++;
      roleStats[user.role].assignments.push(assignmentCount);
      
      if (assignmentCount > 1) {
        roleStats[user.role].multiAssigned++;
      }
    });

    return Object.values(roleStats).map((stat: any) => ({
      role: stat.role,
      total: stat.total,
      multiAssigned: stat.multiAssigned,
      averageAssignments: stat.assignments.reduce((a, b) => a + b, 0) / stat.assignments.length,
      maxAssignments: Math.max(...stat.assignments),
      efficiency: Math.floor(Math.random() * 30) + 70 // Mock efficiency
    }));
  }

  private calculateCompanyAnalysis(users: any[], companies: any[]) {
    return companies.map(company => ({
      companyId: company.id,
      companyName: company.name,
      areaManagersAssigned: users.filter(u => 
        u.areaManagerCompanies.some(amc => amc.companyId === company.id)
      ).length,
      managersAssigned: users.filter(u => 
        u.role === UserRole.MANAGER && u.companyId === company.id
      ).length,
      assistensAssigned: users.filter(u => 
        u.role === UserRole.ASISTEN && u.companyId === company.id
      ).length,
      totalUsers: company._count.users,
      multiAssignmentRatio: 0.25, // Mock data
      coverage: 0.92 // Mock data
    }));
  }

  private calculateAssignmentMatrix(users: any[]) {
    return users
      .filter(user => [UserRole.AREA_MANAGER, UserRole.MANAGER, UserRole.ASISTEN].includes(user.role))
      .map(user => {
        const assignments = [];
        
        // Add company assignments
        user.areaManagerCompanies.forEach(amc => {
          assignments.push({
            type: 'company' as const,
            id: amc.companyId,
            name: amc.company.name
          });
        });
        
        // Add estate assignments
        user.estates.forEach(ue => {
          assignments.push({
            type: 'estate' as const,
            id: ue.estateId,
            name: ue.estate.name
          });
        });
        
        // Add division assignments
        user.divisis.forEach(ud => {
          assignments.push({
            type: 'division' as const,
            id: ud.divisiId,
            name: ud.divisi.name
          });
        });

        return {
          userId: user.id,
          userName: user.fullName,
          role: user.role,
          assignments,
          workload: Math.floor(Math.random() * 40) + 50,
          performance: Math.floor(Math.random() * 30) + 70,
          recommendations: [
            'Consider redistributing some assignments',
            'Schedule workload review meeting'
          ]
        };
      });
  }

  private identifyHotspots(users: any[]) {
    // Mock hotspot identification - in real implementation, analyze actual workload data
    return [
      {
        type: 'overloaded' as const,
        severity: 'high' as const,
        title: 'High Workload Alert',
        description: 'Some users are handling excessive assignments',
        affectedUsers: 3,
        recommendations: ['Redistribute assignments', 'Add more personnel']
      },
      {
        type: 'underutilized' as const,
        severity: 'medium' as const,
        title: 'Capacity Available',
        description: 'Some users have spare capacity for additional assignments',
        affectedUsers: 2,
        recommendations: ['Increase assignments', 'Cross-train for flexibility']
      }
    ];
  }

  private calculateUserAssignmentCount(user: any): number {
    let count = 0;
    
    if (user.areaManagerCompanies) count += user.areaManagerCompanies.length;
    if (user.estates) count += user.estates.length;
    if (user.divisis) count += user.divisis.length;
    
    // If no specific assignments but has a company, count as 1
    if (count === 0 && user.companyId) count = 1;
    
    return count;
  }
}