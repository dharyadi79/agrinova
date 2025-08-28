import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';
import { AuthService } from '../auth.service';
import { SecurityEventService } from '../services/security-event.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { User, SecurityEventType, SecuritySeverity, PlatformType } from '@prisma/client';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy, 'local') {
  private readonly logger = new Logger(LocalStrategy.name);

  constructor(
    private authService: AuthService,
    private securityEventService: SecurityEventService,
    private prismaService: PrismaService,
  ) {
    super({
      usernameField: 'username', // Can be username, email, or employeeId
      passwordField: 'password',
      passReqToCallback: true, // Pass request object to validate method
    });
  }

  async validate(
    req: any,
    username: string,
    password: string,
  ): Promise<User> {
    try {
      this.logger.debug(`Local authentication attempt for username: ${username}`);

      // Extract additional context from request
      const deviceId = req.headers['x-device-id'];
      const platformHeader = req.headers['x-platform'];
      const userAgent = req.headers['user-agent'];
      const ipAddress = req.ip || req.connection?.remoteAddress;

      // Validate and convert platform
      const validPlatformValues = ['WEB', 'MOBILE_ANDROID', 'MOBILE_IOS', 'API'];
      let platform: PlatformType | undefined;
      
      if (platformHeader && validPlatformValues.includes(platformHeader)) {
        platform = platformHeader as PlatformType;
      } else if (platformHeader) {
        // Invalid platform provided, log warning but don't fail auth
        this.logger.warn(`Invalid platform provided: ${platformHeader}, using undefined`);
        platform = undefined;
      }

      if (!username || !password) {
        await this.logFailedAttempt(null, username, {
          reason: 'MISSING_CREDENTIALS',
          ipAddress,
          userAgent,
          platform,
          deviceId,
        });
        throw new UnauthorizedException('Username and password are required');
      }

      // Validate user credentials
      const user = await this.authService.validateUser(username, password);

      if (!user) {
        await this.logFailedAttempt(null, username, {
          reason: 'INVALID_CREDENTIALS',
          ipAddress,
          userAgent,
          platform,
          deviceId,
        });
        throw new UnauthorizedException('Invalid credentials');
      }

      // Check if user account is active
      if (!user.isActive) {
        await this.logFailedAttempt(user.id, username, {
          reason: 'ACCOUNT_DISABLED',
          ipAddress,
          userAgent,
          platform,
          deviceId,
        });
        throw new UnauthorizedException('Account is disabled');
      }

      // Check if company is active
      // Load company data for validation
      const userWithCompany = await this.prismaService.user.findUnique({
        where: { id: user.id },
        include: { company: true }
      });

      if (!userWithCompany?.company?.isActive) {
        await this.logFailedAttempt(user.id, username, {
          reason: 'COMPANY_INACTIVE',
          ipAddress,
          userAgent,
          platform,
          deviceId,
        });
        throw new UnauthorizedException('Company account is inactive');
      }

      // Check if user must change password
      if (user.mustChangePassword) {
        await this.logFailedAttempt(user.id, username, {
          reason: 'MUST_CHANGE_PASSWORD',
          ipAddress,
          userAgent,
          platform,
          deviceId,
        });
        throw new UnauthorizedException('Password change required');
      }

      // Check if email verification is required
      if (user.email && !user.emailVerified) {
        const requireEmailVerification = process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
        if (requireEmailVerification) {
          await this.logFailedAttempt(user.id, username, {
            reason: 'ACCOUNT_NOT_VERIFIED',
            ipAddress,
            userAgent,
            platform,
            deviceId,
          });
          throw new UnauthorizedException('Email verification required');
        }
      }

      this.logger.debug(`Local authentication successful for user: ${user.id}`);

      // Log successful authentication event (detailed login event will be logged in AuthService.login)
      await this.securityEventService.logEvent({
        userId: user.id,
        eventType: SecurityEventType.LOGIN_SUCCESS,
        severity: SecuritySeverity.LOW,
        description: `Local strategy authentication successful`,
        ipAddress,
        userAgent,
        deviceId,
        platform: platform,
        metadata: {
          username,
          authMethod: 'local',
          strategy: 'passport-local',
        },
      });

      return user;
    } catch (error) {
      this.logger.error(`Local strategy validation failed: ${error.message}`, error.stack);
      
      // If it's not already an UnauthorizedException, wrap it
      if (!(error instanceof UnauthorizedException)) {
        throw new UnauthorizedException('Authentication failed');
      }
      
      throw error;
    }
  }

  private async logFailedAttempt(
    userId: string | null,
    username: string,
    context: {
      reason: string;
      ipAddress?: string;
      userAgent?: string;
      platform?: PlatformType;
      deviceId?: string;
    },
  ): Promise<void> {
    try {
      await this.securityEventService.logEvent({
        userId: userId || undefined,
        eventType: SecurityEventType.LOGIN_FAILURE,
        severity: SecuritySeverity.MEDIUM,
        description: `Local authentication failed: ${context.reason}`,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        deviceId: context.deviceId,
        platform: context.platform,
        metadata: {
          username,
          reason: context.reason,
          authMethod: 'local',
          strategy: 'passport-local',
        },
      });
    } catch (logError) {
      this.logger.error(`Failed to log authentication failure: ${logError.message}`);
    }
  }
}