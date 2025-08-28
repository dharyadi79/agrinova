import { IsOptional, IsDateString, IsArray, IsString, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class SystemStatisticsQueryDto {
  @ApiProperty({ required: false, description: 'Start date for filtering' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiProperty({ required: false, description: 'End date for filtering' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiProperty({ required: false, type: [String], description: 'Company IDs to filter by' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => Array.isArray(value) ? value : [value])
  companyIds?: string[];

  @ApiProperty({ required: false, type: [String], description: 'User roles to filter by' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => Array.isArray(value) ? value : [value])
  roles?: string[];

  @ApiProperty({ required: false, enum: ['all', 'active', 'inactive', 'suspended'], description: 'User status filter' })
  @IsOptional()
  @IsIn(['all', 'active', 'inactive', 'suspended'])
  status?: 'all' | 'active' | 'inactive' | 'suspended';
}

export class SystemStatisticsResponseDto {
  @ApiProperty({ description: 'Total number of companies' })
  totalCompanies: number;

  @ApiProperty({ description: 'Number of active companies' })
  activeCompanies: number;

  @ApiProperty({ description: 'Total number of estates' })
  totalEstates: number;

  @ApiProperty({ description: 'Total number of divisions' })
  totalDivisions: number;

  @ApiProperty({ description: 'Total number of blocks' })
  totalBlocks: number;

  @ApiProperty({ description: 'Total number of users' })
  totalUsers: number;

  @ApiProperty({ description: 'Number of active users' })
  activeUsers: number;

  @ApiProperty({ description: 'Number of inactive users' })
  inactiveUsers: number;

  @ApiProperty({ description: 'Number of suspended users' })
  suspendedUsers: number;

  @ApiProperty({ description: 'Number of super admins' })
  superAdmins: number;

  @ApiProperty({ description: 'Number of company admins' })
  companyAdmins: number;

  @ApiProperty({ description: 'Number of area managers' })
  areaManagers: number;

  @ApiProperty({ description: 'Number of managers' })
  managers: number;

  @ApiProperty({ description: 'Number of asistens' })
  asistens: number;

  @ApiProperty({ description: 'Number of mandors' })
  mandors: number;

  @ApiProperty({ description: 'Number of satpams' })
  satpams: number;

  @ApiProperty({ description: 'Number of multi-company area managers' })
  multiCompanyAreaManagers: number;

  @ApiProperty({ description: 'Number of multi-estate managers' })
  multiEstateManagers: number;

  @ApiProperty({ description: 'Number of multi-division asistens' })
  multiDivisionAsistens: number;

  @ApiProperty({ description: 'Number of orphaned users' })
  orphanedUsers: number;

  @ApiProperty({ enum: ['healthy', 'degraded', 'critical'], description: 'Overall system health' })
  systemHealth: 'healthy' | 'degraded' | 'critical';

  @ApiProperty({ description: 'System uptime percentage' })
  systemUptime: string;

  @ApiProperty({ enum: ['connected', 'disconnected', 'error'], description: 'Database connection status' })
  databaseStatus: 'connected' | 'disconnected' | 'error';

  @ApiProperty({ enum: ['connected', 'disconnected', 'error'], description: 'Redis connection status' })
  redisStatus: 'connected' | 'disconnected' | 'error';

  @ApiProperty({ enum: ['connected', 'disconnected', 'error'], description: 'WebSocket connection status' })
  wsConnectionStatus: 'connected' | 'disconnected' | 'error';

  @ApiProperty({ description: 'Total API requests' })
  totalAPIRequests: number;

  @ApiProperty({ description: 'Average response time in milliseconds' })
  avgResponseTime: number;

  @ApiProperty({ description: 'Error rate percentage' })
  errorRate: number;

  @ApiProperty({ description: 'Daily active users' })
  dailyActiveUsers: number;

  @ApiProperty({ description: 'Weekly active users' })
  weeklyActiveUsers: number;

  @ApiProperty({ description: 'Monthly active users' })
  monthlyActiveUsers: number;

  @ApiProperty({ description: 'Number of pending approvals' })
  pendingApprovals: number;

  @ApiProperty({ description: 'Gate checks today' })
  gateChecksToday: number;

  @ApiProperty({ description: 'Harvest records today' })
  harvestRecordsToday: number;

  @ApiProperty({ 
    description: 'Growth trends',
    type: 'object',
    properties: {
      users: { type: 'number', description: 'User growth percentage' },
      companies: { type: 'number', description: 'Company growth percentage' },
      activities: { type: 'number', description: 'Activity growth percentage' },
      performance: { type: 'number', description: 'Performance change percentage' }
    }
  })
  trends: {
    users: number;
    companies: number;
    activities: number;
    performance: number;
  };

  @ApiProperty({ description: 'Last updated timestamp' })
  lastUpdated: Date;
}