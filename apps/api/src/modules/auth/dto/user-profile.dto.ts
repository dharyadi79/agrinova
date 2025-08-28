import { ApiProperty } from '@nestjs/swagger';
import { PlatformType } from '@prisma/client';
import { UserRole } from '../../../types/user-roles.enum';

export class UserProfileDto {
  @ApiProperty({
    description: 'User unique identifier',
    example: 'uuid-user-id',
  })
  id: string;

  @ApiProperty({
    description: 'Username',
    example: 'john.doe',
  })
  username: string;

  @ApiProperty({
    description: 'Employee ID',
    example: 'EMP001',
  })
  employeeId: string;

  @ApiProperty({
    description: 'Email address',
    example: 'john.doe@agrinova.com',
    required: false,
  })
  email?: string;

  @ApiProperty({
    description: 'Phone number',
    example: '+6281234567890',
    required: false,
  })
  phone?: string;

  @ApiProperty({
    description: 'Full name',
    example: 'John Doe',
  })
  fullName: string;

  @ApiProperty({
    description: 'User role',
    example: 'manager',
    enum: UserRole,
  })
  role: UserRole;

  @ApiProperty({
    description: 'Company ID',
    example: 'uuid-company-id',
  })
  companyId: string;

  @ApiProperty({
    description: 'Account active status',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Must change password flag',
    example: false,
  })
  mustChangePassword: boolean;

  @ApiProperty({
    description: 'Two-factor authentication enabled',
    example: true,
  })
  twoFactorEnabled: boolean;

  @ApiProperty({
    description: 'Email verification status',
    example: true,
  })
  emailVerified: boolean;

  @ApiProperty({
    description: 'Last login timestamp',
    example: '2024-01-15T10:30:00Z',
    required: false,
  })
  lastLoginAt?: Date;

  @ApiProperty({
    description: 'Password last changed',
    example: '2024-01-10T10:30:00Z',
    required: false,
  })
  passwordChangedAt?: Date;

  @ApiProperty({
    description: 'Account creation timestamp',
    example: '2024-01-01T10:30:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Account last update timestamp',
    example: '2024-01-15T10:30:00Z',
  })
  updatedAt: Date;

  @ApiProperty({
    description: 'Company information',
  })
  companyInfo: {
    id: string;
    name: string;
    code: string;
    description?: string;
  };

  @ApiProperty({
    description: 'Assigned estates (for Manager role)',
    required: false,
  })
  assignedEstates?: Array<{
    id: string;
    name: string;
    code: string;
    description?: string;
    area?: number;
    divisionCount?: number;
  }>;

  @ApiProperty({
    description: 'Assigned divisions (for Asisten role)',
    required: false,
  })
  assignedDivisions?: Array<{
    id: string;
    name: string;
    code: string;
    description?: string;
    area?: number;
    blockCount?: number;
    estate: {
      id: string;
      name: string;
      code: string;
    };
  }>;

  @ApiProperty({
    description: 'Assigned companies (for Area Manager role)',
    required: false,
  })
  assignedCompanies?: Array<{
    id: string;
    name: string;
    code: string;
    description?: string;
    estateCount?: number;
    canViewReports: boolean;
    canManageUsers: boolean;
  }>;

  @ApiProperty({
    description: 'Manager reporting relationship',
    required: false,
  })
  reportingToAreaManager?: {
    id: string;
    username: string;
    fullName: string;
    email?: string;
  };

  @ApiProperty({
    description: 'Direct report managers (for Area Manager)',
    required: false,
  })
  directReportManagers?: Array<{
    id: string;
    username: string;
    fullName: string;
    email?: string;
    estates: Array<{
      id: string;
      name: string;
      code: string;
    }>;
  }>;
}

export class UserSessionDto {
  @ApiProperty({
    description: 'Session unique identifier',
    example: 'uuid-session-id',
  })
  id: string;

  @ApiProperty({
    description: 'Session token',
    example: 'session_token_hash',
  })
  sessionToken: string;

  @ApiProperty({
    description: 'Platform type',
    example: 'MOBILE_ANDROID',
    enum: PlatformType,
  })
  platform: PlatformType;

  @ApiProperty({
    description: 'Device ID',
    example: 'device_12345',
    required: false,
  })
  deviceId?: string;

  @ApiProperty({
    description: 'Device name',
    example: 'Samsung Galaxy S21',
    required: false,
  })
  deviceName?: string;

  @ApiProperty({
    description: 'User agent string',
    example: 'Mozilla/5.0...',
    required: false,
  })
  userAgent?: string;

  @ApiProperty({
    description: 'IP address',
    example: '192.168.1.100',
    required: false,
  })
  ipAddress?: string;

  @ApiProperty({
    description: 'Geographic location',
    example: 'Jakarta, Indonesia',
    required: false,
  })
  location?: string;

  @ApiProperty({
    description: 'Session active status',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Session creation timestamp',
    example: '2024-01-15T10:30:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last activity timestamp',
    example: '2024-01-15T12:45:00Z',
  })
  lastActivityAt: Date;

  @ApiProperty({
    description: 'Session expiration timestamp',
    example: '2024-01-15T18:30:00Z',
  })
  expiresAt: Date;

  @ApiProperty({
    description: 'Whether session is expired',
    example: false,
  })
  isExpired: boolean;

  @ApiProperty({
    description: 'Time until expiry in seconds',
    example: 3600,
    required: false,
  })
  timeUntilExpiry?: number;
}

export class SecurityEventDto {
  @ApiProperty({
    description: 'Security event ID',
    example: 'uuid-event-id',
  })
  id: string;

  @ApiProperty({
    description: 'Event type',
    example: 'LOGIN_SUCCESS',
  })
  eventType: string;

  @ApiProperty({
    description: 'Event severity',
    example: 'LOW',
  })
  severity: string;

  @ApiProperty({
    description: 'Event description',
    example: 'User logged in successfully',
  })
  description: string;

  @ApiProperty({
    description: 'IP address',
    example: '192.168.1.100',
    required: false,
  })
  ipAddress?: string;

  @ApiProperty({
    description: 'User agent',
    example: 'Mozilla/5.0...',
    required: false,
  })
  userAgent?: string;

  @ApiProperty({
    description: 'Device ID',
    example: 'device_12345',
    required: false,
  })
  deviceId?: string;

  @ApiProperty({
    description: 'Platform type',
    example: 'WEB',
    required: false,
  })
  platform?: string;

  @ApiProperty({
    description: 'Event metadata',
    example: { method: 'password', success: true },
    required: false,
  })
  metadata?: Record<string, any>;

  @ApiProperty({
    description: 'Event timestamp',
    example: '2024-01-15T10:30:00Z',
  })
  occurredAt: Date;

  @ApiProperty({
    description: 'Whether event is resolved',
    example: false,
  })
  isResolved: boolean;

  @ApiProperty({
    description: 'Resolution timestamp',
    example: '2024-01-15T11:00:00Z',
    required: false,
  })
  resolvedAt?: Date;
}