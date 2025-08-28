import { Injectable, Logger, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { SessionService } from './session.service';
import { TokenService, TokenPayload } from './token.service';
import { SecurityEventService } from './security-event.service';
import { PlatformType, SecurityEventType, SecuritySeverity } from '@prisma/client';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

export interface MobileAuthResponse {
  accessToken: string;
  refreshToken: string;
  offlineToken: string;
  deviceBinding: string;
  expiresAt: Date;
  offlineExpiresAt: Date;
  user: any;
  session: any;
  deviceTrusted: boolean;
}

export interface DeviceRegistrationData {
  deviceId: string;
  fingerprint: string;
  platform: string;
  osVersion: string;
  appVersion: string;
  buildNumber?: string;
  model?: string;
  brand?: string;
  deviceName: string;
}

export interface OfflineTokenData {
  token: string;
  userId: string;
  expiresAt: Date;
  permissions: string[];
}

@Injectable()
export class MobileAuthService {
  private readonly logger = new Logger(MobileAuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private sessionService: SessionService,
    private tokenService: TokenService,
    private securityEventService: SecurityEventService,
  ) {}

  /**
   * Mobile-specific login with device binding
   */
  async mobileLogin(
    user: any,
    loginContext: {
      deviceId?: string;
      deviceFingerprint?: string;
      biometricHash?: string;
      rememberDevice?: boolean;
      platform?: string;
      userAgent?: string;
      ipAddress?: string;
    }
  ): Promise<MobileAuthResponse> {
    try {
      if (!loginContext.deviceId || !loginContext.deviceFingerprint) {
        throw new BadRequestException('Device ID and fingerprint are required for mobile login');
      }

      // Create or update device registration
      const deviceRegistration = await this.registerOrUpdateDevice(user.id, {
        deviceId: loginContext.deviceId,
        fingerprint: loginContext.deviceFingerprint,
        platform: loginContext.platform || 'unknown',
        osVersion: 'unknown',
        appVersion: 'unknown',
        buildNumber: 'unknown',
        model: 'unknown',
        brand: 'unknown',
        deviceName: 'Mobile Device',
      });

      // Create session
      const session = await this.sessionService.createSession({
        userId: user.id,
        deviceId: loginContext.deviceId,
        platform: (loginContext.platform?.toUpperCase() as any) || 'MOBILE',
        userAgent: loginContext.userAgent,
        ipAddress: loginContext.ipAddress,
      });

      // Generate tokens
      const tokenPayload: TokenPayload = {
        sub: user.id,
        username: user.username,
        role: user.role,
        companyId: user.companyId,
        sessionId: session.id,
      };

      const accessToken = await this.tokenService.generateAccessToken(tokenPayload);
      const refreshToken = await this.generateMobileRefreshToken(user.id, loginContext.deviceId, session.id);
      
      // Generate offline token for offline-first functionality
      const offlineToken = await this.generateOfflineToken(user.id, loginContext.deviceId, loginContext.deviceFingerprint);

      // Generate device binding token
      const deviceBinding = await this.generateDeviceBinding(user.id, loginContext.deviceId, loginContext.deviceFingerprint);

      // Log security event
      await this.securityEventService.logEvent({
        userId: user.id,
        eventType: 'LOGIN_SUCCESS',
        severity: 'LOW',
        description: 'Mobile login successful',
        metadata: {
          deviceId: loginContext.deviceId,
          platform: loginContext.platform,
          method: 'mobile_password',
        },
        ipAddress: loginContext.ipAddress,
        userAgent: loginContext.userAgent,
      });

      return {
        accessToken,
        refreshToken,
        offlineToken: offlineToken.token,
        deviceBinding,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        offlineExpiresAt: offlineToken.expiresAt,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          companyId: user.companyId,
        },
        session: {
          sessionId: session.id,
          deviceId: loginContext.deviceId,
          createdAt: session.createdAt,
        },
        deviceTrusted: deviceRegistration.isTrusted,
      };
    } catch (error) {
      this.logger.error('Mobile login failed:', error);
      throw error;
    }
  }

  /**
   * Register or update device
   */
  async registerOrUpdateDevice(userId: string, deviceData: DeviceRegistrationData): Promise<any> {
    try {
      const existingDevice = await this.prisma.userDevice.findUnique({
        where: {
          deviceId: deviceData.deviceId,
        },
      });

      const deviceInfo = {
        deviceId: deviceData.deviceId,
        deviceFingerprint: deviceData.fingerprint,
        platform: deviceData.platform.toUpperCase() as any,
        osVersion: deviceData.osVersion || 'unknown',
        appVersion: deviceData.appVersion || 'unknown',
        deviceModel: deviceData.model || null,
        deviceName: deviceData.deviceName || 'Unknown Device',
        userId,
        isActive: true,
        isTrusted: existingDevice?.isTrusted || false,
        lastSeenAt: new Date(),
        registeredAt: existingDevice?.registeredAt || new Date(),
      };

      const result = await this.prisma.userDevice.upsert({
        where: {
          deviceId: deviceData.deviceId,
        },
        create: deviceInfo,
        update: {
          deviceFingerprint: deviceInfo.deviceFingerprint,
          platform: deviceInfo.platform,
          osVersion: deviceInfo.osVersion,
          appVersion: deviceInfo.appVersion,
          deviceModel: deviceInfo.deviceModel,
          deviceName: deviceInfo.deviceName,
          lastSeenAt: deviceInfo.lastSeenAt,
          isActive: true,
        },
      });

      this.logger.log(`Device registered/updated: ${deviceData.deviceId} for user ${userId}`);
      return {
        deviceId: result.deviceId,
        fingerprint: result.deviceFingerprint,
        platform: result.platform,
        osVersion: result.osVersion || 'unknown',
        appVersion: result.appVersion || 'unknown',
        buildNumber: '',
        model: result.deviceModel || 'unknown',
        brand: '',
        deviceName: result.deviceName,
        userId: result.userId,
        isActive: result.isActive,
        isTrusted: result.isTrusted,
        lastSeen: result.lastSeenAt,
        registeredAt: result.registeredAt,
      };
    } catch (error) {
      this.logger.error('Device registration failed:', error);
      throw new Error('Device registration failed');
    }
  }

  /**
   * Generate mobile-specific refresh token
   */
  async generateMobileRefreshToken(userId: string, deviceId: string, sessionId: string): Promise<string> {
    try {
      const payload = {
        sub: userId,
        deviceId,
        sessionId,
        type: 'mobile_refresh',
        iat: Math.floor(Date.now() / 1000),
      };

      return await this.jwtService.signAsync(payload, {
        secret: this.configService.get('jwt.refreshSecret'),
        expiresIn: '7d',
      });
    } catch (error) {
      this.logger.error('Mobile refresh token generation failed:', error);
      throw error;
    }
  }

  /**
   * Generate offline token for offline-first functionality
   */
  async generateOfflineToken(userId: string, deviceId: string, deviceFingerprint: string): Promise<OfflineTokenData> {
    try {
      // Get user permissions for offline token
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { company: true },
      });

      if (!user) {
        throw new Error('User not found');
      }

      const permissions = this.getUserPermissions(user.role);
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

      const offlinePayload = {
        sub: userId,
        deviceId,
        deviceFingerprint,
        permissions,
        role: user.role,
        companyId: user.companyId,
        type: 'offline',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(expiresAt.getTime() / 1000),
      };

      const token = await this.jwtService.signAsync(offlinePayload, {
        secret: this.configService.get('jwt.offlineSecret') || this.configService.get('jwt.secret'),
        expiresIn: '30d',
      });

      // Store offline token hash in OfflineAuth model
      await this.prisma.offlineAuth.upsert({
        where: { userId },
        create: {
          userId,
          offlineTokenHash: await bcrypt.hash(token, 10),
          offlineEnabled: true,
          offlineExpiresAt: expiresAt,
          lastSyncAt: new Date(),
        },
        update: {
          offlineTokenHash: await bcrypt.hash(token, 10),
          offlineEnabled: true,
          offlineExpiresAt: expiresAt,
          lastSyncAt: new Date(),
        },
      });

      return {
        token,
        userId,
        expiresAt,
        permissions,
      };
    } catch (error) {
      this.logger.error('Offline token generation failed:', error);
      throw error;
    }
  }

  /**
   * Validate offline token
   */
  async validateOfflineToken(
    offlineToken: string,
    deviceId: string,
    deviceFingerprint: string
  ): Promise<{ valid: boolean; payload?: any; reason?: string }> {
    try {
      // Verify JWT signature and expiry
      const payload = await this.jwtService.verifyAsync(offlineToken, {
        secret: this.configService.get('jwt.offlineSecret') || this.configService.get('jwt.secret'),
      });

      // Validate device binding
      if (payload.deviceId !== deviceId || payload.deviceFingerprint !== deviceFingerprint) {
        return { valid: false, reason: 'Device binding validation failed' };
      }

      // Check if offline auth exists and is active
      const offlineAuth = await this.prisma.offlineAuth.findUnique({
        where: {
          userId: payload.sub,
        },
      });

      if (!offlineAuth || !offlineAuth.offlineEnabled || !offlineAuth.offlineExpiresAt) {
        return { valid: false, reason: 'Offline authentication not enabled or expired' };
      }

      if (offlineAuth.offlineExpiresAt <= new Date()) {
        return { valid: false, reason: 'Offline token expired' };
      }

      // Verify token hash
      if (!offlineAuth.offlineTokenHash) {
        return { valid: false, reason: 'No offline token hash stored' };
      }
      
      const isValidHash = await bcrypt.compare(offlineToken, offlineAuth.offlineTokenHash);
      if (!isValidHash) {
        return { valid: false, reason: 'Token hash validation failed' };
      }

      return { valid: true, payload };
    } catch (error) {
      this.logger.warn('Offline token validation failed:', error);
      return { valid: false, reason: 'Token validation error' };
    }
  }

  /**
   * Generate device binding token
   */
  async generateDeviceBinding(userId: string, deviceId: string, deviceFingerprint: string): Promise<string> {
    try {
      const bindingData = {
        userId,
        deviceId,
        deviceFingerprint,
        timestamp: Date.now(),
      };

      const bindingString = JSON.stringify(bindingData);
      const hash = crypto.createHash('sha256').update(bindingString).digest('hex');
      
      return hash;
    } catch (error) {
      this.logger.error('Device binding generation failed:', error);
      throw error;
    }
  }

  /**
   * Refresh mobile tokens
   */
  async refreshMobileTokens(
    refreshToken: string,
    deviceId: string,
    deviceFingerprint: string
  ): Promise<Omit<MobileAuthResponse, 'user'>> {
    try {
      // Verify refresh token
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.get('jwt.refreshSecret'),
      });

      if (payload.deviceId !== deviceId || payload.type !== 'mobile_refresh') {
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Validate device
      const userDevice = await this.prisma.userDevice.findFirst({
        where: {
          deviceId,
          userId: payload.sub,
        },
      });

      if (!userDevice || userDevice.deviceFingerprint !== deviceFingerprint) {
        throw new UnauthorizedException('Device validation failed');
      }

      // Get user for new tokens
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      // Generate new tokens
      const tokenPayload: TokenPayload = {
        sub: user.id,
        username: user.username,
        role: user.role,
        companyId: user.companyId,
        sessionId: payload.sessionId,
      };

      const accessToken = await this.tokenService.generateAccessToken(tokenPayload);
      const newRefreshToken = await this.generateMobileRefreshToken(user.id, deviceId, payload.sessionId);
      const offlineToken = await this.generateOfflineToken(user.id, deviceId, deviceFingerprint);
      const deviceBinding = await this.generateDeviceBinding(user.id, deviceId, deviceFingerprint);

      // Update device last seen
      await this.prisma.userDevice.update({
        where: {
          deviceId,
        },
        data: { lastSeenAt: new Date() },
      });

      return {
        accessToken,
        refreshToken: newRefreshToken,
        offlineToken: offlineToken.token,
        deviceBinding,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        offlineExpiresAt: offlineToken.expiresAt,
        session: { sessionId: payload.sessionId },
        deviceTrusted: userDevice.isTrusted,
      };
    } catch (error) {
      this.logger.error('Mobile token refresh failed:', error);
      throw new UnauthorizedException('Token refresh failed');
    }
  }

  /**
   * Revoke device access
   */
  async revokeDevice(userId: string, deviceId: string): Promise<void> {
    try {
      // Deactivate device
      await this.prisma.userDevice.updateMany({
        where: {
          deviceId,
          userId,
        },
        data: { isActive: false },
      });

      // Deactivate offline authentication
      await this.prisma.offlineAuth.updateMany({
        where: {
          userId,
        },
        data: { 
          offlineEnabled: false,
          offlineTokenHash: null,
        },
      });

      // Invalidate sessions
      await this.sessionService.terminateDeviceSessions(userId, deviceId);

      this.logger.log(`Device access revoked: ${deviceId} for user ${userId}`);
    } catch (error) {
      this.logger.error('Device revocation failed:', error);
      throw error;
    }
  }

  /**
   * Get user permissions based on role
   */
  private getUserPermissions(role: string): string[] {
    const permissionMap: Record<string, string[]> = {
      SUPER_ADMIN: ['*'],
      COMPANY_ADMIN: ['company.*'],
      AREA_MANAGER: ['estate.read', 'estate.approve', 'harvest.read', 'harvest.approve'],
      MANAGER: ['harvest.read', 'harvest.approve', 'gate.read'],
      ASISTEN: ['harvest.read', 'harvest.approve'],
      MANDOR: ['harvest.create', 'harvest.read'],
      SATPAM: ['gate.create', 'gate.read'],
    };

    return permissionMap[role] || ['basic'];
  }

  /**
   * Trust device (for reduced security checks)
   */
  async trustDevice(userId: string, deviceId: string): Promise<void> {
    try {
      await this.prisma.userDevice.updateMany({
        where: {
          deviceId,
          userId,
        },
        data: { isTrusted: true },
      });

      this.logger.log(`Device trusted: ${deviceId} for user ${userId}`);
    } catch (error) {
      this.logger.error('Device trust failed:', error);
      throw error;
    }
  }
}