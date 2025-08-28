import {
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { SecurityEventService } from '../services/security-event.service';
import {
  User,
  SecurityEventType,
  SecuritySeverity,
} from '@prisma/client';

export interface JwtRefreshPayload {
  sub: string; // user ID
  tokenId: string; // refresh token ID
  sessionId?: string;
  deviceId?: string;
  iat?: number;
  exp?: number;
}

export interface RefreshTokenUser extends Omit<User, 'passwordHash'> {
  tokenId: string;
  sessionId?: string;
  deviceId?: string;
}

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  private readonly logger = new Logger(JwtRefreshStrategy.name);

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private securityEventService: SecurityEventService,
  ) {
    const refreshSecret = configService.get<string>('jwt.refreshSecret');
    const jwtSecret = configService.get<string>('jwt.secret');
    const secretOrKey = refreshSecret || jwtSecret;
    
    if (!secretOrKey) {
      throw new Error('JWT_REFRESH_SECRET or JWT_SECRET environment variable is required but not provided. Please check your .env file.');
    }
    
    super({
      jwtFromRequest: ExtractJwt.fromBodyField('refreshToken'),
      ignoreExpiration: false,
      secretOrKey,
      passReqToCallback: true,
    });
    
    this.logger.log('JWT Refresh Strategy initialized successfully');
  }

  async validate(req: any, payload: JwtRefreshPayload): Promise<RefreshTokenUser> {
    try {
      this.logger.debug(`JWT refresh validation attempt for user: ${payload.sub}`);

      // Extract request context
      const deviceId = req.headers['x-device-id'] || payload.deviceId;
      const platform = req.headers['x-platform'];
      const userAgent = req.headers['user-agent'];
      const ipAddress = req.ip || req.connection?.remoteAddress;

      // Validate payload
      if (!payload.sub || !payload.tokenId) {
        await this.logInvalidRefreshToken(payload.sub, 'INVALID_PAYLOAD', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          payload,
        });
        throw new UnauthorizedException('Invalid refresh token payload');
      }

      // Check if refresh token exists and is valid
      const refreshToken = await this.prisma.refreshToken.findFirst({
        where: {
          id: payload.tokenId,
          userId: payload.sub,
          isActive: true,
          expiresAt: {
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

      if (!refreshToken) {
        await this.logInvalidRefreshToken(payload.sub, 'REFRESH_TOKEN_NOT_FOUND', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          tokenId: payload.tokenId,
        });
        throw new UnauthorizedException('Refresh token not found or expired');
      }

      const user = refreshToken.user;

      // Check if user is active
      if (!user.isActive) {
        await this.logInvalidRefreshToken(payload.sub, 'ACCOUNT_DISABLED', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          username: user.username,
        });
        throw new UnauthorizedException('Account is disabled');
      }

      // Check if company is active
      if (!user.company?.isActive) {
        await this.logInvalidRefreshToken(payload.sub, 'COMPANY_INACTIVE', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          username: user.username,
        });
        throw new UnauthorizedException('Company account is inactive');
      }

      // Check account lock status
      if (user.accountLockedUntil && new Date() < user.accountLockedUntil) {
        const lockRemaining = Math.ceil(
          (user.accountLockedUntil.getTime() - Date.now()) / (1000 * 60)
        );
        
        await this.logInvalidRefreshToken(payload.sub, 'ACCOUNT_LOCKED', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          username: user.username,
          lockRemainingMinutes: lockRemaining,
        });
        
        throw new UnauthorizedException(`Account is locked for ${lockRemaining} minutes`);
      }

      // Validate device consistency if deviceId is provided
      if (deviceId && refreshToken.deviceId && refreshToken.deviceId !== deviceId) {
        await this.logInvalidRefreshToken(payload.sub, 'DEVICE_MISMATCH', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          username: user.username,
          expectedDeviceId: refreshToken.deviceId,
          actualDeviceId: deviceId,
        });
        throw new UnauthorizedException('Device mismatch in refresh token');
      }

      // Validate IP address consistency (warn but don't block)
      if (refreshToken.ipAddress && ipAddress && refreshToken.ipAddress !== ipAddress) {
        await this.securityEventService.logEvent({
          userId: user.id,
          eventType: SecurityEventType.SUSPICIOUS_ACTIVITY,
          severity: SecuritySeverity.MEDIUM,
          description: 'Refresh token used from different IP address',
          ipAddress,
          userAgent,
          deviceId,
          platform: platform as any,
          metadata: {
            tokenId: payload.tokenId,
            originalIpAddress: refreshToken.ipAddress,
            currentIpAddress: ipAddress,
            username: user.username,
          },
        });
      }

      // Update refresh token last used timestamp
      await this.prisma.refreshToken.update({
        where: { id: refreshToken.id },
        data: {
          usedAt: new Date(),
        },
      });

      this.logger.debug(`JWT refresh validation successful for user: ${user.id}`);

      // Log successful refresh token validation
      await this.securityEventService.logEvent({
        userId: user.id,
        eventType: SecurityEventType.LOGIN_SUCCESS,
        severity: SecuritySeverity.LOW,
        description: 'Refresh token validation successful',
        ipAddress,
        userAgent,
        deviceId,
        platform: platform as any,
        metadata: {
          tokenId: payload.tokenId,
          sessionId: payload.sessionId,
          authMethod: 'refresh_token',
          strategy: 'passport-jwt-refresh',
        },
      });

      // Remove sensitive data
      const { passwordHash, ...safeUser } = user;

      return {
        ...safeUser,
        tokenId: payload.tokenId,
        sessionId: payload.sessionId,
        deviceId: refreshToken.deviceId || undefined,
      };
    } catch (error) {
      this.logger.error(`JWT refresh strategy validation failed: ${error.message}`, error.stack);
      
      // If it's not already an UnauthorizedException, wrap it
      if (!(error instanceof UnauthorizedException)) {
        throw new UnauthorizedException('Refresh token validation failed');
      }
      
      throw error;
    }
  }

  private async logInvalidRefreshToken(
    userId: string | null,
    reason: string,
    context: {
      ipAddress?: string;
      userAgent?: string;
      platform?: string;
      deviceId?: string;
      username?: string;
      tokenId?: string;
      sessionId?: string;
      payload?: any;
      [key: string]: any;
    },
  ): Promise<void> {
    try {
      const severity = this.getFailureSeverity(reason);
      
      await this.securityEventService.logEvent({
        userId: userId || undefined,
        eventType: SecurityEventType.LOGIN_FAILURE,
        severity,
        description: `JWT refresh token validation failed: ${reason}`,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        deviceId: context.deviceId,
        platform: context.platform as any,
        metadata: {
          reason,
          authMethod: 'refresh_token',
          strategy: 'passport-jwt-refresh',
          ...context,
        },
      });
    } catch (logError) {
      this.logger.error(`Failed to log JWT refresh validation failure: ${logError.message}`);
    }
  }

  private getFailureSeverity(reason: string): SecuritySeverity {
    const highSeverityReasons = [
      'DEVICE_MISMATCH',
      'ACCOUNT_LOCKED',
      'REFRESH_TOKEN_NOT_FOUND',
    ];

    const mediumSeverityReasons = [
      'ACCOUNT_DISABLED',
      'COMPANY_INACTIVE',
      'INVALID_PAYLOAD',
    ];

    if (highSeverityReasons.includes(reason)) {
      return SecuritySeverity.HIGH;
    } else if (mediumSeverityReasons.includes(reason)) {
      return SecuritySeverity.MEDIUM;
    } else {
      return SecuritySeverity.LOW;
    }
  }
}