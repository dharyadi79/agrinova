import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEnum,
  IsOptional,
  IsPhoneNumber,
  IsEmail,
  ValidateIf,
  Length,
} from 'class-validator';

export enum TwoFactorMethod {
  TOTP = 'totp',
  SMS = 'sms',
  EMAIL = 'email',
}

export class TwoFactorSetupDto {
  @ApiProperty({
    description: 'Two-factor authentication method',
    example: 'totp',
    enum: TwoFactorMethod,
  })
  @IsEnum(TwoFactorMethod)
  method: TwoFactorMethod;

  @ApiProperty({
    description: 'Phone number for SMS 2FA',
    example: '+6281234567890',
    required: false,
  })
  @ValidateIf((o) => o.method === TwoFactorMethod.SMS)
  @IsPhoneNumber('ID', {
    message: 'Phone number must be a valid Indonesian phone number',
  })
  phoneNumber?: string;

  @ApiProperty({
    description: 'Email address for email 2FA',
    example: 'john.doe@agrinova.com',
    required: false,
  })
  @ValidateIf((o) => o.method === TwoFactorMethod.EMAIL)
  @IsEmail()
  @Length(5, 100)
  email?: string;

  @ApiProperty({
    description: 'TOTP app name preference',
    example: 'Google Authenticator',
    required: false,
  })
  @IsOptional()
  @IsString()
  totpApp?: string;
}