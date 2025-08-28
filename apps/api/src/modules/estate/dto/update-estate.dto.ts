import { PartialType } from '@nestjs/swagger';
import { CreateEstateDto } from './create-estate.dto';
import { IsString, IsOptional, IsNumber, IsBoolean, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateEstateDto {
  @ApiProperty({
    description: 'Estate code',
    example: 'AGR01',
    maxLength: 10,
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(10)
  code?: string;

  @ApiProperty({
    description: 'Estate name',
    example: 'Sawit Jaya Estate',
    maxLength: 100,
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  name?: string;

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
    description: 'Is estate active',
    example: true,
    required: false,
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}