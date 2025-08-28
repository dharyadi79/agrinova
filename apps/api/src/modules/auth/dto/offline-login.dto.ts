import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Length, Matches } from 'class-validator';

export class OfflineLoginDto {
  @ApiProperty({
    description: 'Username, email, or employee ID for offline login',
    example: 'john.doe',
  })
  @IsString()
  @IsNotEmpty()
  @Length(3, 100)
  username: string;

  @ApiProperty({
    description: 'Offline password or main password',
    example: 'OfflinePassword123!',
  })
  @IsString()
  @IsNotEmpty()
  @Length(6, 128)
  password: string;

  @ApiProperty({
    description: 'Offline authentication token',
    example: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(64, 64)
  @Matches(/^[a-fA-F0-9]{64}$/, {
    message: 'Offline token must be a 64-character hexadecimal string',
  })
  offlineToken?: string;

  @ApiProperty({
    description: 'Device timestamp for offline validation',
    example: '2024-01-15T10:30:00Z',
    required: false,
  })
  @IsOptional()
  @IsString()
  deviceTimestamp?: string;

  @ApiProperty({
    description: 'PIN for quick offline access',
    example: '1234',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(4, 8)
  @Matches(/^\d+$/, {
    message: 'PIN must contain only digits',
  })
  pin?: string;

  @ApiProperty({
    description: 'Biometric authentication data for offline login',
    required: false,
  })
  @IsOptional()
  biometricData?: {
    type: 'fingerprint' | 'face_id' | 'voice';
    templateData: string;
  };
}