import { IsString, IsOptional, IsNumber, IsBoolean, IsUUID, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateEstateDto {
  @ApiProperty({
    description: 'Estate code',
    example: 'AGR01',
    maxLength: 10,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  code: string;

  @ApiProperty({
    description: 'Estate name',
    example: 'Sawit Jaya Estate',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({
    description: 'Estate description',
    example: 'Estate utama dengan luas 8000 hektar',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Estate location',
    example: 'Sumatera Utara, Indonesia',
    required: false,
  })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiProperty({
    description: 'Estate area in hectares',
    example: 8000,
    required: false,
  })
  @IsNumber()
  @IsOptional()
  area?: number;

  @ApiProperty({
    description: 'Company ID',
    example: 'agrinova_1',
  })
  @IsUUID()
  @IsNotEmpty()
  companyId: string;

  @ApiProperty({
    description: 'Is estate active',
    example: true,
    default: true,
    required: false,
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;
}