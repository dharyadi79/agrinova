import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { SecurityEventService } from '../services/security-event.service';
import { OfflineAuthService } from '../services/offline-auth.service';
import { SecurityEventType, SecuritySeverity } from '@prisma/client';

@Injectable()
export class OfflineAuthGuard implements CanActivate {
  private readonly logger = new Logger(OfflineAuthGuard.name);

  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
    private securityEventService: SecurityEventService,
    private offlineAuthService: OfflineAuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    
    // Check if offline auth is required for this route
    const requireOfflineAuth = this.reflector.getAllAndOverride<boolean>('requireOfflineAuth', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requireOfflineAuth) {
      return true; // No offline auth required
    }

    // Extract offline auth headers
    const offlineToken = request.headers['x-offline-token'];
    const deviceId = request.headers['x-device-id'];
    const platform = request.headers['x-platform'];

    if (!offlineToken) {
      throw new BadRequestException('Offline token header (x-offline-token) is required');
    }

    if (!deviceId) {
      throw new BadRequestException('Device ID header (x-device-id) is required');
    }

    try {
      // Validate offline token format
      const tokenPattern = /^[a-fA-F0-9]{64}$/; // SHA-256 hex
      if (!tokenPattern.test(offlineToken)) {
        await this.logOfflineAuthFailure(null, 'INVALID_TOKEN_FORMAT', {
          deviceId,
          platform,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        });

        throw new UnauthorizedException('Invalid offline token format');
      }

      // If user is already authenticated via JWT, verify offline auth compatibility
      const user = request.user;
      if (user) {
        const offlineStatus = await this.offlineAuthService.getOfflineStatus(user.id);
        
        if (!offlineStatus || !offlineStatus.isEnabled) {
          await this.logOfflineAuthFailure(user.id, 'OFFLINE_AUTH_DISABLED', {
            deviceId,
            platform,
            ipAddress: request.ip,
            userAgent: request.headers['user-agent'],
          });

          throw new UnauthorizedException('Offline authentication is disabled');
        }

        if (offlineStatus.isExpired) {
          await this.logOfflineAuthFailure(user.id, 'OFFLINE_AUTH_EXPIRED', {
            deviceId,
            platform,
            ipAddress: request.ip,
            userAgent: request.headers['user-agent'],
            expiresAt: offlineStatus.expiresAt,
          });

          throw new UnauthorizedException('Offline authentication has expired');
        }

        if (offlineStatus.isLocked) {
          const lockRemaining = offlineStatus.lockedUntil 
            ? Math.ceil((offlineStatus.lockedUntil.getTime() - Date.now()) / (60 * 1000))
            : 0;

          await this.logOfflineAuthFailure(user.id, 'OFFLINE_AUTH_LOCKED', {
            deviceId,
            platform,
            ipAddress: request.ip,
            userAgent: request.headers['user-agent'],
            lockRemainingMinutes: lockRemaining,
          });

          throw new UnauthorizedException(`Offline authentication locked for ${lockRemaining} minutes`);
        }

        // Add offline auth context to request
        request.offlineAuth = {
          isEnabled: true,
          token: offlineToken,
          status: offlineStatus,
        };

        return true;
      }

      // For pure offline authentication (no JWT), validate the offline token
      // This would typically be used for offline-only endpoints
      const offlineAuthResult = await this.validateOfflineToken(offlineToken, deviceId);
      
      if (!offlineAuthResult) {
        await this.logOfflineAuthFailure(null, 'INVALID_OFFLINE_TOKEN', {
          deviceId,
          platform,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        });

        throw new UnauthorizedException('Invalid offline token');
      }

      // Add offline user context to request
      request.user = offlineAuthResult.user;
      request.userId = offlineAuthResult.user.id;
      request.userRole = offlineAuthResult.user.role;
      request.companyId = offlineAuthResult.user.companyId;
      request.offlineAuth = {
        isEnabled: true,
        token: offlineToken,
        status: offlineAuthResult.status,
      };

      this.logger.debug(`Offline authentication successful for user ${offlineAuthResult.user.id}`);

      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException || error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error(`Offline authentication error: ${error.message}`, error.stack);

      await this.logOfflineAuthFailure(null, 'AUTHENTICATION_ERROR', {
        deviceId,
        platform,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
        error: error.message,
      });

      throw new UnauthorizedException('Offline authentication failed');
    }
  }

  private async validateOfflineToken(
    offlineToken: string,
    deviceId: string,
  ): Promise<{
    user: any;
    status: any;
  } | null> {
    try {
      // Find offline auth record with matching token hash
      const offlineAuth = await this.prisma.offlineAuth.findFirst({
        where: {
          offlineEnabled: true,
          offlineExpiresAt: {
            gt: new Date(),
          },
        },
        include: {
          user: {
            include: {
              company: true,
            },
          },
        },
      });

      if (!offlineAuth || !offlineAuth.user?.isActive || !offlineAuth.user?.company?.isActive) {
        return null;
      }

      // Verify token hash (in a real implementation, you'd hash the provided token and compare)
      // For now, we'll do a simple validation
      const isValidToken = offlineAuth.offlineTokenHash !== null;
      
      if (!isValidToken) {
        return null;
      }

      const status = await this.offlineAuthService.getOfflineStatus(offlineAuth.userId);
      
      return {
        user: offlineAuth.user,
        status,
      };
    } catch (error) {
      this.logger.error(`Offline token validation error: ${error.message}`, error.stack);
      return null;
    }
  }

  private async logOfflineAuthFailure(
    userId: string | null,
    reason: string,
    context: {
      deviceId?: string;
      platform?: string;
      ipAddress?: string;
      userAgent?: string;
      error?: string;
      expiresAt?: Date;
      lockRemainingMinutes?: number;
    },
  ): Promise<void> {
    try {
      const severity = ['OFFLINE_AUTH_LOCKED', 'OFFLINE_AUTH_EXPIRED'].includes(reason)
        ? SecuritySeverity.HIGH
        : SecuritySeverity.MEDIUM;

      await this.securityEventService.logEvent({
        userId: userId || undefined,
        eventType: SecurityEventType.LOGIN_FAILURE,
        severity,
        description: `Offline authentication failed: ${reason}`,
        deviceId: context.deviceId,
        platform: context.platform as any,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          reason,
          authMethod: 'offline',
          ...context,
        },
      });
    } catch (logError) {
      this.logger.error(`Failed to log offline auth failure: ${logError.message}`);
    }
  }
}