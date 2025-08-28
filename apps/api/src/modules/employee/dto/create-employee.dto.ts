import { IsString, IsOptional, IsDateString, IsEnum, IsBoolean, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { EmployeeType } from '@prisma/client';

export class CreateEmployeeDto {
  @ApiProperty({
    description: 'Employee ID (unique identifier)',
    example: 'EMP001',
    minLength: 3,
    maxLength: 20
  })
  @IsString()
  @MinLength(3)
  @MaxLength(20)
  employeeId: string;

  @ApiProperty({
    description: 'Full name of the employee',
    example: 'Ahmad Supardi',
    minLength: 2,
    maxLength: 100
  })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName: string;

  @ApiProperty({
    description: 'Position or job title',
    example: 'Mandor Panen',
    required: false,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  position?: string;

  @ApiProperty({
    description: 'Department',
    example: 'Divisi A',
    required: false,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  department?: string;

  @ApiProperty({
    description: 'Phone number',
    example: '+6281234567890',
    required: false,
    maxLength: 20
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiProperty({
    description: 'Address',
    example: 'Jl. Kebun Raya No. 123',
    required: false,
    maxLength: 500
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiProperty({
    description: 'Date of birth',
    example: '1985-06-15',
    required: false,
    format: 'date'
  })
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiProperty({
    description: 'Hire date',
    example: '2023-01-15',
    required: false,
    format: 'date'
  })
  @IsOptional()
  @IsDateString()
  hireDate?: string;

  @ApiProperty({
    description: 'Employee is active',
    example: true,
    default: true
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @ApiProperty({
    description: 'Type of employment',
    enum: EmployeeType,
    example: EmployeeType.BULANAN,
    default: EmployeeType.BULANAN
  })
  @IsOptional()
  @IsEnum(EmployeeType)
  employeeType?: EmployeeType = EmployeeType.BULANAN;
}