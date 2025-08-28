import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsInt,
  Min,
  Max,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';

export class OfflineSetupDto {
  @ApiProperty({
    description: 'Separate password for offline authentication',
    example: 'OfflinePassword123!',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(8, 128)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
    {
      message: 'Offline password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
    },
  )
  offlinePassword?: string;

  @ApiProperty({
    description: 'Use main account password for offline authentication',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  useMainPassword?: boolean;

  @ApiProperty({
    description: 'Number of days offline authentication remains valid',
    example: 7,
    minimum: 1,
    maximum: 30,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  offlineDurationDays?: number;

  @ApiProperty({
    description: 'Maximum number of offline login attempts',
    example: 5,
    minimum: 3,
    maximum: 10,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(10)
  maxOfflineAttempts?: number;

  @ApiProperty({
    description: 'Enable offline authentication for this device',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  enableOfflineAuth?: boolean;

  @ApiProperty({
    description: 'Offline authentication PIN for quick access',
    example: '1234',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Length(4, 8)
  @Matches(/^\d+$/, {
    message: 'PIN must contain only digits',
  })
  offlinePin?: string;
}