import { IsOptional, IsBoolean, IsInt, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class OptimizeAssignmentsDto {
  @ApiProperty({ required: false, default: true, description: 'Balance workload across users' })
  @IsOptional()
  @IsBoolean()
  balanceWorkload?: boolean = true;

  @ApiProperty({ required: false, default: true, description: 'Minimize overlapping assignments' })
  @IsOptional()
  @IsBoolean()
  minimizeOverlaps?: boolean = true;

  @ApiProperty({ required: false, default: 5, description: 'Maximum assignments per user' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  maxAssignmentsPerUser?: number = 5;

  @ApiProperty({ required: false, default: false, description: 'Perform dry run without applying changes' })
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean = false;
}

export class AssignmentChangeDto {
  @ApiProperty({ description: 'User ID' })
  userId: string;

  @ApiProperty({ description: 'User name' })
  userName: string;

  @ApiProperty({ description: 'Current number of assignments' })
  currentAssignments: number;

  @ApiProperty({ description: 'Suggested number of assignments' })
  suggestedAssignments: number;

  @ApiProperty({ type: [String], description: 'Optimization recommendations' })
  recommendations: string[];
}

export class OptimizeAssignmentsResponseDto {
  @ApiProperty({ description: 'Whether the optimization was successful' })
  success: boolean;

  @ApiProperty({ description: 'Result message' })
  message: string;

  @ApiProperty({ type: [AssignmentChangeDto], description: 'Proposed or applied changes' })
  changes: AssignmentChangeDto[];

  @ApiProperty({ description: 'Whether this was a dry run' })
  dryRun: boolean;
}