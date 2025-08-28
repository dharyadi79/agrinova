import { IsOptional, IsArray, IsString, IsInt, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';

export class GlobalSearchQueryDto {
  @ApiProperty({ description: 'Search query string' })
  @IsString()
  q: string;

  @ApiProperty({ 
    required: false, 
    type: [String], 
    description: 'Entity types to search in',
    enum: ['user', 'company', 'estate', 'division', 'block']
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => Array.isArray(value) ? value : [value])
  types?: ('user' | 'company' | 'estate' | 'division' | 'block')[];

  @ApiProperty({ required: false, default: 50, description: 'Maximum number of results' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number = 50;
}

export class GlobalSearchResultDto {
  @ApiProperty({ 
    enum: ['user', 'company', 'estate', 'division', 'block'],
    description: 'Type of the search result' 
  })
  type: 'user' | 'company' | 'estate' | 'division' | 'block';

  @ApiProperty({ description: 'Result ID' })
  id: string;

  @ApiProperty({ description: 'Result name' })
  name: string;

  @ApiProperty({ required: false, description: 'Result code' })
  code?: string;

  @ApiProperty({ required: false, description: 'Result description' })
  description?: string;

  @ApiProperty({ required: false, description: 'Parent entity name' })
  parentName?: string;

  @ApiProperty({ required: false, description: 'Result status' })
  status?: string;

  @ApiProperty({ required: false, description: 'User role (for user results)' })
  role?: string;

  @ApiProperty({ required: false, description: 'Additional metadata' })
  metadata?: Record<string, any>;
}