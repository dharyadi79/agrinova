import { ApiProperty } from '@nestjs/swagger';
import { PlatformType } from '@prisma/client';
import { UserRole } from '../../../types/user-roles.enum';

export class AuthResponseDto {
  @ApiProperty({
    description: 'JWT access token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;

  @ApiProperty({
    description: 'Refresh token for token renewal',
    example: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2',
  })
  refreshToken: string;

  @ApiProperty({
    description: 'Token expiration time in seconds',
    example: 3600,
  })
  expiresIn: number;

  @ApiProperty({
    description: 'Token type',
    example: 'Bearer',
  })
  tokenType: string;

  @ApiProperty({
    description: 'User profile information',
  })
  user: {
    id: string;
    username: string;
    email?: string;
    fullName: string;
    role: UserRole;
    companyId: string;
    isActive: boolean;
    mustChangePassword: boolean;
    twoFactorEnabled: boolean;
    emailVerified: boolean;
    lastLoginAt?: Date;
  };

  @ApiProperty({
    description: 'Session information',
  })
  session: {
    id: string;
    platform: PlatformType;
    deviceId?: string;
    deviceName?: string;
    createdAt: Date;
    expiresAt: Date;
  };

  @ApiProperty({
    description: 'Additional user assignments and permissions',
  })
  permissions: {
    assignedEstates?: Array<{
      id: string;
      name: string;
      code: string;
    }>;
    assignedDivisions?: Array<{
      id: string;
      name: string;
      code: string;
      estate: {
        id: string;
        name: string;
        code: string;
      };
    }>;
    assignedCompanies?: Array<{
      id: string;
      name: string;
      code: string;
    }>;
    companyInfo: {
      id: string;
      name: string;
      code: string;
    };
  };
}

export class LoginSuccessResponseDto extends AuthResponseDto {}

export class RefreshTokenResponseDto {
  @ApiProperty({
    description: 'New JWT access token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;

  @ApiProperty({
    description: 'New refresh token',
    example: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2',
  })
  refreshToken: string;

  @ApiProperty({
    description: 'Token expiration time in seconds',
    example: 3600,
  })
  expiresIn: number;

  @ApiProperty({
    description: 'Token type',
    example: 'Bearer',
  })
  tokenType: string;
}

export class LogoutResponseDto {
  @ApiProperty({
    description: 'Operation success status',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Success message',
    example: 'Logged out successfully',
  })
  message: string;

  @ApiProperty({
    description: 'Timestamp of logout',
    example: '2024-01-15T10:30:00Z',
  })
  timestamp: Date;
}

export class PasswordChangeResponseDto {
  @ApiProperty({
    description: 'Operation success status',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Success message',
    example: 'Password changed successfully',
  })
  message: string;

  @ApiProperty({
    description: 'Whether user should re-authenticate',
    example: false,
  })
  requireReauth: boolean;
}