import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEnum,
  IsOptional,
  IsNotEmpty,
  Length,
  Matches,
} from 'class-validator';
import { PlatformType } from '@prisma/client';

export class DeviceRegistrationDto {
  @ApiProperty({
    description: 'Unique device identifier',
    example: 'device_12345_android',
  })
  @IsString()
  @IsNotEmpty()
  @Length(5, 100)
  deviceId: string;

  @ApiProperty({
    description: 'Platform type',
    example: 'MOBILE_ANDROID',
    enum: PlatformType,
  })
  @IsEnum(PlatformType)
  platform: PlatformType;

  @ApiProperty({
    description: 'Human-readable device name',
    example: 'Samsung Galaxy S21',
  })
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  deviceName: string;

  @ApiProperty({
    description: 'Device model information',
    example: 'SM-G991B',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(2, 50)
  deviceModel?: string;

  @ApiProperty({
    description: 'Operating system version',
    example: 'Android 12',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(2, 50)
  osVersion?: string;

  @ApiProperty({
    description: 'Application version',
    example: '1.0.0',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d+\.\d+\.\d+$/, {
    message: 'App version must be in semver format (e.g., 1.0.0)',
  })
  appVersion?: string;

  @ApiProperty({
    description: 'Firebase Cloud Messaging token for push notifications',
    example: 'fcm_token_example_12345',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(10, 200)
  fcmToken?: string;

  @ApiProperty({
    description: 'Enable push notifications',
    example: true,
    required: false,
  })
  @IsOptional()
  pushNotificationsEnabled?: boolean;
}