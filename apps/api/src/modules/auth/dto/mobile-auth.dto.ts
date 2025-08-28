import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsEnum, IsUUID, IsBoolean } from 'class-validator';

export class MobileLoginDto {
  @ApiProperty({ description: 'Username or email' })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({ description: 'Password' })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty({ description: 'Device ID for binding', required: false })
  @IsString()
  @IsOptional()
  deviceId?: string;

  @ApiProperty({ description: 'Device fingerprint for security', required: false })
  @IsString()
  @IsOptional()
  deviceFingerprint?: string;

  @ApiProperty({ description: 'Biometric data hash', required: false })
  @IsString()
  @IsOptional()
  biometricHash?: string;

  @ApiProperty({ description: 'Remember device for future logins', required: false, default: false })
  @IsBoolean()
  @IsOptional()
  rememberDevice?: boolean;
}

export class DeviceRegistrationMobileDto {
  @ApiProperty({ description: 'Device ID' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;

  @ApiProperty({ description: 'Device fingerprint hash' })
  @IsString()
  @IsNotEmpty()
  fingerprint: string;

  @ApiProperty({ description: 'Platform (android/ios)' })
  @IsEnum(['android', 'ios'])
  platform: 'android' | 'ios';

  @ApiProperty({ description: 'OS Version' })
  @IsString()
  @IsNotEmpty()
  osVersion: string;

  @ApiProperty({ description: 'App Version' })
  @IsString()
  @IsNotEmpty()
  appVersion: string;

  @ApiProperty({ description: 'Build Number' })
  @IsString()
  @IsNotEmpty()
  buildNumber: string;

  @ApiProperty({ description: 'Device Model' })
  @IsString()
  @IsNotEmpty()
  model: string;

  @ApiProperty({ description: 'Device Brand' })
  @IsString()
  @IsNotEmpty()
  brand: string;

  @ApiProperty({ description: 'Device Name' })
  @IsString()
  @IsOptional()
  deviceName?: string;
}

export class BiometricSetupMobileDto {
  @ApiProperty({ description: 'Device ID' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;

  @ApiProperty({ description: 'Biometric type (fingerprint, face, etc.)' })
  @IsEnum(['fingerprint', 'face', 'iris', 'voice'])
  biometricType: 'fingerprint' | 'face' | 'iris' | 'voice';

  @ApiProperty({ description: 'Biometric template hash' })
  @IsString()
  @IsNotEmpty()
  biometricHash: string;

  @ApiProperty({ description: 'Enable biometric for app access', required: false, default: true })
  @IsBoolean()
  @IsOptional()
  enableForAccess?: boolean;
}

export class OfflineTokenValidationDto {
  @ApiProperty({ description: 'Encrypted offline token' })
  @IsString()
  @IsNotEmpty()
  offlineToken: string;

  @ApiProperty({ description: 'Device ID' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;

  @ApiProperty({ description: 'Timestamp for validation' })
  @IsString()
  @IsNotEmpty()
  timestamp: string;

  @ApiProperty({ description: 'Device fingerprint for verification' })
  @IsString()
  @IsNotEmpty()
  fingerprint: string;
}

export class MobileTokenRefreshDto {
  @ApiProperty({ description: 'Current refresh token' })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;

  @ApiProperty({ description: 'Device ID' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;

  @ApiProperty({ description: 'Device fingerprint for security' })
  @IsString()
  @IsNotEmpty()
  fingerprint: string;
}

export class DeviceAuthValidationDto {
  @ApiProperty({ description: 'Device ID' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;

  @ApiProperty({ description: 'Device fingerprint' })
  @IsString()
  @IsNotEmpty()
  fingerprint: string;

  @ApiProperty({ description: 'Challenge response from device' })
  @IsString()
  @IsNotEmpty()
  challengeResponse: string;
}

export class MobileSecurityEventDto {
  @ApiProperty({ description: 'Event type' })
  @IsEnum(['login_attempt', 'biometric_auth', 'device_compromise', 'token_refresh'])
  eventType: 'login_attempt' | 'biometric_auth' | 'device_compromise' | 'token_refresh';

  @ApiProperty({ description: 'Device ID' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;

  @ApiProperty({ description: 'Event details in JSON format', required: false })
  @IsString()
  @IsOptional()
  eventDetails?: string;

  @ApiProperty({ description: 'Severity level' })
  @IsEnum(['low', 'medium', 'high', 'critical'])
  severity: 'low' | 'medium' | 'high' | 'critical';
}