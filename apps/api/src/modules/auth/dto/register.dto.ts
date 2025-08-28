import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEmail,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  Length,
  Matches,
  IsUUID,
} from 'class-validator';
import { UserRole } from '../../../types/user-roles.enum';

export class RegisterDto {
  @ApiProperty({
    description: 'Company ID where user will be registered',
    example: 'uuid-company-id',
  })
  @IsUUID()
  @IsNotEmpty()
  companyId: string;

  @ApiProperty({
    description: 'Unique username for the user',
    example: 'john.doe',
  })
  @IsString()
  @IsNotEmpty()
  @Length(3, 50)
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message: 'Username can only contain letters, numbers, dots, underscores, and hyphens',
  })
  username: string;

  @ApiProperty({
    description: 'Employee ID number',
    example: 'EMP001',
  })
  @IsString()
  @IsNotEmpty()
  @Length(3, 20)
  employeeId: string;

  @ApiProperty({
    description: 'User email address',
    example: 'john.doe@agrinova.com',
    required: false,
  })
  @IsOptional()
  @IsEmail()
  @Length(5, 100)
  email?: string;

  @ApiProperty({
    description: 'User phone number',
    example: '+62812345678',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(10, 20)
  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'Phone number must be a valid international format',
  })
  phone?: string;

  @ApiProperty({
    description: 'Full name of the user',
    example: 'John Doe',
  })
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  fullName: string;

  @ApiProperty({
    description: 'User password',
    example: 'SecurePassword123!',
  })
  @IsString()
  @IsNotEmpty()
  @Length(8, 128)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
    {
      message: 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
    },
  )
  password: string;

  @ApiProperty({
    description: 'Confirm password',
    example: 'SecurePassword123!',
  })
  @IsString()
  @IsNotEmpty()
  confirmPassword: string;

  @ApiProperty({
    description: 'User role in the system',
    example: 'mandor',
    enum: UserRole,
    required: false,
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiProperty({
    description: 'Whether user must change password on first login',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  mustChangePassword?: boolean;

  @ApiProperty({
    description: 'Whether email is pre-verified',
    example: false,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  emailVerified?: boolean;

  @ApiProperty({
    description: 'Estate IDs for multi-estate assignment (Manager role)',
    example: ['uuid-estate-1', 'uuid-estate-2'],
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { each: true })
  assignedEstates?: string[];

  @ApiProperty({
    description: 'Division IDs for multi-division assignment (Asisten role)',
    example: ['uuid-division-1', 'uuid-division-2'],
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { each: true })
  assignedDivisions?: string[];

  @ApiProperty({
    description: 'Company IDs for multi-company assignment (Area Manager role)',
    example: ['uuid-company-1', 'uuid-company-2'],
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { each: true })
  assignedCompanies?: string[];
}