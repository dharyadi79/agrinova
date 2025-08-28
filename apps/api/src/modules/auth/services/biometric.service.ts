import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { SecurityEventService } from './security-event.service';
import {
  BiometricAuth,
  SecurityEventType,
  SecuritySeverity,
} from '@prisma/client';
import * as crypto from 'crypto';

export interface BiometricSetupDto {
  biometricType: 'fingerprint' | 'face_id' | 'voice';
  templateData: string; // Base64 encoded biometric template
  deviceModel?: string;
  osVersion?: string;
}

export interface BiometricVerifyDto {
  biometricType: 'fingerprint' | 'face_id' | 'voice';
  templateData: string;
  challengeResponse?: string;
}

export interface BiometricStatus {
  fingerprintEnabled: boolean;
  faceIdEnabled: boolean;
  voiceEnabled: boolean;
  lastUsed?: Date;
  failedAttempts: number;
  isLocked: boolean;
}

@Injectable()
export class BiometricService {
  private readonly logger = new Logger(BiometricService.name);
  private readonly maxFailedAttempts: number;
  private readonly lockDurationMinutes: number;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private securityEventService: SecurityEventService,
  ) {
    this.maxFailedAttempts = this.configService.get<number>('auth.biometric.maxFailedAttempts', 5);
    this.lockDurationMinutes = this.configService.get<number>('auth.biometric.lockDurationMinutes', 15);
  }

  async setupBiometric(
    userId: string,
    deviceId: string,
    setupDto: BiometricSetupDto,
  ): Promise<{ success: boolean; challenge?: string }> {
    try {
      // Verify device exists and is authorized
      const device = await this.prisma.userDevice.findFirst({
        where: {
          userId,
          deviceId,
          isActive: true,
          isAuthorized: true,
        },
      });

      if (!device) {
        throw new BadRequestException('Device not found or not authorized');
      }

      // Generate secure hash of biometric template
      const templateHash = this.hashBiometricTemplate(setupDto.templateData, userId, deviceId);

      // Create or update biometric auth record
      const biometricAuth = await this.prisma.biometricAuth.upsert({
        where: {
          userId_deviceId: {
            userId,
            deviceId: device.id,
          },
        },
        create: {
          userId,
          deviceId: device.id,
          fingerprintEnabled: setupDto.biometricType === 'fingerprint',
          faceIdEnabled: setupDto.biometricType === 'face_id',
          voiceEnabled: setupDto.biometricType === 'voice',
          fingerprintHash: setupDto.biometricType === 'fingerprint' ? templateHash : null,
          faceTemplateHash: setupDto.biometricType === 'face_id' ? templateHash : null,
          voiceTemplateHash: setupDto.biometricType === 'voice' ? templateHash : null,
          isActive: true,
          enabledAt: new Date(),
          failedAttempts: 0,
        },
        update: {
          fingerprintEnabled: setupDto.biometricType === 'fingerprint',
          faceIdEnabled: setupDto.biometricType === 'face_id',
          voiceEnabled: setupDto.biometricType === 'voice',
          fingerprintHash: setupDto.biometricType === 'fingerprint' ? templateHash : undefined,
          faceTemplateHash: setupDto.biometricType === 'face_id' ? templateHash : undefined,
          voiceTemplateHash: setupDto.biometricType === 'voice' ? templateHash : undefined,
          isActive: true,
          enabledAt: new Date(),
          failedAttempts: 0,
          updatedAt: new Date(),
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.BIOMETRIC_ENABLED,
        severity: SecuritySeverity.MEDIUM,
        description: `Biometric authentication enabled: ${setupDto.biometricType}`,
        deviceId,
        metadata: {
          biometricType: setupDto.biometricType,
          deviceModel: setupDto.deviceModel,
          osVersion: setupDto.osVersion,
        },
      });

      this.logger.debug(`Biometric auth setup completed for user ${userId}, device ${deviceId}`);

      return { success: true };
    } catch (error) {
      this.logger.error(`Biometric setup failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async verifyBiometric(
    userId: string,
    deviceId: string,
    verifyDto: BiometricVerifyDto,
  ): Promise<{ success: boolean; lockRemaining?: number }> {
    try {
      // Get device record
      const device = await this.prisma.userDevice.findFirst({
        where: {
          userId,
          deviceId,
          isActive: true,
        },
      });

      if (!device) {
        throw new BadRequestException('Device not found');
      }

      // Get biometric auth record
      const biometricAuth = await this.prisma.biometricAuth.findUnique({
        where: {
          userId_deviceId: {
            userId,
            deviceId: device.id,
          },
        },
      });

      if (!biometricAuth || !biometricAuth.isActive) {
        throw new BadRequestException('Biometric authentication not enabled for this device');
      }

      // Check if biometric auth is locked due to too many failed attempts
      const lockRemaining = this.checkBiometricLock(biometricAuth);
      if (lockRemaining > 0) {
        await this.securityEventService.logEvent({
          userId,
          eventType: SecurityEventType.BIOMETRIC_DISABLED,
          severity: SecuritySeverity.HIGH,
          description: 'Biometric authentication attempt while locked',
          deviceId,
          metadata: {
            biometricType: verifyDto.biometricType,
            lockRemainingMinutes: lockRemaining,
            failedAttempts: biometricAuth.failedAttempts,
          },
        });

        throw new UnauthorizedException(`Biometric authentication locked for ${lockRemaining} minutes`);
      }

      // Verify biometric template
      const isValid = await this.verifyBiometricTemplate(
        biometricAuth,
        verifyDto.biometricType,
        verifyDto.templateData,
        userId,
        deviceId,
      );

      if (!isValid) {
        await this.handleFailedBiometricAttempt(userId, device.id, verifyDto.biometricType);
        
        const updatedAuth = await this.prisma.biometricAuth.findUnique({
          where: {
            userId_deviceId: {
              userId,
              deviceId: device.id,
            },
          },
        });

        const newLockRemaining = updatedAuth ? this.checkBiometricLock(updatedAuth) : 0;
        
        return { 
          success: false, 
          lockRemaining: newLockRemaining > 0 ? newLockRemaining : undefined 
        };
      }

      // Reset failed attempts on successful verification
      await this.prisma.biometricAuth.update({
        where: {
          userId_deviceId: {
            userId,
            deviceId: device.id,
          },
        },
        data: {
          failedAttempts: 0,
          lastUsedAt: new Date(),
        },
      });

      // Log successful verification
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.LOGIN_SUCCESS,
        severity: SecuritySeverity.LOW,
        description: `Biometric authentication successful: ${verifyDto.biometricType}`,
        deviceId,
        metadata: {
          biometricType: verifyDto.biometricType,
          authMethod: 'biometric',
        },
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Biometric verification failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async disableBiometric(
    userId: string,
    deviceId: string,
  ): Promise<{ success: boolean }> {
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

      await this.prisma.biometricAuth.updateMany({
        where: {
          userId,
          deviceId: device.id,
        },
        data: {
          isActive: false,
          fingerprintEnabled: false,
          faceIdEnabled: false,
          voiceEnabled: false,
          fingerprintHash: null,
          faceTemplateHash: null,
          voiceTemplateHash: null,
          updatedAt: new Date(),
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.BIOMETRIC_DISABLED,
        severity: SecuritySeverity.MEDIUM,
        description: 'Biometric authentication disabled',
        deviceId,
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Disable biometric failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getBiometricStatus(
    userId: string,
    deviceId: string,
  ): Promise<BiometricStatus | null> {
    try {
      const device = await this.prisma.userDevice.findFirst({
        where: {
          userId,
          deviceId,
        },
      });

      if (!device) {
        return null;
      }

      const biometricAuth = await this.prisma.biometricAuth.findUnique({
        where: {
          userId_deviceId: {
            userId,
            deviceId: device.id,
          },
        },
      });

      if (!biometricAuth) {
        return {
          fingerprintEnabled: false,
          faceIdEnabled: false,
          voiceEnabled: false,
          failedAttempts: 0,
          isLocked: false,
        };
      }

      const lockRemaining = this.checkBiometricLock(biometricAuth);

      return {
        fingerprintEnabled: biometricAuth.fingerprintEnabled && biometricAuth.isActive,
        faceIdEnabled: biometricAuth.faceIdEnabled && biometricAuth.isActive,
        voiceEnabled: biometricAuth.voiceEnabled && biometricAuth.isActive,
        lastUsed: biometricAuth.lastUsedAt || undefined,
        failedAttempts: biometricAuth.failedAttempts,
        isLocked: lockRemaining > 0,
      };
    } catch (error) {
      this.logger.error(`Get biometric status failed: ${error.message}`, error.stack);
      return null;
    }
  }

  async resetBiometricLock(
    userId: string,
    deviceId: string,
  ): Promise<{ success: boolean }> {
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

      await this.prisma.biometricAuth.updateMany({
        where: {
          userId,
          deviceId: device.id,
        },
        data: {
          failedAttempts: 0,
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.BIOMETRIC_ENABLED,
        severity: SecuritySeverity.MEDIUM,
        description: 'Biometric authentication lock reset',
        deviceId,
        metadata: {
          action: 'lock_reset',
        },
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Reset biometric lock failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getUserBiometricDevices(userId: string): Promise<Array<{
    deviceId: string;
    deviceName: string;
    platform: string;
    status: BiometricStatus;
  }>> {
    try {
      const devices = await this.prisma.userDevice.findMany({
        where: {
          userId,
          isActive: true,
        },
        include: {
          biometricAuth: true,
        },
      });

      return devices
        .filter(device => device.biometricAuth.length > 0)
        .map(device => {
          const biometricAuth = device.biometricAuth[0];
          const lockRemaining = this.checkBiometricLock(biometricAuth);

          return {
            deviceId: device.deviceId,
            deviceName: device.deviceName,
            platform: device.platform,
            status: {
              fingerprintEnabled: biometricAuth.fingerprintEnabled && biometricAuth.isActive,
              faceIdEnabled: biometricAuth.faceIdEnabled && biometricAuth.isActive,
              voiceEnabled: biometricAuth.voiceEnabled && biometricAuth.isActive,
              lastUsed: biometricAuth.lastUsedAt || undefined,
              failedAttempts: biometricAuth.failedAttempts,
              isLocked: lockRemaining > 0,
            },
          };
        });
    } catch (error) {
      this.logger.error(`Get user biometric devices failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  private hashBiometricTemplate(templateData: string, userId: string, deviceId: string): string {
    // Add user and device ID to prevent template reuse across users/devices
    const data = `${templateData}:${userId}:${deviceId}`;
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  private async verifyBiometricTemplate(
    biometricAuth: BiometricAuth,
    biometricType: string,
    templateData: string,
    userId: string,
    deviceId: string,
  ): Promise<boolean> {
    const templateHash = this.hashBiometricTemplate(templateData, userId, deviceId);

    switch (biometricType) {
      case 'fingerprint':
        return biometricAuth.fingerprintEnabled && biometricAuth.fingerprintHash === templateHash;
      case 'face_id':
        return biometricAuth.faceIdEnabled && biometricAuth.faceTemplateHash === templateHash;
      case 'voice':
        return biometricAuth.voiceEnabled && biometricAuth.voiceTemplateHash === templateHash;
      default:
        return false;
    }
  }

  private checkBiometricLock(biometricAuth: BiometricAuth): number {
    if (biometricAuth.failedAttempts < this.maxFailedAttempts) {
      return 0;
    }

    // Calculate lock duration based on failed attempts
    const lockDuration = this.lockDurationMinutes * Math.pow(2, biometricAuth.failedAttempts - this.maxFailedAttempts);
    const lockUntil = new Date(biometricAuth.updatedAt.getTime() + lockDuration * 60 * 1000);
    const now = new Date();

    if (now < lockUntil) {
      return Math.ceil((lockUntil.getTime() - now.getTime()) / (60 * 1000));
    }

    return 0;
  }

  private async handleFailedBiometricAttempt(
    userId: string,
    deviceId: string,
    biometricType: string,
  ): Promise<void> {
    try {
      const updatedAuth = await this.prisma.biometricAuth.update({
        where: {
          userId_deviceId: {
            userId,
            deviceId,
          },
        },
        data: {
          failedAttempts: {
            increment: 1,
          },
          updatedAt: new Date(),
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.LOGIN_FAILURE,
        severity: updatedAuth.failedAttempts >= this.maxFailedAttempts 
          ? SecuritySeverity.HIGH 
          : SecuritySeverity.MEDIUM,
        description: `Biometric authentication failed: ${biometricType} (${updatedAuth.failedAttempts}/${this.maxFailedAttempts})`,
        deviceId: (await this.prisma.userDevice.findUnique({ where: { id: deviceId } }))?.deviceId,
        metadata: {
          biometricType,
          failedAttempts: updatedAuth.failedAttempts,
          maxAttempts: this.maxFailedAttempts,
          willLock: updatedAuth.failedAttempts >= this.maxFailedAttempts,
        },
      });

      if (updatedAuth.failedAttempts >= this.maxFailedAttempts) {
        this.logger.warn(`Biometric authentication locked for user ${userId} on device ${deviceId} after ${updatedAuth.failedAttempts} failed attempts`);
      }
    } catch (error) {
      this.logger.error(`Handle failed biometric attempt error: ${error.message}`, error.stack);
    }
  }
}