import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { SecurityEventService } from './security-event.service';
import {
  UserDevice,
  PlatformType,
  DeviceAuthorizationStatus,
  SecurityEventType,
  SecuritySeverity,
} from '@prisma/client';
import * as crypto from 'crypto';

export interface RegisterDeviceData {
  deviceId: string;
  platform: PlatformType;
  deviceName: string;
  deviceModel?: string;
  osVersion?: string;
  appVersion?: string;
  userAgent?: string;
  fcmToken?: string;
}

export interface DeviceInfo extends UserDevice {
  requiresAuthorization: boolean;
  authorizationStatus?: DeviceAuthorizationStatus;
  lastSeen?: string;
  sessionCount?: number;
}

export interface DeviceAuthorization {
  id: string;
  deviceId: string;
  userId: string;
  status: DeviceAuthorizationStatus;
  requestedAt: Date;
  expiresAt: Date;
  authToken: string;
  deviceInfo: any;
}

@Injectable()
export class DeviceService {
  private readonly logger = new Logger(DeviceService.name);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private securityEventService: SecurityEventService,
  ) {}

  async registerDevice(
    userId: string,
    deviceData: RegisterDeviceData,
  ): Promise<DeviceInfo> {
    try {
      // Check if device already exists
      let device = await this.prisma.userDevice.findFirst({
        where: {
          userId,
          deviceId: deviceData.deviceId,
        },
      });

      if (device) {
        // Update existing device
        device = await this.updateDevice(device.id, {
          deviceName: deviceData.deviceName,
          deviceModel: deviceData.deviceModel,
          osVersion: deviceData.osVersion,
          appVersion: deviceData.appVersion,
          fcmToken: deviceData.fcmToken,
          lastSeenAt: new Date(),
        });

        this.logger.debug(`Updated existing device: ${deviceData.deviceId} for user ${userId}`);
      } else {
        // Create new device
        const deviceFingerprint = this.generateDeviceFingerprint(deviceData);
        const requiresAuthorization = this.requiresAuthorization(deviceData.platform);

        device = await this.prisma.userDevice.create({
          data: {
            userId,
            deviceId: deviceData.deviceId,
            platform: deviceData.platform,
            deviceName: deviceData.deviceName,
            deviceModel: deviceData.deviceModel,
            osVersion: deviceData.osVersion,
            appVersion: deviceData.appVersion,
            deviceFingerprint,
            fcmToken: deviceData.fcmToken,
            isAuthorized: !requiresAuthorization, // Auto-approve if no authorization required
            isPrimary: await this.shouldSetAsPrimary(userId),
          },
        });

        // Create authorization request if required
        if (requiresAuthorization) {
          await this.createDeviceAuthorizationRequest(device.id, userId, deviceData);
        }

        // Log security event
        await this.securityEventService.logEvent({
          userId,
          eventType: SecurityEventType.DEVICE_REGISTERED,
          severity: SecuritySeverity.MEDIUM,
          description: `New device registered: ${deviceData.deviceName}`,
          deviceId: deviceData.deviceId,
          platform: deviceData.platform,
          metadata: {
            deviceModel: deviceData.deviceModel,
            osVersion: deviceData.osVersion,
            requiresAuthorization,
          },
        });

        // Log device authorization requirement (Redis pub/sub removed)
        if (requiresAuthorization) {
          this.logger.log(`Device authorization required: ${deviceData.deviceName} for user ${userId}`);
        }

        this.logger.debug(`Registered new device: ${deviceData.deviceId} for user ${userId}`);
      }

      return this.addDeviceInfo(device);
    } catch (error) {
      this.logger.error(`Register device failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getUserDevices(userId: string): Promise<DeviceInfo[]> {
    try {
      const devices = await this.prisma.userDevice.findMany({
        where: { userId },
        include: {
          deviceAuthorizations: {
            where: {
              status: {
                in: [DeviceAuthorizationStatus.PENDING, DeviceAuthorizationStatus.APPROVED],
              },
              expiresAt: {
                gt: new Date(),
              },
            },
            orderBy: { requestedAt: 'desc' },
            take: 1,
          },
          sessions: {
            where: {
              isActive: true,
              expiresAt: {
                gt: new Date(),
              },
            },
            select: { id: true },
          },
        },
        orderBy: { registeredAt: 'desc' },
      });

      return devices.map(device => ({
        ...this.addDeviceInfo(device),
        sessionCount: device.sessions.length,
        authorizationStatus: device.deviceAuthorizations[0]?.status,
      }));
    } catch (error) {
      this.logger.error(`Get user devices failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getDeviceById(deviceId: string): Promise<DeviceInfo | null> {
    try {
      const device = await this.prisma.userDevice.findFirst({
        where: { deviceId },
        include: {
          deviceAuthorizations: {
            where: {
              expiresAt: { gt: new Date() },
            },
            orderBy: { requestedAt: 'desc' },
            take: 1,
          },
        },
      });

      if (!device) {
        return null;
      }

      return {
        ...this.addDeviceInfo(device),
        authorizationStatus: device.deviceAuthorizations[0]?.status,
      };
    } catch (error) {
      this.logger.error(`Get device by ID failed: ${error.message}`, error.stack);
      return null;
    }
  }

  async authorizeDevice(deviceId: string, authorizedBy: string): Promise<DeviceInfo> {
    try {
      const device = await this.prisma.userDevice.findFirst({
        where: { deviceId },
      });

      if (!device) {
        throw new NotFoundException('Device not found');
      }

      if (device.isAuthorized) {
        throw new BadRequestException('Device is already authorized');
      }

      // Update device authorization status
      const updatedDevice = await this.prisma.userDevice.update({
        where: { id: device.id },
        data: {
          isAuthorized: true,
          authorizedAt: new Date(),
        },
      });

      // Update pending authorization request
      await this.prisma.deviceAuthorization.updateMany({
        where: {
          deviceId: device.id,
          status: DeviceAuthorizationStatus.PENDING,
        },
        data: {
          status: DeviceAuthorizationStatus.APPROVED,
          approvedAt: new Date(),
          approvedBy: authorizedBy,
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId: device.userId,
        eventType: SecurityEventType.DEVICE_AUTHORIZED,
        severity: SecuritySeverity.MEDIUM,
        description: `Device authorized: ${device.deviceName}`,
        deviceId: device.deviceId,
        platform: device.platform,
        metadata: {
          authorizedBy,
        },
      });

      // Log device authorization (Redis pub/sub removed)
      this.logger.log(`Device authorized: ${device.deviceName} by ${authorizedBy}`);

      this.logger.debug(`Device authorized: ${deviceId} by ${authorizedBy}`);

      return this.addDeviceInfo(updatedDevice);
    } catch (error) {
      this.logger.error(`Authorize device failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async revokeDevice(userId: string, deviceId: string): Promise<{ success: boolean }> {
    try {
      const device = await this.prisma.userDevice.findFirst({
        where: {
          userId,
          deviceId,
        },
      });

      if (!device) {
        throw new NotFoundException('Device not found');
      }

      // Revoke device access
      await this.prisma.userDevice.update({
        where: { id: device.id },
        data: {
          isActive: false,
          isAuthorized: false,
          revokedAt: new Date(),
          revokedReason: 'USER_REVOKED',
        },
      });

      // Terminate active sessions for this device
      await this.prisma.userSession.updateMany({
        where: {
          userId,
          deviceId: device.deviceId,
          isActive: true,
        },
        data: {
          isActive: false,
          terminatedAt: new Date(),
          terminationReason: 'DEVICE_REVOKED',
        },
      });

      // Revoke pending authorization requests
      await this.prisma.deviceAuthorization.updateMany({
        where: {
          deviceId: device.id,
          status: DeviceAuthorizationStatus.PENDING,
        },
        data: {
          status: DeviceAuthorizationStatus.REJECTED,
          rejectedAt: new Date(),
          rejectedBy: userId,
          rejectionReason: 'USER_REVOKED',
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.DEVICE_REVOKED,
        severity: SecuritySeverity.HIGH,
        description: `Device access revoked: ${device.deviceName}`,
        deviceId: device.deviceId,
        platform: device.platform,
      });

      this.logger.debug(`Device revoked: ${deviceId} for user ${userId}`);

      return { success: true };
    } catch (error) {
      this.logger.error(`Revoke device failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async updateDevice(deviceId: string, updateData: Partial<UserDevice>): Promise<UserDevice> {
    try {
      const device = await this.prisma.userDevice.update({
        where: { id: deviceId },
        data: {
          ...updateData,
          updatedAt: new Date(),
        },
      });

      return device;
    } catch (error) {
      this.logger.error(`Update device failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async updateDeviceLastSeen(deviceId: string): Promise<void> {
    try {
      await this.prisma.userDevice.updateMany({
        where: { deviceId },
        data: { lastSeenAt: new Date() },
      });
    } catch (error) {
      this.logger.error(`Update device last seen failed: ${error.message}`, error.stack);
      // Don't throw error as this is not critical
    }
  }

  async setPrimaryDevice(userId: string, deviceId: string): Promise<DeviceInfo> {
    try {
      // Remove primary flag from all user devices
      await this.prisma.userDevice.updateMany({
        where: { userId },
        data: { isPrimary: false },
      });

      // Set the specified device as primary
      const device = await this.prisma.userDevice.updateMany({
        where: {
          userId,
          deviceId,
        },
        data: { isPrimary: true },
      });

      if (device.count === 0) {
        throw new NotFoundException('Device not found');
      }

      const updatedDevice = await this.prisma.userDevice.findFirst({
        where: { userId, deviceId },
      });

      this.logger.debug(`Primary device set: ${deviceId} for user ${userId}`);

      return this.addDeviceInfo(updatedDevice!);
    } catch (error) {
      this.logger.error(`Set primary device failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getPendingAuthorizations(): Promise<DeviceAuthorization[]> {
    try {
      const authorizations = await this.prisma.deviceAuthorization.findMany({
        where: {
          status: DeviceAuthorizationStatus.PENDING,
          expiresAt: {
            gt: new Date(),
          },
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              fullName: true,
              email: true,
            },
          },
          device: {
            select: {
              deviceId: true,
              deviceName: true,
              platform: true,
              deviceModel: true,
              osVersion: true,
            },
          },
        },
        orderBy: { requestedAt: 'desc' },
      });

      return authorizations;
    } catch (error) {
      this.logger.error(`Get pending authorizations failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async cleanupExpiredDevices(): Promise<{ deletedCount: number }> {
    try {
      const retentionDays = this.configService.get<number>('auth.device.retentionDays', 90);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      // Soft delete inactive devices not seen for retention period
      const result = await this.prisma.userDevice.updateMany({
        where: {
          isActive: false,
          lastSeenAt: {
            lt: cutoffDate,
          },
        },
        data: {
          // Mark as deleted rather than actual deletion for audit purposes
          revokedAt: new Date(),
          revokedReason: 'EXPIRED_CLEANUP',
        },
      });

      // Clean up expired authorization requests
      await this.prisma.deviceAuthorization.deleteMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
          status: DeviceAuthorizationStatus.PENDING,
        },
      });

      this.logger.debug(`Cleaned up ${result.count} expired devices`);

      return { deletedCount: result.count };
    } catch (error) {
      this.logger.error(`Cleanup expired devices failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  private async createDeviceAuthorizationRequest(
    deviceId: string,
    userId: string,
    deviceData: RegisterDeviceData,
  ): Promise<void> {
    const authToken = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24); // 24 hours to authorize

    await this.prisma.deviceAuthorization.create({
      data: {
        userId,
        deviceId,
        authToken,
        expiresAt,
        deviceInfo: {
          platform: deviceData.platform,
          deviceName: deviceData.deviceName,
          deviceModel: deviceData.deviceModel,
          osVersion: deviceData.osVersion,
          appVersion: deviceData.appVersion,
        },
      },
    });
  }

  private generateDeviceFingerprint(deviceData: RegisterDeviceData): string {
    const data = [
      deviceData.deviceId,
      deviceData.platform,
      deviceData.deviceModel || '',
      deviceData.osVersion || '',
    ].join('|');

    return crypto.createHash('sha256').update(data).digest('hex');
  }

  private requiresAuthorization(platform: PlatformType): boolean {
    const config = this.configService.get('auth.device');
    
    switch (platform) {
      case PlatformType.MOBILE_ANDROID:
      case PlatformType.MOBILE_IOS:
        return config?.mobile?.requireAuthorization ?? true;
      case PlatformType.WEB:
        return config?.web?.requireAuthorization ?? false;
      case PlatformType.API:
        return config?.api?.requireAuthorization ?? true;
      default:
        return true;
    }
  }

  private async shouldSetAsPrimary(userId: string): Promise<boolean> {
    const existingDevices = await this.prisma.userDevice.count({
      where: { userId },
    });

    return existingDevices === 0; // Set as primary if it's the first device
  }

  private addDeviceInfo(device: UserDevice): DeviceInfo {
    const requiresAuthorization = this.requiresAuthorization(device.platform);
    
    return {
      ...device,
      requiresAuthorization,
      lastSeen: device.lastSeenAt?.toISOString(),
    };
  }
}