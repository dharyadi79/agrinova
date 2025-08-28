import { IsString, IsNumber, IsOptional, IsPositive, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class TimbangDto {
  @ApiProperty({
    description: 'Company identifier (UUID or company code like KSK, MSL, FSL)',
    example: 'KSK',
    minLength: 3,
    maxLength: 50
  })
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  company_id: string;

  @ApiProperty({
    description: 'Truck license plate number',
    example: 'KH1234AB',
    minLength: 5,
    maxLength: 20
  })
  @IsString()
  @MinLength(5)
  @MaxLength(20)
  truck_no: string;

  @ApiProperty({
    description: 'Weight in kilograms',
    example: 12500,
    minimum: 0
  })
  @IsNumber()
  @IsPositive()
  weight: number;

  @ApiProperty({
    description: 'Driver name (optional)',
    example: 'John Doe',
    required: false,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  driver_name?: string;

  @ApiProperty({
    description: 'Batch number or delivery order number (optional)',
    example: 'DO-2025-001',
    required: false,
    maxLength: 50
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  batch_no?: string;

  @ApiProperty({
    description: 'Additional notes (optional)',
    example: 'Fresh fruit bunches from Block A1',
    required: false,
    maxLength: 500
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class GradingDto {
  @ApiProperty({
    description: 'Company identifier (UUID or company code like KSK, MSL, FSL)',
    example: 'KSK',
    minLength: 3,
    maxLength: 50
  })
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  company_id: string;

  @ApiProperty({
    description: 'Batch number for quality grading',
    example: 'BATCH001',
    minLength: 5,
    maxLength: 50
  })
  @IsString()
  @MinLength(5)
  @MaxLength(50)
  batch_no: string;

  @ApiProperty({
    description: 'Quality grade (A, B, C, D)',
    example: 'A',
    enum: ['A', 'B', 'C', 'D']
  })
  @IsString()
  grade: string;

  @ApiProperty({
    description: 'Net weight in kilograms',
    example: 3200,
    minimum: 0
  })
  @IsNumber()
  @IsPositive()
  netto: number;

  @ApiProperty({
    description: 'Moisture content percentage (optional)',
    example: 21.5,
    required: false,
    minimum: 0,
    maximum: 100
  })
  @IsOptional()
  @IsNumber()
  moisture_content?: number;

  @ApiProperty({
    description: 'Oil content percentage (optional)',
    example: 24.8,
    required: false,
    minimum: 0,
    maximum: 100
  })
  @IsOptional()
  @IsNumber()
  oil_content?: number;

  @ApiProperty({
    description: 'Free fatty acid percentage (optional)',
    example: 2.1,
    required: false,
    minimum: 0
  })
  @IsOptional()
  @IsNumber()
  ffa_content?: number;

  @ApiProperty({
    description: 'Dirt content percentage (optional)',
    example: 0.8,
    required: false,
    minimum: 0
  })
  @IsOptional()
  @IsNumber()
  dirt_content?: number;

  @ApiProperty({
    description: 'Quality inspector name (optional)',
    example: 'Quality Control Team',
    required: false,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  inspector_name?: string;

  @ApiProperty({
    description: 'Additional quality notes (optional)',
    example: 'Good quality batch from Estate A',
    required: false,
    maxLength: 500
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  quality_notes?: string;
}