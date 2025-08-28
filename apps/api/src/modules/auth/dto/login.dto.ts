import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Length, Matches } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'Username, email, or employee ID for login',
    example: 'john.doe@agrinova.com',
  })
  @IsString()
  @IsNotEmpty()
  @Length(3, 100)
  username: string;

  @ApiProperty({
    description: 'User password',
    example: 'SecurePassword123!',
  })
  @IsString()
  @IsNotEmpty()
  @Length(6, 128)
  password: string;

  @ApiProperty({
    description: 'Device ID for mobile authentication',
    example: 'device_12345',
    required: false,
  })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiProperty({
    description: 'Platform type (WEB, MOBILE_ANDROID, MOBILE_IOS)',
    example: 'WEB',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Matches(/^(WEB|MOBILE_ANDROID|MOBILE_IOS|API)$/, {
    message: 'Platform must be one of: WEB, MOBILE_ANDROID, MOBILE_IOS, API',
  })
  platform?: string;

  @ApiProperty({
    description: 'Remember login session',
    example: false,
    required: false,
  })
  @IsOptional()
  rememberMe?: boolean;

  @ApiProperty({
    description: 'Two-factor authentication code',
    example: '123456',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(6, 8)
  twoFactorCode?: string;
}