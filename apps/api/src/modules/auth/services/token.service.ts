import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

export interface TokenPayload {
  sub: string;
  username: string;
  role: string;
  companyId: string;
  sessionId?: string;
  iat?: number;
  exp?: number;
}

export interface RefreshTokenData {
  userId: string;
  sessionId?: string;
  deviceId?: string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly tokenStore = new Map<string, string>(); // In-memory token storage

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async generateAccessToken(payload: TokenPayload): Promise<string> {
    try {
      const secret = this.configService.get('jwt.secret');
      const expiresIn = this.configService.get('jwt.expiresIn', '1h');

      const token = await this.jwtService.signAsync(payload, {
        secret,
        expiresIn,
      });

      // Store token in memory (Redis replaced with in-memory storage)
      const tokenKey = `access_token:${payload.sub}:${payload.sessionId || 'default'}`;
      this.tokenStore.set(tokenKey, token);
      
      // Set timeout to remove token after expiration
      const ttl = this.parseExpirationToSeconds(expiresIn);
      setTimeout(() => {
        this.tokenStore.delete(tokenKey);
      }, ttl * 1000);

      return token;
    } catch (error) {
      this.logger.error(`Generate access token failed: ${error.message}`, error.stack);
      throw new BadRequestException('Failed to generate access token');
    }
  }

  async generateRefreshToken(data: RefreshTokenData): Promise<string> {
    try {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = await bcrypt.hash(token, 10);
      
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30); // 30 days

      await this.prisma.refreshToken.create({
        data: {
          userId: data.userId,
          token: tokenHash,
          sessionId: data.sessionId,
          deviceId: data.deviceId,
          expiresAt,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
        },
      });

      return token;
    } catch (error) {
      this.logger.error(`Generate refresh token failed: ${error.message}`, error.stack);
      throw new BadRequestException('Failed to generate refresh token');
    }
  }

  async refreshAccessToken(refreshToken: string, userId: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  }> {
    try {
      // Find and validate refresh token
      const tokenHash = await bcrypt.hash(refreshToken, 10);
      const storedToken = await this.prisma.refreshToken.findFirst({
        where: {
          token: tokenHash,
          userId,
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

      if (!storedToken) {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }

      // Mark old token as used
      await this.prisma.refreshToken.update({
        where: { id: storedToken.id },
        data: {
          usedAt: new Date(),
          isActive: false,
        },
      });

      // Generate new tokens
      const tokenPayload: TokenPayload = {
        sub: storedToken.userId,
        username: storedToken.user.username,
        role: storedToken.user.role,
        companyId: storedToken.user.companyId,
        sessionId: storedToken.sessionId,
      };

      const newAccessToken = await this.generateAccessToken(tokenPayload);
      const newRefreshToken = await this.generateRefreshToken({
        userId: storedToken.userId,
        sessionId: storedToken.sessionId,
        deviceId: storedToken.deviceId,
        ipAddress: storedToken.ipAddress,
        userAgent: storedToken.userAgent,
      });

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        expiresIn: this.parseExpirationToSeconds(this.configService.get('jwt.expiresIn', '1h')),
      };
    } catch (error) {
      this.logger.error(`Refresh access token failed: ${error.message}`, error.stack);
      throw new UnauthorizedException('Token refresh failed');
    }
  }

  async validateAccessToken(token: string): Promise<TokenPayload | null> {
    try {
      const secret = this.configService.get('jwt.secret');
      const payload = await this.jwtService.verifyAsync(token, { secret });

      // Check if token exists in memory (for revocation support)
      const tokenKey = `access_token:${payload.sub}:${payload.sessionId || 'default'}`;
      const storedToken = this.tokenStore.get(tokenKey);

      if (!storedToken) {
        return null; // Token has been revoked or expired
      }

      return payload;
    } catch (error) {
      this.logger.debug(`Token validation failed: ${error.message}`);
      return null;
    }
  }

  async revokeUserTokens(userId: string, deviceId?: string): Promise<void> {
    try {
      const whereCondition: any = {
        userId,
        isActive: true,
      };

      if (deviceId) {
        whereCondition.deviceId = deviceId;
      }

      // Revoke refresh tokens in database
      await this.prisma.refreshToken.updateMany({
        where: whereCondition,
        data: {
          isActive: false,
          revokedAt: new Date(),
          revokedReason: 'USER_LOGOUT',
        },
      });

      // Revoke access tokens in memory
      const keysToDelete = [];
      for (const [key] of this.tokenStore) {
        if (key.startsWith(`access_token:${userId}:`)) {
          keysToDelete.push(key);
        }
      }
      
      keysToDelete.forEach(key => this.tokenStore.delete(key));

      this.logger.debug(`Revoked tokens for user ${userId}${deviceId ? ` on device ${deviceId}` : ''}`);
    } catch (error) {
      this.logger.error(`Revoke user tokens failed: ${error.message}`, error.stack);
    }
  }

  async revokeRefreshToken(refreshToken: string): Promise<void> {
    try {
      const tokenHash = await bcrypt.hash(refreshToken, 10);
      
      await this.prisma.refreshToken.updateMany({
        where: {
          token: tokenHash,
          isActive: true,
        },
        data: {
          isActive: false,
          revokedAt: new Date(),
          revokedReason: 'MANUAL_REVOKE',
        },
      });
    } catch (error) {
      this.logger.error(`Revoke refresh token failed: ${error.message}`, error.stack);
    }
  }

  async generatePasswordResetToken(userId: string): Promise<string> {
    try {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = await bcrypt.hash(token, 10);

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 1); // 1 hour expiration

      // Invalidate any existing reset tokens for this user
      await this.prisma.passwordReset.updateMany({
        where: {
          userId,
          isUsed: false,
          expiresAt: {
            gt: new Date(),
          },
        },
        data: {
          isUsed: true,
        },
      });

      // Create new reset token
      await this.prisma.passwordReset.create({
        data: {
          userId,
          token: tokenHash,
          expiresAt,
          requestedAt: new Date(),
        },
      });

      return token;
    } catch (error) {
      this.logger.error(`Generate password reset token failed: ${error.message}`, error.stack);
      throw new BadRequestException('Failed to generate password reset token');
    }
  }

  async validatePasswordResetToken(token: string): Promise<{ userId: string; tokenId: string } | null> {
    try {
      const tokenHash = await bcrypt.hash(token, 10);
      
      const resetRecord = await this.prisma.passwordReset.findFirst({
        where: {
          token: tokenHash,
          isUsed: false,
          expiresAt: {
            gt: new Date(),
          },
        },
      });

      if (!resetRecord) {
        return null;
      }

      return {
        userId: resetRecord.userId,
        tokenId: resetRecord.id,
      };
    } catch (error) {
      this.logger.error(`Validate password reset token failed: ${error.message}`, error.stack);
      return null;
    }
  }

  async getUserActiveTokens(userId: string): Promise<any[]> {
    try {
      const tokens = await this.prisma.refreshToken.findMany({
        where: {
          userId,
          isActive: true,
          expiresAt: {
            gt: new Date(),
          },
        },
        select: {
          id: true,
          deviceId: true,
          ipAddress: true,
          userAgent: true,
          createdAt: true,
          expiresAt: true,
          usedAt: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      return tokens;
    } catch (error) {
      this.logger.error(`Get user active tokens failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async cleanupExpiredTokens(): Promise<{ deletedCount: number }> {
    try {
      const result = await this.prisma.refreshToken.deleteMany({
        where: {
          OR: [
            {
              expiresAt: {
                lt: new Date(),
              },
            },
            {
              isActive: false,
              usedAt: {
                lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
              },
            },
          ],
        },
      });

      this.logger.debug(`Cleaned up ${result.count} expired tokens`);
      return { deletedCount: result.count };
    } catch (error) {
      this.logger.error(`Cleanup expired tokens failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  private parseExpirationToSeconds(expiration: string | number): number {
    if (typeof expiration === 'number') {
      return expiration;
    }

    const unit = expiration.slice(-1);
    const value = parseInt(expiration.slice(0, -1), 10);

    switch (unit) {
      case 's':
        return value;
      case 'm':
        return value * 60;
      case 'h':
        return value * 60 * 60;
      case 'd':
        return value * 24 * 60 * 60;
      default:
        return 3600; // Default to 1 hour
    }
  }
}