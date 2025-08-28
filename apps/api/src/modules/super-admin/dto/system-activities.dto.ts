import { IsOptional, IsArray, IsString, IsDateString, IsInt, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';

export class SystemActivitiesQueryDto {
  @ApiProperty({ required: false, default: 1, description: 'Page number' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({ required: false, default: 20, description: 'Number of items per page' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiProperty({ 
    required: false, 
    type: [String], 
    description: 'Activity types to filter by',
    enum: ['user_created', 'user_updated', 'user_deleted', 'company_created', 'system_alert', 'assignment_updated', 'performance_alert']
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => Array.isArray(value) ? value : [value])
  types?: string[];

  @ApiProperty({ 
    required: false, 
    type: [String], 
    description: 'Severity levels to filter by',
    enum: ['info', 'warning', 'error', 'success']
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => Array.isArray(value) ? value : [value])
  severities?: string[];

  @ApiProperty({ required: false, description: 'Start date for filtering' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiProperty({ required: false, description: 'End date for filtering' })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class SystemActivityDto {
  @ApiProperty({ description: 'Activity ID' })
  id: string;

  @ApiProperty({ 
    enum: ['user_created', 'user_updated', 'user_deleted', 'company_created', 'system_alert', 'assignment_updated', 'performance_alert'],
    description: 'Activity type' 
  })
  type: 'user_created' | 'user_updated' | 'user_deleted' | 'company_created' | 'system_alert' | 'assignment_updated' | 'performance_alert';

  @ApiProperty({ description: 'Activity title' })
  title: string;

  @ApiProperty({ description: 'Activity description' })
  description: string;

  @ApiProperty({ required: false, description: 'User ID associated with the activity' })
  userId?: string;

  @ApiProperty({ required: false, description: 'User name associated with the activity' })
  userName?: string;

  @ApiProperty({ required: false, description: 'Company ID associated with the activity' })
  companyId?: string;

  @ApiProperty({ required: false, description: 'Company name associated with the activity' })
  companyName?: string;

  @ApiProperty({ 
    enum: ['info', 'warning', 'error', 'success'],
    description: 'Activity severity' 
  })
  severity: 'info' | 'warning' | 'error' | 'success';

  @ApiProperty({ description: 'Activity timestamp' })
  timestamp: Date;

  @ApiProperty({ required: false, description: 'Additional metadata' })
  metadata?: Record<string, any>;
}

export class PaginationDto {
  @ApiProperty({ description: 'Current page number' })
  page: number;

  @ApiProperty({ description: 'Items per page' })
  limit: number;

  @ApiProperty({ description: 'Total number of items' })
  total: number;

  @ApiProperty({ description: 'Total number of pages' })
  pages: number;
}

export class SystemActivitiesResponseDto {
  @ApiProperty({ type: [SystemActivityDto], description: 'List of system activities' })
  data: SystemActivityDto[];

  @ApiProperty({ type: PaginationDto, description: 'Pagination information' })
  pagination: PaginationDto;
}