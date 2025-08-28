import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, Length, Matches } from 'class-validator';

export enum TwoFactorVerifyMethod {
  TOTP = 'totp',
  SMS = 'sms',
  EMAIL = 'email',
  BACKUP = 'backup',
}

export class VerifyTwoFactorDto {
  @ApiProperty({
    description: 'Two-factor authentication code',
    example: '123456',
  })
  @IsString()
  @Length(4, 12)
  @Matches(/^[0-9A-Fa-f]+$/, {
    message: 'Code must contain only numbers or hexadecimal characters',
  })
  code: string;

  @ApiProperty({
    description: 'Two-factor authentication method used',
    example: 'totp',
    enum: TwoFactorVerifyMethod,
    required: false,
  })
  @IsOptional()
  @IsEnum(TwoFactorVerifyMethod)
  method?: TwoFactorVerifyMethod;

  @ApiProperty({
    description: 'Whether to trust this device for future logins',
    example: false,
    required: false,
  })
  @IsOptional()
  trustDevice?: boolean;
}