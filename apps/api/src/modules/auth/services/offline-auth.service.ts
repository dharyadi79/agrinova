import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { PasswordService } from './password.service';
import { SecurityEventService } from './security-event.service';
import {
  OfflineAuth,
  User,
  SecurityEventType,
  SecuritySeverity,
} from '@prisma/client';
import * as crypto from 'crypto';

export interface OfflineSetupDto {
  offlinePassword?: string;
  offlineDurationDays?: number;
  useMainPassword?: boolean;
}

export interface OfflineLoginDto {
  username: string;
  password: string;
  offlineToken?: string;
}

export interface OfflineAuthStatus {
  isEnabled: boolean;
  expiresAt?: Date;
  lastSyncAt?: Date;
  daysRemaining?: number;
  isExpired: boolean;
  maxOfflineAttempts: number;
  currentOfflineAttempts: number;
  isLocked: boolean;
  lockedUntil?: Date;
}

export interface OfflineSyncData {
  userId: string;
  username: string;
  fullName: string;
  role: string;
  companyId: string;
  estates: any[];
  divisions: any[];
  offlineToken: string;
  expiresAt: Date;
  lastSyncAt: Date;
}

@Injectable()
export class OfflineAuthService {
  private readonly logger = new Logger(OfflineAuthService.name);
  private readonly defaultOfflineDuration: number;
  private readonly maxOfflineAttempts: number;
  private readonly lockDurationMinutes: number;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private passwordService: PasswordService,
    private securityEventService: SecurityEventService,
  ) {
    this.defaultOfflineDuration = this.configService.get<number>('auth.offline.defaultDurationDays', 7);
    this.maxOfflineAttempts = this.configService.get<number>('auth.offline.maxAttempts', 5);
    this.lockDurationMinutes = this.configService.get<number>('auth.offline.lockDurationMinutes', 30);
  }

  async setupOfflineAuth(
    userId: string,
    setupDto: OfflineSetupDto,
  ): Promise<{ success: boolean; offlineToken: string; expiresAt: Date }> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          estates: {
            include: {
              estate: {
                include: {
                  divisis: true,
                },
              },
            },
          },
          divisis: {
            include: {
              divisi: {
                include: {
                  estate: true,
                },
              },
            },
          },
        },
      });

      if (!user) {
        throw new BadRequestException('User not found');
      }

      // Determine password hash to use
      let offlinePasswordHash: string;
      
      if (setupDto.useMainPassword) {
        // Use main account password for offline authentication
        offlinePasswordHash = user.passwordHash;
      } else if (setupDto.offlinePassword) {
        // Use separate offline password
        offlinePasswordHash = await this.passwordService.hashPassword(setupDto.offlinePassword);
      } else {
        throw new BadRequestException('Either offline password or main password flag must be provided');
      }

      // Calculate expiration date
      const offlineDuration = setupDto.offlineDurationDays || this.defaultOfflineDuration;
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + offlineDuration);

      // Generate offline token
      const offlineToken = this.generateOfflineToken(userId);
      const offlineTokenHash = await this.passwordService.hashPassword(offlineToken);

      // Create or update offline auth record
      const offlineAuth = await this.prisma.offlineAuth.upsert({
        where: { userId },
        create: {
          userId,
          offlinePasswordHash,
          offlineTokenHash,
          offlineEnabled: true,
          offlineDuration: offlineDuration,
          offlineExpiresAt: expiresAt,
          lastSyncAt: new Date(),
          maxOfflineAttempts: this.maxOfflineAttempts,
          currentOfflineAttempts: 0,
        },
        update: {
          offlinePasswordHash,
          offlineTokenHash,
          offlineEnabled: true,
          offlineDuration: offlineDuration,
          offlineExpiresAt: expiresAt,
          lastSyncAt: new Date(),
          currentOfflineAttempts: 0,
          offlineLockedUntil: null,
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.LOGIN_SUCCESS,
        severity: SecuritySeverity.MEDIUM,
        description: 'Offline authentication enabled',
        metadata: {
          offlineDurationDays: offlineDuration,
          expiresAt: expiresAt.toISOString(),
          useMainPassword: setupDto.useMainPassword,
        },
      });

      this.logger.debug(`Offline auth setup completed for user ${userId}, expires ${expiresAt.toISOString()}`);

      return {
        success: true,
        offlineToken,
        expiresAt,
      };
    } catch (error) {
      this.logger.error(`Offline auth setup failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async offlineLogin(
    loginDto: OfflineLoginDto,
    deviceId: string,
  ): Promise<{
    success: boolean;
    user?: Partial<User>;
    syncData?: OfflineSyncData;
    lockRemaining?: number;
  }> {
    try {
      // Find user by username, email, or employee ID
      const user = await this.prisma.user.findFirst({
        where: {
          OR: [
            { username: loginDto.username },
            { email: loginDto.username },
            { employeeId: loginDto.username },
          ],
          isActive: true,
        },
        include: {
          offlineAuth: true,
          company: true,
          estates: {
            include: {
              estate: {
                include: {
                  divisis: true,
                },
              },
            },
          },
          divisis: {
            include: {
              divisi: {
                include: {
                  estate: true,
                },
              },
            },
          },
        },
      });

      if (!user || !user.offlineAuth) {
        await this.securityEventService.logEvent({
          eventType: SecurityEventType.LOGIN_FAILURE,
          severity: SecuritySeverity.MEDIUM,
          description: 'Offline login attempt with invalid username or offline auth not enabled',
          metadata: {
            username: loginDto.username,
            deviceId,
            authMethod: 'offline',
          },
        });

        throw new UnauthorizedException('Invalid credentials or offline authentication not enabled');
      }

      const offlineAuth = user.offlineAuth;

      if (!offlineAuth.offlineEnabled) {
        throw new UnauthorizedException('Offline authentication is disabled');
      }

      // Check if offline auth is expired
      if (offlineAuth.offlineExpiresAt && new Date() > offlineAuth.offlineExpiresAt) {
        await this.securityEventService.logEvent({
          userId: user.id,
          eventType: SecurityEventType.LOGIN_FAILURE,
          severity: SecuritySeverity.HIGH,
          description: 'Offline login attempt with expired offline authentication',
          metadata: {
            username: loginDto.username,
            deviceId,
            expiredAt: offlineAuth.offlineExpiresAt.toISOString(),
          },
        });

        throw new UnauthorizedException('Offline authentication has expired');
      }

      // Check if offline auth is locked
      const lockRemaining = this.checkOfflineLock(offlineAuth);
      if (lockRemaining > 0) {
        await this.securityEventService.logEvent({
          userId: user.id,
          eventType: SecurityEventType.LOGIN_FAILURE,
          severity: SecuritySeverity.HIGH,
          description: 'Offline login attempt while locked',
          metadata: {
            username: loginDto.username,
            deviceId,
            lockRemainingMinutes: lockRemaining,
            failedAttempts: offlineAuth.currentOfflineAttempts,
          },
        });

        return {
          success: false,
          lockRemaining,
        };
      }

      // Verify password
      const isPasswordValid = await this.passwordService.validatePassword(
        loginDto.password,
        offlineAuth.offlinePasswordHash,
      );

      if (!isPasswordValid) {
        await this.handleFailedOfflineLogin(user.id, loginDto.username, deviceId);
        return { success: false };
      }

      // Reset failed attempts on successful login
      await this.prisma.offlineAuth.update({
        where: { userId: user.id },
        data: {
          currentOfflineAttempts: 0,
          offlineLockedUntil: null,
        },
      });

      // Log successful offline login
      await this.securityEventService.logEvent({
        userId: user.id,
        eventType: SecurityEventType.LOGIN_SUCCESS,
        severity: SecuritySeverity.LOW,
        description: 'Successful offline login',
        metadata: {
          username: loginDto.username,
          deviceId,
          authMethod: 'offline',
        },
      });

      // Prepare sync data
      const syncData: OfflineSyncData = {
        userId: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        companyId: user.companyId,
        estates: user.estates.map(ue => ue.estate),
        divisions: user.divisis.map(ud => ud.divisi),
        offlineToken: loginDto.offlineToken || '',
        expiresAt: offlineAuth.offlineExpiresAt!,
        lastSyncAt: offlineAuth.lastSyncAt || new Date(),
      };

      // Remove sensitive data from user object
      const { passwordHash, offlineAuth: _, ...safeUser } = user;

      return {
        success: true,
        user: safeUser,
        syncData,
      };
    } catch (error) {
      this.logger.error(`Offline login failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async syncOfflineAuth(userId: string): Promise<{
    success: boolean;
    offlineToken: string;
    expiresAt: Date;
    syncData: OfflineSyncData;
  }> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          offlineAuth: true,
          company: true,
          estates: {
            include: {
              estate: {
                include: {
                  divisis: true,
                },
              },
            },
          },
          divisis: {
            include: {
              divisi: {
                include: {
                  estate: true,
                },
              },
            },
          },
        },
      });

      if (!user || !user.offlineAuth) {
        throw new BadRequestException('User or offline authentication not found');
      }

      // Generate new offline token
      const offlineToken = this.generateOfflineToken(userId);
      const offlineTokenHash = await this.passwordService.hashPassword(offlineToken);

      // Extend expiration if needed
      const currentExpiry = user.offlineAuth.offlineExpiresAt;
      const now = new Date();
      const newExpiry = new Date();
      newExpiry.setDate(newExpiry.getDate() + user.offlineAuth.offlineDuration);

      // Update offline auth
      const updatedOfflineAuth = await this.prisma.offlineAuth.update({
        where: { userId },
        data: {
          offlineTokenHash,
          offlineExpiresAt: newExpiry,
          lastSyncAt: now,
          currentOfflineAttempts: 0, // Reset failed attempts on sync
          offlineLockedUntil: null,
        },
      });

      // Prepare sync data
      const syncData: OfflineSyncData = {
        userId: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        companyId: user.companyId,
        estates: user.estates.map(ue => ue.estate),
        divisions: user.divisis.map(ud => ud.divisi),
        offlineToken,
        expiresAt: newExpiry,
        lastSyncAt: now,
      };

      // Log sync event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.LOGIN_SUCCESS,
        severity: SecuritySeverity.LOW,
        description: 'Offline authentication synchronized',
        metadata: {
          previousExpiry: currentExpiry?.toISOString(),
          newExpiry: newExpiry.toISOString(),
          syncMethod: 'manual',
        },
      });

      return {
        success: true,
        offlineToken,
        expiresAt: newExpiry,
        syncData,
      };
    } catch (error) {
      this.logger.error(`Offline auth sync failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async disableOfflineAuth(userId: string): Promise<{ success: boolean }> {
    try {
      await this.prisma.offlineAuth.updateMany({
        where: { userId },
        data: {
          offlineEnabled: false,
          offlinePasswordHash: null,
          offlineTokenHash: null,
          offlineExpiresAt: null,
          currentOfflineAttempts: 0,
          offlineLockedUntil: null,
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.LOGIN_SUCCESS,
        severity: SecuritySeverity.MEDIUM,
        description: 'Offline authentication disabled',
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Disable offline auth failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getOfflineStatus(userId: string): Promise<OfflineAuthStatus | null> {
    try {
      const offlineAuth = await this.prisma.offlineAuth.findUnique({
        where: { userId },
      });

      if (!offlineAuth) {
        return null;
      }

      const now = new Date();
      const isExpired = offlineAuth.offlineExpiresAt ? now > offlineAuth.offlineExpiresAt : false;
      const daysRemaining = offlineAuth.offlineExpiresAt
        ? Math.max(0, Math.ceil((offlineAuth.offlineExpiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
        : undefined;

      const lockRemaining = this.checkOfflineLock(offlineAuth);

      return {
        isEnabled: offlineAuth.offlineEnabled,
        expiresAt: offlineAuth.offlineExpiresAt || undefined,
        lastSyncAt: offlineAuth.lastSyncAt || undefined,
        daysRemaining,
        isExpired,
        maxOfflineAttempts: offlineAuth.maxOfflineAttempts,
        currentOfflineAttempts: offlineAuth.currentOfflineAttempts,
        isLocked: lockRemaining > 0,
        lockedUntil: offlineAuth.offlineLockedUntil || undefined,
      };
    } catch (error) {
      this.logger.error(`Get offline status failed: ${error.message}`, error.stack);
      return null;
    }
  }

  async resetOfflineLock(userId: string): Promise<{ success: boolean }> {
    try {
      await this.prisma.offlineAuth.updateMany({
        where: { userId },
        data: {
          currentOfflineAttempts: 0,
          offlineLockedUntil: null,
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.ACCOUNT_UNLOCKED,
        severity: SecuritySeverity.MEDIUM,
        description: 'Offline authentication lock reset',
        metadata: {
          resetMethod: 'admin',
        },
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Reset offline lock failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async cleanupExpiredOfflineAuth(): Promise<{ cleanedCount: number }> {
    try {
      const result = await this.prisma.offlineAuth.updateMany({
        where: {
          offlineExpiresAt: {
            lt: new Date(),
          },
          offlineEnabled: true,
        },
        data: {
          offlineEnabled: false,
          offlinePasswordHash: null,
          offlineTokenHash: null,
        },
      });

      this.logger.debug(`Cleaned up ${result.count} expired offline authentication records`);

      return { cleanedCount: result.count };
    } catch (error) {
      this.logger.error(`Cleanup expired offline auth failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  private generateOfflineToken(userId: string): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(16).toString('hex');
    const data = `${userId}:${timestamp}:${random}`;
    
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  private checkOfflineLock(offlineAuth: OfflineAuth): number {
    if (!offlineAuth.offlineLockedUntil) {
      return 0;
    }

    const now = new Date();
    if (now < offlineAuth.offlineLockedUntil) {
      return Math.ceil((offlineAuth.offlineLockedUntil.getTime() - now.getTime()) / (60 * 1000));
    }

    return 0;
  }

  private async handleFailedOfflineLogin(
    userId: string,
    username: string,
    deviceId: string,
  ): Promise<void> {
    try {
      const updatedAuth = await this.prisma.offlineAuth.update({
        where: { userId },
        data: {
          currentOfflineAttempts: {
            increment: 1,
          },
        },
      });

      // Lock account if max attempts reached
      if (updatedAuth.currentOfflineAttempts >= updatedAuth.maxOfflineAttempts) {
        const lockUntil = new Date();
        lockUntil.setMinutes(lockUntil.getMinutes() + this.lockDurationMinutes);

        await this.prisma.offlineAuth.update({
          where: { userId },
          data: {
            offlineLockedUntil: lockUntil,
          },
        });

        // Log account lock event
        await this.securityEventService.logEvent({
          userId,
          eventType: SecurityEventType.ACCOUNT_LOCKED,
          severity: SecuritySeverity.HIGH,
          description: `Offline authentication locked due to ${updatedAuth.currentOfflineAttempts} failed attempts`,
          metadata: {
            username,
            deviceId,
            failedAttempts: updatedAuth.currentOfflineAttempts,
            maxAttempts: updatedAuth.maxOfflineAttempts,
            lockedUntil: lockUntil.toISOString(),
          },
        });
      } else {
        // Log failed attempt
        await this.securityEventService.logEvent({
          userId,
          eventType: SecurityEventType.LOGIN_FAILURE,
          severity: SecuritySeverity.MEDIUM,
          description: `Offline login failed (${updatedAuth.currentOfflineAttempts}/${updatedAuth.maxOfflineAttempts})`,
          metadata: {
            username,
            deviceId,
            failedAttempts: updatedAuth.currentOfflineAttempts,
            maxAttempts: updatedAuth.maxOfflineAttempts,
            authMethod: 'offline',
          },
        });
      }
    } catch (error) {
      this.logger.error(`Handle failed offline login error: ${error.message}`, error.stack);
    }
  }
}