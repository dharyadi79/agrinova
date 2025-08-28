import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { SecurityEventService } from '../services/security-event.service';
import { SecurityEventType, SecuritySeverity } from '@prisma/client';

@Injectable()
export class DeviceAuthGuard implements CanActivate {
  private readonly logger = new Logger(DeviceAuthGuard.name);

  constructor(
    private prisma: PrismaService,
    private securityEventService: SecurityEventService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('User not authenticated');
    }

    // Extract device information from headers
    const deviceId = request.headers['x-device-id'];
    const platform = request.headers['x-platform'];
    const userAgent = request.headers['user-agent'];

    if (!deviceId) {
      throw new BadRequestException('Device ID header (x-device-id) is required');
    }

    if (!platform) {
      throw new BadRequestException('Platform header (x-platform) is required');
    }

    try {
      // Find the user's device
      const device = await this.prisma.userDevice.findFirst({
        where: {
          userId: user.id,
          deviceId,
          isActive: true,
        },
      });

      if (!device) {
        await this.logUnauthorizedDevice(user.id, deviceId, 'DEVICE_NOT_FOUND', {
          platform,
          userAgent,
          ipAddress: request.ip,
        });

        throw new UnauthorizedException('Device not registered or inactive');
      }

      // Check if device is authorized
      if (!device.isAuthorized) {
        await this.logUnauthorizedDevice(user.id, deviceId, 'DEVICE_NOT_AUTHORIZED', {
          platform,
          userAgent,
          ipAddress: request.ip,
          deviceName: device.deviceName,
        });

        throw new UnauthorizedException('Device not authorized for access');
      }

      // Check if device matches platform
      if (device.platform !== platform) {
        await this.logUnauthorizedDevice(user.id, deviceId, 'PLATFORM_MISMATCH', {
          expectedPlatform: device.platform,
          actualPlatform: platform,
          userAgent,
          ipAddress: request.ip,
          deviceName: device.deviceName,
        });

        throw new UnauthorizedException('Device platform mismatch');
      }

      // Update device last seen timestamp
      await this.prisma.userDevice.update({
        where: { id: device.id },
        data: { lastSeenAt: new Date() },
      });

      // Add device context to request
      request.device = device;
      request.deviceId = deviceId;
      request.platform = platform;

      this.logger.debug(`Device authorization successful for user ${user.id}, device ${deviceId}`);

      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException || error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error(`Device authorization error: ${error.message}`, error.stack);

      await this.logUnauthorizedDevice(user.id, deviceId, 'AUTHORIZATION_ERROR', {
        platform,
        userAgent,
        ipAddress: request.ip,
        error: error.message,
      });

      throw new UnauthorizedException('Device authorization failed');
    }
  }

  private async logUnauthorizedDevice(
    userId: string,
    deviceId: string,
    reason: string,
    context: {
      platform?: string;
      userAgent?: string;
      ipAddress?: string;
      deviceName?: string;
      expectedPlatform?: string;
      actualPlatform?: string;
      error?: string;
    },
  ): Promise<void> {
    try {
      const severity = reason === 'DEVICE_NOT_AUTHORIZED' 
        ? SecuritySeverity.HIGH 
        : SecuritySeverity.MEDIUM;

      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.UNAUTHORIZED_ACCESS,
        severity,
        description: `Device authorization failed: ${reason}`,
        deviceId,
        platform: context.platform as any,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          reason,
          deviceId,
          ...context,
        },
      });
    } catch (logError) {
      this.logger.error(`Failed to log unauthorized device access: ${logError.message}`);
    }
  }
}