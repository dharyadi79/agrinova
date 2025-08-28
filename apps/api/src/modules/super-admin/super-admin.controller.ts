import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  UseGuards,
  Logger,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import { 
  ApiTags, 
  ApiOperation, 
  ApiResponse, 
  ApiBearerAuth,
  ApiQuery 
} from '@nestjs/swagger';

import { SuperAdminService } from './super-admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorator';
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
  OptimizeAssignmentsResponseDto
} from './dto';

@ApiTags('Super Admin')
@Controller('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class SuperAdminController {
  private readonly logger = new Logger(SuperAdminController.name);

  constructor(private readonly superAdminService: SuperAdminService) {}

  @Get('system-statistics')
  @ApiOperation({ 
    summary: 'Get comprehensive system statistics',
    description: 'Returns detailed system statistics including user counts, company stats, and system health'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'System statistics retrieved successfully',
    type: SystemStatisticsResponseDto 
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin access required' })
  @ApiQuery({ name: 'from', required: false, description: 'Start date filter (ISO string)' })
  @ApiQuery({ name: 'to', required: false, description: 'End date filter (ISO string)' })
  @ApiQuery({ name: 'companyIds', required: false, type: [String], description: 'Company IDs to filter' })
  @ApiQuery({ name: 'roles', required: false, type: [String], description: 'User roles to filter' })
  @ApiQuery({ name: 'status', required: false, enum: ['all', 'active', 'inactive', 'suspended'] })
  async getSystemStatistics(
    @Query() query: SystemStatisticsQueryDto,
    @GetUser() currentUser: any
  ): Promise<SystemStatisticsResponseDto> {
    this.logger.debug(`Super admin ${currentUser.username} requesting system statistics`);
    return this.superAdminService.getSystemStatistics(query);
  }

  @Get('multi-assignment-analytics')
  @ApiOperation({ 
    summary: 'Get multi-assignment analytics',
    description: 'Returns detailed analytics about users with multiple assignments across companies, estates, and divisions'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Multi-assignment analytics retrieved successfully',
    type: MultiAssignmentAnalyticsResponseDto 
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin access required' })
  @ApiQuery({ name: 'companyIds', required: false, type: [String], description: 'Company IDs to filter' })
  @ApiQuery({ name: 'roles', required: false, type: [String], description: 'User roles to filter' })
  async getMultiAssignmentAnalytics(
    @Query() query: MultiAssignmentAnalyticsQueryDto,
    @GetUser() currentUser: any
  ): Promise<MultiAssignmentAnalyticsResponseDto> {
    this.logger.debug(`Super admin ${currentUser.username} requesting multi-assignment analytics`);
    return this.superAdminService.getMultiAssignmentAnalytics(query);
  }

  @Get('system-activities')
  @ApiOperation({ 
    summary: 'Get recent system activities',
    description: 'Returns paginated list of recent system activities and events'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'System activities retrieved successfully',
    type: SystemActivitiesResponseDto 
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin access required' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 20, max: 100)' })
  @ApiQuery({ name: 'types', required: false, type: [String], description: 'Activity types to filter' })
  @ApiQuery({ name: 'severities', required: false, type: [String], description: 'Severity levels to filter' })
  @ApiQuery({ name: 'from', required: false, description: 'Start date filter (ISO string)' })
  @ApiQuery({ name: 'to', required: false, description: 'End date filter (ISO string)' })
  async getSystemActivities(
    @Query() query: SystemActivitiesQueryDto,
    @GetUser() currentUser: any
  ): Promise<SystemActivitiesResponseDto> {
    this.logger.debug(`Super admin ${currentUser.username} requesting system activities`);
    return this.superAdminService.getSystemActivities(query);
  }

  @Get('global-search')
  @ApiOperation({ 
    summary: 'Global search across all entities',
    description: 'Searches across users, companies, estates, divisions, and blocks'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Search results retrieved successfully',
    type: [GlobalSearchResultDto] 
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin access required' })
  @ApiResponse({ status: 400, description: 'Bad Request - Search query required' })
  @ApiQuery({ name: 'q', required: true, description: 'Search query string' })
  @ApiQuery({ name: 'types', required: false, type: [String], description: 'Entity types to search in' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Maximum results (default: 50, max: 200)' })
  async globalSearch(
    @Query() query: GlobalSearchQueryDto,
    @GetUser() currentUser: any
  ): Promise<GlobalSearchResultDto[]> {
    this.logger.debug(`Super admin ${currentUser.username} performing global search: ${query.q}`);
    return this.superAdminService.globalSearch(query);
  }

  @Get('companies')
  @ApiOperation({ 
    summary: 'Get all companies (Super Admin view)',
    description: 'Returns all companies with extended information for super admin'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Companies retrieved successfully' 
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin access required' })
  async getAllCompanies(@GetUser() currentUser: any) {
    this.logger.debug(`Super admin ${currentUser.username} requesting all companies`);
    return this.superAdminService.getAllCompanies();
  }

  @Get('users')
  @ApiOperation({ 
    summary: 'Get all users across companies with extended permissions',
    description: 'Returns users from all companies with detailed information and assignments'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Users retrieved successfully' 
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin access required' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (max: 100)' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search term' })
  @ApiQuery({ name: 'role', required: false, type: String, description: 'Filter by role' })
  @ApiQuery({ name: 'status', required: false, type: String, description: 'Filter by status' })
  @ApiQuery({ name: 'companyId', required: false, type: String, description: 'Filter by company' })
  @ApiQuery({ name: 'assignmentType', required: false, type: String, description: 'Filter by assignment type' })
  async getAllUsers(
    @Query() query: any,
    @GetUser() currentUser: any
  ) {
    this.logger.debug(`Super admin ${currentUser.username} requesting all users`);
    return this.superAdminService.getAllUsers(query);
  }

  @Post('optimize-assignments')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ 
    summary: 'Optimize user assignments based on workload',
    description: 'Analyzes current assignments and suggests or applies optimizations to balance workload'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Assignment optimization completed',
    type: OptimizeAssignmentsResponseDto 
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin access required' })
  async optimizeAssignments(
    @Body() options: OptimizeAssignmentsDto,
    @GetUser() currentUser: any
  ): Promise<OptimizeAssignmentsResponseDto> {
    this.logger.debug(`Super admin ${currentUser.username} requesting assignment optimization`);
    return this.superAdminService.optimizeAssignments(options);
  }
}