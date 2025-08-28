import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { PasswordService } from './services/password.service';
import { TokenService } from './services/token.service';
import { SessionService } from './services/session.service';
import { DeviceService } from './services/device.service';
import { SecurityEventService } from './services/security-event.service';
import { LoginDto, RegisterDto } from './dto';
import {
  User,
  PlatformType,
  LoginFailureReason,
  SecurityEventType,
  SecuritySeverity,
} from '@prisma/client';
import { UserRole } from '../../types/user-roles.enum';
import * as bcrypt from 'bcrypt';

export interface LoginContext {
  deviceId?: string;
  platform?: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: Partial<User>;
  session: any;
  expiresIn: number;
}

export interface UserProfile extends Partial<User> {
  estates?: any[];
  divisis?: any[];
  companyInfo?: any;
  assignedEstates?: any[];
  assignedDivisions?: any[];
  assignedCompanies?: any[];
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private passwordService: PasswordService,
    private tokenService: TokenService,
    private sessionService: SessionService,
    private deviceService: DeviceService,
    private securityEventService: SecurityEventService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async validateUser(username: string, password: string): Promise<User | null> {
    try {
      const user = await this.prisma.user.findFirst({
        where: {
          OR: [
            { username },
            { email: username },
            { employeeId: username },
          ],
          isActive: true,
          company: {
            isActive: true,
          },
        },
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
        return null;
      }

      // Check if account is locked
      if (user.accountLockedUntil && new Date() < user.accountLockedUntil) {
        throw new UnauthorizedException('Account is temporarily locked');
      }

      // Verify password
      const isPasswordValid = await this.passwordService.validatePassword(
        password,
        user.passwordHash,
      );

      if (!isPasswordValid) {
        await this.handleFailedLogin(user.id, username);
        return null;
      }

      // Reset failed attempts on successful validation
      await this.resetFailedAttempts(user.id);
      return user;
    } catch (error) {
      this.logger.error(`User validation failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async login(user: User, context: LoginContext): Promise<LoginResponse> {
    try {
      // Validate and convert platform
      const validPlatformValues = ['WEB', 'MOBILE_ANDROID', 'MOBILE_IOS', 'API'];
      let platform: PlatformType;
      
      if (context.platform && validPlatformValues.includes(context.platform)) {
        platform = context.platform as PlatformType;
      } else {
        // Default to WEB if platform is not provided or invalid
        platform = PlatformType.WEB;
        this.logger.warn(`Invalid platform provided: ${context.platform}, defaulting to WEB`);
      }

      // Create user session
      const session = await this.sessionService.createSession({
        userId: user.id,
        platform,
        deviceId: context.deviceId,
        userAgent: context.userAgent,
        ipAddress: context.ipAddress,
      });

      // Generate tokens
      const tokenPayload = {
        sub: user.id,
        username: user.username,
        role: user.role,
        companyId: user.companyId,
        sessionId: session.id,
      };

      const accessToken = await this.tokenService.generateAccessToken(tokenPayload);
      const refreshToken = await this.tokenService.generateRefreshToken({
        userId: user.id,
        sessionId: session.id,
        deviceId: context.deviceId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      // Update last login
      await this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId: user.id,
        eventType: SecurityEventType.LOGIN_SUCCESS,
        severity: SecuritySeverity.LOW,
        description: `User logged in successfully`,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        deviceId: context.deviceId,
        platform: platform,
      });

      // Log user login (Redis pub/sub removed)
      this.logger.log(`User login notification: ${user.username} on ${platform}`);

      const userProfile = await this.getUserProfile(user.id);

      return {
        accessToken,
        refreshToken,
        user: userProfile,
        session,
        expiresIn: this.configService.get<number>('jwt.expiresIn', 3600),
      };
    } catch (error) {
      this.logger.error(`Login failed for user ${user.id}: ${error.message}`, error.stack);
      throw new UnauthorizedException('Login failed');
    }
  }

  async register(registerDto: RegisterDto): Promise<LoginResponse> {
    try {
      // Check if user already exists
      const existingUser = await this.prisma.user.findFirst({
        where: {
          OR: [
            { username: registerDto.username },
            { email: registerDto.email },
            { employeeId: registerDto.employeeId },
          ],
        },
      });

      if (existingUser) {
        throw new ConflictException('User with this username, email, or employee ID already exists');
      }

      // Verify company exists and is active
      const company = await this.prisma.company.findFirst({
        where: {
          id: registerDto.companyId,
          isActive: true,
        },
      });

      if (!company) {
        throw new BadRequestException('Invalid or inactive company');
      }

      // Hash password
      const passwordHash = await this.passwordService.hashPassword(registerDto.password);

      // Create user
      const user = await this.prisma.user.create({
        data: {
          username: registerDto.username,
          email: registerDto.email,
          phone: registerDto.phone,
          fullName: registerDto.fullName,
          employeeId: registerDto.employeeId,
          companyId: registerDto.companyId,
          role: registerDto.role || UserRole.MANDOR,
          passwordHash,
          mustChangePassword: registerDto.mustChangePassword ?? false,
          emailVerified: registerDto.emailVerified ?? false,
        },
        include: {
          company: true,
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId: user.id,
        eventType: SecurityEventType.LOGIN_SUCCESS,
        severity: SecuritySeverity.LOW,
        description: `User registered and logged in`,
        metadata: {
          registrationMethod: 'manual',
        },
      });

      // Auto login after registration
      return this.login(user, {
        platform: 'WEB',
        userAgent: 'Registration',
      });
    } catch (error) {
      this.logger.error(`Registration failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async logout(userId: string, deviceId?: string): Promise<{ success: boolean }> {
    try {
      // Terminate active sessions
      if (deviceId) {
        await this.sessionService.terminateDeviceSessions(userId, deviceId);
      } else {
        await this.sessionService.terminateUserSessions(userId);
      }

      // Revoke refresh tokens
      await this.tokenService.revokeUserTokens(userId, deviceId);

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.LOGOUT,
        severity: SecuritySeverity.LOW,
        description: deviceId ? `User logged out from device` : `User logged out from all devices`,
        deviceId,
      });

      // Log user logout (Redis pub/sub removed)
      this.logger.log(`User logout notification: ${userId}${deviceId ? ` from device ${deviceId}` : ''}`);

      return { success: true };
    } catch (error) {
      this.logger.error(`Logout failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async logoutAll(userId: string): Promise<{ success: boolean }> {
    return this.logout(userId);
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean }> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { passwordHash: true },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      // Verify current password
      const isCurrentPasswordValid = await this.passwordService.validatePassword(
        currentPassword,
        user.passwordHash,
      );

      if (!isCurrentPasswordValid) {
        throw new BadRequestException('Current password is incorrect');
      }

      // Hash new password
      const newPasswordHash = await this.passwordService.hashPassword(newPassword);

      // Update password
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          passwordHash: newPasswordHash,
          passwordChangedAt: new Date(),
          mustChangePassword: false,
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.PASSWORD_CHANGED,
        severity: SecuritySeverity.MEDIUM,
        description: `User changed password`,
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Password change failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async forceChangePassword(
    username: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean }> {
    try {
      // Find user by username, email, or employeeId
      const user = await this.prisma.user.findFirst({
        where: {
          OR: [
            { username },
            { email: username },
            { employeeId: username },
          ],
          isActive: true,
          company: {
            isActive: true,
          },
        },
        select: {
          id: true,
          passwordHash: true,
          mustChangePassword: true,
        },
      });

      if (!user) {
        throw new UnauthorizedException('Invalid credentials');
      }

      // Verify current password
      const isCurrentPasswordValid = await this.passwordService.validatePassword(
        currentPassword,
        user.passwordHash,
      );

      if (!isCurrentPasswordValid) {
        // Log failed attempt
        await this.securityEventService.logEvent({
          userId: user.id,
          eventType: SecurityEventType.SECURITY_POLICY_VIOLATION,
          severity: SecuritySeverity.HIGH,
          description: `Force password change failed - invalid current password`,
          metadata: {
            username,
            reason: 'INVALID_CURRENT_PASSWORD',
          },
        });

        throw new UnauthorizedException('Current password is incorrect');
      }

      // Check if user must change password
      if (!user.mustChangePassword) {
        throw new BadRequestException('Password change is not required for this user');
      }

      // Hash new password
      const newPasswordHash = await this.passwordService.hashPassword(newPassword);

      // Update password and clear mustChangePassword flag
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newPasswordHash,
          passwordChangedAt: new Date(),
          mustChangePassword: false,
        },
      });

      // Log security event
      await this.securityEventService.logEvent({
        userId: user.id,
        eventType: SecurityEventType.PASSWORD_CHANGED,
        severity: SecuritySeverity.MEDIUM,
        description: `User force-changed password successfully`,
        metadata: {
          username,
          method: 'force_change',
        },
      });

      this.logger.log(`Password force-changed successfully for user: ${user.id}`);
      return { success: true };
    } catch (error) {
      this.logger.error(`Force password change failed for user ${username}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async requestPasswordReset(email: string): Promise<{ success: boolean }> {
    try {
      const user = await this.prisma.user.findFirst({
        where: {
          email,
          isActive: true,
          company: {
            isActive: true,
          },
        },
      });

      if (!user) {
        // Don't reveal whether email exists
        return { success: true };
      }

      // Generate reset token
      const resetToken = await this.tokenService.generatePasswordResetToken(user.id);

      // Here you would typically send an email with the reset token
      // For now, we'll just log it
      this.logger.log(`Password reset token for ${email}: ${resetToken}`);

      // Log security event
      await this.securityEventService.logEvent({
        userId: user.id,
        eventType: SecurityEventType.PASSWORD_RESET,
        severity: SecuritySeverity.MEDIUM,
        description: `Password reset requested`,
        metadata: {
          email,
        },
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Password reset request failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean }> {
    try {
      // Verify reset token
      const resetRecord = await this.prisma.passwordReset.findFirst({
        where: {
          token: await bcrypt.hash(token, 10), // Token should be hashed for comparison
          isUsed: false,
          expiresAt: {
            gt: new Date(),
          },
        },
        include: {
          user: true,
        },
      });

      if (!resetRecord) {
        throw new BadRequestException('Invalid or expired reset token');
      }

      // Hash new password
      const passwordHash = await this.passwordService.hashPassword(newPassword);

      // Update password and mark token as used
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: resetRecord.userId },
          data: {
            passwordHash,
            passwordChangedAt: new Date(),
            mustChangePassword: false,
          },
        }),
        this.prisma.passwordReset.update({
          where: { id: resetRecord.id },
          data: {
            isUsed: true,
            usedAt: new Date(),
          },
        }),
      ]);

      // Revoke all existing sessions for security
      await this.sessionService.terminateUserSessions(resetRecord.userId);
      await this.tokenService.revokeUserTokens(resetRecord.userId);

      // Log security event
      await this.securityEventService.logEvent({
        userId: resetRecord.userId,
        eventType: SecurityEventType.PASSWORD_RESET,
        severity: SecuritySeverity.HIGH,
        description: `Password reset completed`,
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Password reset failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getUserProfile(userId: string): Promise<UserProfile> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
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
        throw new NotFoundException('User not found');
      }

      // Remove sensitive data
      const { passwordHash, ...userProfile } = user;

      // Add computed fields for multi-assignments
      const profile: UserProfile = {
        ...userProfile,
        assignedEstates: user.estates.map(ue => ue.estate),
        assignedDivisions: user.divisis.map(ud => ud.divisi),
        assignedCompanies: user.areaManagerCompanies.map(amc => amc.company),
        companyInfo: user.company,
      };

      return profile;
    } catch (error) {
      this.logger.error(`Get user profile failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getUserSessions(userId: string): Promise<any[]> {
    try {
      return this.sessionService.getUserActiveSessions(userId);
    } catch (error) {
      this.logger.error(`Get user sessions failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async terminateSession(userId: string, sessionId: string): Promise<{ success: boolean }> {
    try {
      await this.sessionService.terminateSession(sessionId, userId);
      return { success: true };
    } catch (error) {
      this.logger.error(`Terminate session failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getSecurityEvents(
    userId: string,
    options: { page: number; limit: number },
  ): Promise<any> {
    try {
      return this.securityEventService.getUserEvents(userId, options);
    } catch (error) {
      this.logger.error(`Get security events failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getLoginAttempts(
    userId: string,
    options: { page: number; limit: number },
  ): Promise<any> {
    try {
      const skip = (options.page - 1) * options.limit;
      
      const [attempts, total] = await Promise.all([
        this.prisma.loginAttempt.findMany({
          where: { userId },
          orderBy: { attemptedAt: 'desc' },
          skip,
          take: options.limit,
          select: {
            id: true,
            username: true,
            email: true,
            isSuccessful: true,
            failureReason: true,
            platform: true,
            ipAddress: true,
            userAgent: true,
            location: true,
            attemptedAt: true,
          },
        }),
        this.prisma.loginAttempt.count({
          where: { userId },
        }),
      ]);

      return {
        data: attempts,
        pagination: {
          page: options.page,
          limit: options.limit,
          total,
          pages: Math.ceil(total / options.limit),
        },
      };
    } catch (error) {
      this.logger.error(`Get login attempts failed for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  private async handleFailedLogin(userId: string, username: string): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { failedLoginAttempts: true },
      });

      if (!user) return;

      const newFailedAttempts = user.failedLoginAttempts + 1;
      const maxAttempts = this.configService.get<number>('auth.maxFailedAttempts', 5);

      const updateData: any = {
        failedLoginAttempts: newFailedAttempts,
      };

      // Lock account if max attempts reached
      if (newFailedAttempts >= maxAttempts) {
        const lockDuration = this.configService.get<number>('auth.lockDurationMinutes', 15);
        updateData.accountLockedAt = new Date();
        updateData.accountLockedUntil = new Date(Date.now() + lockDuration * 60 * 1000);

        // Log security event for account lock
        await this.securityEventService.logEvent({
          userId,
          eventType: SecurityEventType.ACCOUNT_LOCKED,
          severity: SecuritySeverity.HIGH,
          description: `Account locked due to ${newFailedAttempts} failed login attempts`,
          metadata: {
            attempts: newFailedAttempts,
            maxAttempts,
            lockDurationMinutes: lockDuration,
          },
        });
      }

      await this.prisma.user.update({
        where: { id: userId },
        data: updateData,
      });

      // Log failed login attempt
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.LOGIN_FAILURE,
        severity: SecuritySeverity.MEDIUM,
        description: `Failed login attempt (${newFailedAttempts}/${maxAttempts})`,
        metadata: {
          username,
          attempts: newFailedAttempts,
        },
      });
    } catch (error) {
      this.logger.error(`Handle failed login error: ${error.message}`, error.stack);
    }
  }

  private async resetFailedAttempts(userId: string): Promise<void> {
    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          failedLoginAttempts: 0,
          accountLockedAt: null,
          accountLockedUntil: null,
        },
      });
    } catch (error) {
      this.logger.error(`Reset failed attempts error: ${error.message}`, error.stack);
    }
  }
}