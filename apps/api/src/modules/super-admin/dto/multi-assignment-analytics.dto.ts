import { IsOptional, IsArray, IsString, IsNumber, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';

export class MultiAssignmentAnalyticsQueryDto {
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
}

export class MultiAssignmentSummaryDto {
  @ApiProperty({ description: 'Total users with multiple assignments' })
  totalMultiAssignedUsers: number;

  @ApiProperty({ description: 'Number of multi-company area managers' })
  multiCompanyAreaManagers: number;

  @ApiProperty({ description: 'Number of multi-estate managers' })
  multiEstateManagers: number;

  @ApiProperty({ description: 'Number of multi-division asistens' })
  multiDivisionAsistens: number;

  @ApiProperty({ description: 'Number of orphaned users' })
  orphanedUsers: number;

  @ApiProperty({ description: 'Overall efficiency score (0-100)' })
  efficiencyScore: number;

  @ApiProperty({ description: 'Coverage score (0-100)' })
  coverageScore: number;
}

export class MultiAssignmentTrendDto {
  @ApiProperty({ description: 'Current value' })
  current: number;

  @ApiProperty({ description: 'Previous period value' })
  previous: number;

  @ApiProperty({ description: 'Percentage change' })
  change: number;
}

export class RoleBreakdownDto {
  @ApiProperty({ description: 'User role name' })
  role: string;

  @ApiProperty({ description: 'Total users with this role' })
  total: number;

  @ApiProperty({ description: 'Users with multiple assignments' })
  multiAssigned: number;

  @ApiProperty({ description: 'Average assignments per user' })
  averageAssignments: number;

  @ApiProperty({ description: 'Maximum assignments for any user' })
  maxAssignments: number;

  @ApiProperty({ description: 'Efficiency score for this role' })
  efficiency: number;
}

export class CompanyAnalysisDto {
  @ApiProperty({ description: 'Company ID' })
  companyId: string;

  @ApiProperty({ description: 'Company name' })
  companyName: string;

  @ApiProperty({ description: 'Number of area managers assigned' })
  areaManagersAssigned: number;

  @ApiProperty({ description: 'Number of managers assigned' })
  managersAssigned: number;

  @ApiProperty({ description: 'Number of asistens assigned' })
  assistensAssigned: number;

  @ApiProperty({ description: 'Total users in company' })
  totalUsers: number;

  @ApiProperty({ description: 'Multi-assignment ratio' })
  multiAssignmentRatio: number;

  @ApiProperty({ description: 'Coverage percentage' })
  coverage: number;
}

export class AssignmentDto {
  @ApiProperty({ enum: ['company', 'estate', 'division'], description: 'Assignment type' })
  type: 'company' | 'estate' | 'division';

  @ApiProperty({ description: 'Assignment ID' })
  id: string;

  @ApiProperty({ description: 'Assignment name' })
  name: string;
}

export class AssignmentMatrixDto {
  @ApiProperty({ description: 'User ID' })
  userId: string;

  @ApiProperty({ description: 'User name' })
  userName: string;

  @ApiProperty({ description: 'User role' })
  role: string;

  @ApiProperty({ type: [AssignmentDto], description: 'User assignments' })
  assignments: AssignmentDto[];

  @ApiProperty({ description: 'Workload score (0-100)' })
  workload: number;

  @ApiProperty({ description: 'Performance score (0-100)' })
  performance: number;

  @ApiProperty({ type: [String], description: 'Optimization recommendations' })
  recommendations: string[];
}

export class HotspotDto {
  @ApiProperty({ enum: ['overloaded', 'underutilized', 'conflicted', 'orphaned'], description: 'Hotspot type' })
  type: 'overloaded' | 'underutilized' | 'conflicted' | 'orphaned';

  @ApiProperty({ enum: ['high', 'medium', 'low'], description: 'Severity level' })
  severity: 'high' | 'medium' | 'low';

  @ApiProperty({ description: 'Hotspot title' })
  title: string;

  @ApiProperty({ description: 'Hotspot description' })
  description: string;

  @ApiProperty({ description: 'Number of affected users' })
  affectedUsers: number;

  @ApiProperty({ type: [String], description: 'Recommended actions' })
  recommendations: string[];
}

export class MultiAssignmentAnalyticsResponseDto {
  @ApiProperty({ type: MultiAssignmentSummaryDto, description: 'Summary statistics' })
  summary: MultiAssignmentSummaryDto;

  @ApiProperty({ description: 'Trend data' })
  trends: {
    multiAssignments: MultiAssignmentTrendDto;
    efficiency: MultiAssignmentTrendDto;
    coverage: MultiAssignmentTrendDto;
  };

  @ApiProperty({ type: [RoleBreakdownDto], description: 'Role-based breakdown' })
  roleBreakdown: RoleBreakdownDto[];

  @ApiProperty({ type: [CompanyAnalysisDto], description: 'Company-level analysis' })
  companyAnalysis: CompanyAnalysisDto[];

  @ApiProperty({ type: [AssignmentMatrixDto], description: 'User assignment matrix' })
  assignmentMatrix: AssignmentMatrixDto[];

  @ApiProperty({ type: [HotspotDto], description: 'Identified hotspots and issues' })
  hotspots: HotspotDto[];
}