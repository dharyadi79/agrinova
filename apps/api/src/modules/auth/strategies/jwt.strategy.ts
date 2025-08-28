import {
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { TokenService } from '../services/token.service';
import { SecurityEventService } from '../services/security-event.service';
import { SessionService } from '../services/session.service';
import {
  User,
  UserRole,
  SecurityEventType,
  SecuritySeverity,
} from '@prisma/client';

export interface JwtPayload {
  sub: string; // user ID
  username: string;
  role: UserRole;
  companyId: string;
  sessionId?: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser extends Omit<User, 'passwordHash'> {
  sessionId?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private tokenService: TokenService,
    private securityEventService: SecurityEventService,
    private sessionService: SessionService,
  ) {
    const jwtSecret = configService.get<string>('jwt.secret');
    
    if (!jwtSecret) {
      throw new Error('JWT_SECRET environment variable is required but not provided. Please check your .env file contains JWT_SECRET.');
    }
    
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
      passReqToCallback: true, // Pass request to validate method
    });
    
    this.logger.log('JWT Strategy initialized successfully');
  }

  async validate(req: any, payload: JwtPayload): Promise<AuthenticatedUser> {
    try {
      this.logger.debug(`JWT validation attempt for user: ${payload.sub}`);

      // Extract request context
      const deviceId = req.headers['x-device-id'];
      const platform = req.headers['x-platform'];
      const userAgent = req.headers['user-agent'];
      const ipAddress = req.ip || req.connection?.remoteAddress;

      // Validate token payload
      if (!payload.sub || !payload.username || !payload.role || !payload.companyId) {
        await this.logInvalidToken(payload.sub, 'INVALID_PAYLOAD', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          payload,
        });
        throw new UnauthorizedException('Invalid token payload');
      }

      // Check if token exists and is valid (for revocation support)
      // Skip token store validation in development to avoid issues with server restarts
      const isDevelopment = process.env.NODE_ENV === 'development';
      if (!isDevelopment) {
        const tokenPayload = await this.tokenService.validateAccessToken(req.headers.authorization?.replace('Bearer ', ''));
        if (!tokenPayload) {
          await this.logInvalidToken(payload.sub, 'TOKEN_REVOKED', {
            ipAddress,
            userAgent,
            platform,
            deviceId,
          });
          throw new UnauthorizedException('Token has been revoked');
        }
      }

      // Fetch user with necessary relations
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: {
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
          companyAdmins: {
            include: {
              company: true,
            },
          },
          areaManagerCompanies: {
            include: {
              company: true,
            },
          },
        },
      });

      if (!user) {
        await this.logInvalidToken(payload.sub, 'USER_NOT_FOUND', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          username: payload.username,
        });
        throw new UnauthorizedException('User not found');
      }

      // Check if user is active
      if (!user.isActive) {
        await this.logInvalidToken(payload.sub, 'ACCOUNT_DISABLED', {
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
        await this.logInvalidToken(payload.sub, 'COMPANY_INACTIVE', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          username: user.username,
        });
        throw new UnauthorizedException('Company account is inactive');
      }

      // Check if user role matches token
      if (user.role !== payload.role) {
        await this.logInvalidToken(payload.sub, 'ROLE_MISMATCH', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          username: user.username,
          expectedRole: payload.role,
          actualRole: user.role,
        });
        throw new UnauthorizedException('User role has changed');
      }

      // Check if company ID matches
      if (user.companyId !== payload.companyId) {
        await this.logInvalidToken(payload.sub, 'COMPANY_MISMATCH', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          username: user.username,
          expectedCompanyId: payload.companyId,
          actualCompanyId: user.companyId,
        });
        throw new UnauthorizedException('User company has changed');
      }

      // Validate session if sessionId is present
      // Skip session validation in development to avoid issues with server restarts
      if (payload.sessionId && !isDevelopment) {
        const session = await this.sessionService.getSession(payload.sessionId);
        if (!session || !session.isActive || session.isExpired) {
          await this.logInvalidToken(payload.sub, 'SESSION_INVALID', {
            ipAddress,
            userAgent,
            platform,
            deviceId,
            username: user.username,
            sessionId: payload.sessionId,
          });
          throw new UnauthorizedException('Session is invalid or expired');
        }

        // Update session activity
        await this.sessionService.updateSessionActivity(payload.sessionId);
      }

      // Check account lock status
      if (user.accountLockedUntil && new Date() < user.accountLockedUntil) {
        const lockRemaining = Math.ceil(
          (user.accountLockedUntil.getTime() - Date.now()) / (1000 * 60)
        );
        
        await this.logInvalidToken(payload.sub, 'ACCOUNT_LOCKED', {
          ipAddress,
          userAgent,
          platform,
          deviceId,
          username: user.username,
          lockRemainingMinutes: lockRemaining,
        });
        
        throw new UnauthorizedException(`Account is locked for ${lockRemaining} minutes`);
      }

      // Log successful token validation (debug level to avoid spam)
      this.logger.debug(`JWT validation successful for user: ${user.id}`);

      // Remove sensitive data
      const { passwordHash, ...safeUser } = user;

      return {
        ...safeUser,
        sessionId: payload.sessionId,
      };
    } catch (error) {
      this.logger.error(`JWT strategy validation failed: ${error.message}`, error.stack);
      
      // If it's not already an UnauthorizedException, wrap it
      if (!(error instanceof UnauthorizedException)) {
        throw new UnauthorizedException('Token validation failed');
      }
      
      throw error;
    }
  }

  private async logInvalidToken(
    userId: string | null,
    reason: string,
    context: {
      ipAddress?: string;
      userAgent?: string;
      platform?: string;
      deviceId?: string;
      username?: string;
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
        description: `JWT token validation failed: ${reason}`,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        deviceId: context.deviceId,
        platform: context.platform as any,
        metadata: {
          reason,
          authMethod: 'jwt',
          strategy: 'passport-jwt',
          ...context,
        },
      });
    } catch (logError) {
      this.logger.error(`Failed to log JWT validation failure: ${logError.message}`);
    }
  }

  private getFailureSeverity(reason: string): SecuritySeverity {
    const highSeverityReasons = [
      'ROLE_MISMATCH',
      'COMPANY_MISMATCH',
      'ACCOUNT_LOCKED',
      'TOKEN_REVOKED',
    ];

    const mediumSeverityReasons = [
      'ACCOUNT_DISABLED',
      'COMPANY_INACTIVE',
      'SESSION_INVALID',
      'USER_NOT_FOUND',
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