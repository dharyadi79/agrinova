import { IsString, IsEmail, IsEnum, IsOptional, IsArray, IsBoolean, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../../../types/user-roles.enum';

export class CreateUserDto {
  @ApiProperty({ description: 'Username for the user' })
  @IsString()
  username: string;

  @ApiProperty({ description: 'Email address' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Full name of the user' })
  @IsString()
  fullName: string;

  @ApiProperty({ description: 'Password for the user' })
  @IsString()
  password: string;

  @ApiProperty({ description: 'User role', enum: UserRole })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiProperty({ description: 'Company ID' })
  @IsUUID()
  companyId: string;

  @ApiPropertyOptional({ description: 'Phone number' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Employee ID' })
  @IsOptional()
  @IsString()
  employeeId?: string;

  // Position and notes removed - not in database schema

  // For single assignments (legacy roles)
  @ApiPropertyOptional({ description: 'Estate ID for single assignment' })
  @IsOptional()
  @IsUUID()
  estateId?: string;

  @ApiPropertyOptional({ description: 'Division ID for single assignment' })
  @IsOptional()
  @IsUUID()
  divisionId?: string;

  // For multi-assignments
  @ApiPropertyOptional({ description: 'Array of estate IDs for multi-assignment', type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  assignedEstateIds?: string[];

  @ApiPropertyOptional({ description: 'Array of division IDs for multi-assignment', type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  assignedDivisionIds?: string[];

  @ApiPropertyOptional({ description: 'Array of company IDs for Area Manager multi-assignment', type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  assignedCompanyIds?: string[];

  @ApiPropertyOptional({ description: 'Whether user must change password on first login' })
  @IsOptional()
  @IsBoolean()
  mustChangePassword?: boolean;

  @ApiPropertyOptional({ description: 'Whether email is verified' })
  @IsOptional()
  @IsBoolean()
  emailVerified?: boolean;

  @ApiPropertyOptional({ description: 'Whether user is active' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}