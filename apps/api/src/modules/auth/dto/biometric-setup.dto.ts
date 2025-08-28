import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsOptional, IsNotEmpty, Length } from 'class-validator';

export enum BiometricType {
  FINGERPRINT = 'fingerprint',
  FACE_ID = 'face_id',
  VOICE = 'voice',
}

export class BiometricSetupDto {
  @ApiProperty({
    description: 'Type of biometric authentication',
    example: 'fingerprint',
    enum: BiometricType,
  })
  @IsEnum(BiometricType)
  biometricType: BiometricType;

  @ApiProperty({
    description: 'Base64 encoded biometric template data',
    example: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
  })
  @IsString()
  @IsNotEmpty()
  @Length(10, 10000)
  templateData: string;

  @ApiProperty({
    description: 'Device model for biometric setup',
    example: 'iPhone 13 Pro',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(2, 50)
  deviceModel?: string;

  @ApiProperty({
    description: 'Operating system version',
    example: 'iOS 15.0',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(2, 50)
  osVersion?: string;

  @ApiProperty({
    description: 'Biometric quality score (0-100)',
    example: 95,
    required: false,
  })
  @IsOptional()
  qualityScore?: number;

  @ApiProperty({
    description: 'Additional biometric metadata',
    example: { confidence: 0.95, algorithm: 'face_detection_v2' },
    required: false,
  })
  @IsOptional()
  metadata?: Record<string, any>;
}