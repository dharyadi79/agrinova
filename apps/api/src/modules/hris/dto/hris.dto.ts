import { IsString, IsOptional, IsEmail, IsPhoneNumber, IsDateString, IsEnum, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class EmployeeDto {
  @ApiProperty({
    description: 'Company identifier (UUID or company code like KSK, MSL, FSL)',
    example: 'FSL',
    minLength: 3,
    maxLength: 50
  })
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  company_id: string;

  @ApiProperty({
    description: 'Employee number (unique identifier)',
    example: 'EMP12345',
    minLength: 5,
    maxLength: 20
  })
  @IsString()
  @MinLength(5)
  @MaxLength(20)
  employee_no: string;

  @ApiProperty({
    description: 'Employee full name',
    example: 'Budi Santoso',
    minLength: 2,
    maxLength: 100
  })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({
    description: 'Employee position/job title',
    example: 'Mandor Panen',
    maxLength: 100
  })
  @IsString()
  @MaxLength(100)
  position: string;

  @ApiProperty({
    description: 'Employee email address (optional)',
    example: 'budi.santoso@agrinova.com',
    required: false
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({
    description: 'Employee phone number (optional)',
    example: '+62812345678',
    required: false
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiProperty({
    description: 'Employee type',
    example: 'PERMANENT',
    enum: ['PERMANENT', 'CONTRACT', 'DAILY', 'SEASONAL']
  })
  @IsString()
  @IsEnum(['PERMANENT', 'CONTRACT', 'DAILY', 'SEASONAL'])
  employee_type: string;

  @ApiProperty({
    description: 'Department or division',
    example: 'Harvest Operations',
    required: false,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  department?: string;

  @ApiProperty({
    description: 'Work location or estate',
    example: 'Estate A',
    required: false,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  work_location?: string;

  @ApiProperty({
    description: 'Employee hire date (optional)',
    example: '2024-01-15',
    required: false,
    format: 'date'
  })
  @IsOptional()
  @IsDateString()
  hire_date?: string;

  @ApiProperty({
    description: 'Employee status',
    example: 'ACTIVE',
    enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'TERMINATED']
  })
  @IsString()
  @IsEnum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'TERMINATED'])
  status: string;

  @ApiProperty({
    description: 'Supervisor or manager employee number (optional)',
    example: 'MGR001',
    required: false,
    maxLength: 20
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  supervisor_no?: string;

  @ApiProperty({
    description: 'Basic salary (optional)',
    example: 5000000,
    required: false
  })
  @IsOptional()
  basic_salary?: number;

  @ApiProperty({
    description: 'Employee ID card number (optional)',
    example: '1234567890123456',
    required: false,
    maxLength: 20
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  id_card_no?: string;

  @ApiProperty({
    description: 'Employee address (optional)',
    example: 'Jl. Raya Kebun No. 123, Kecamatan ABC',
    required: false,
    maxLength: 500
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiProperty({
    description: 'Date of birth (optional)',
    example: '1985-05-15',
    required: false,
    format: 'date'
  })
  @IsOptional()
  @IsDateString()
  date_of_birth?: string;

  @ApiProperty({
    description: 'Gender (optional)',
    example: 'MALE',
    required: false,
    enum: ['MALE', 'FEMALE']
  })
  @IsOptional()
  @IsString()
  @IsEnum(['MALE', 'FEMALE'])
  gender?: string;

  @ApiProperty({
    description: 'Emergency contact name (optional)',
    example: 'Siti Santoso',
    required: false,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  emergency_contact_name?: string;

  @ApiProperty({
    description: 'Emergency contact phone (optional)',
    example: '+62812345679',
    required: false,
    maxLength: 20
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  emergency_contact_phone?: string;

  @ApiProperty({
    description: 'Additional notes (optional)',
    example: 'Experienced in fresh fruit bunch harvesting',
    required: false,
    maxLength: 1000
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}