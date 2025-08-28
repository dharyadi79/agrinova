import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { PlatformType, UserSession } from '@prisma/client';
import * as crypto from 'crypto';

export interface CreateSessionData {
  userId: string;
  platform: PlatformType;
  deviceId?: string;
  deviceName?: string;
  userAgent?: string;
  ipAddress?: string;
  location?: string;
}

export interface SessionInfo extends UserSession {
  isExpired: boolean;
  timeUntilExpiry?: number;
}

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  private readonly sessionStore = new Map<string, any>(); // In-memory session storage

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {}

  async createSession(data: CreateSessionData): Promise<UserSession> {
    try {
      // Generate unique session token
      const sessionToken = this.generateSessionToken();
      
      // Calculate expiration time based on platform
      const expirationHours = this.getSessionExpirationHours(data.platform);
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + expirationHours);

      // Create session in database
      const session = await this.prisma.userSession.create({
        data: {
          userId: data.userId,
          sessionToken,
          platform: data.platform,
          deviceId: data.deviceId,
          deviceName: data.deviceName,
          userAgent: data.userAgent,
          ipAddress: data.ipAddress,
          location: data.location,
          expiresAt,
          lastActivityAt: new Date(),
        },
      });

      // Store session in memory for fast lookup (Redis replaced with in-memory storage)
      const sessionKey = `session:${sessionToken}`;
      const sessionData = {
        sessionId: session.id,
        userId: session.userId,
        platform: session.platform,
        deviceId: session.deviceId,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
      };
      this.sessionStore.set(sessionKey, sessionData);
      
      // Set timeout to remove session after expiration
      setTimeout(() => {
        this.sessionStore.delete(sessionKey);
      }, expirationHours * 3600 * 1000);

      this.logger.debug(`Session created for user ${data.userId} on platform ${data.platform}`);
      
      return session;
    } catch (error) {
      this.logger.error(`Create session failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getSession(sessionToken: string): Promise<SessionInfo | null> {
    try {
      // Try in-memory storage first for performance
      const sessionKey = `session:${sessionToken}`;
      const cachedSession = this.sessionStore.get(sessionKey);
      
      if (cachedSession) {
        const sessionData = cachedSession;
        
        // Get full session from database
        const session = await this.prisma.userSession.findUnique({
          where: { id: sessionData.sessionId },
          include: {
            device: true,
          },
        });

        if (session && session.isActive) {
          return this.addSessionInfo(session);
        }
      }

      // Fallback to database lookup
      const session = await this.prisma.userSession.findUnique({
        where: { sessionToken },
        include: {
          device: true,
        },
      });

      if (!session || !session.isActive) {
        return null;
      }

      return this.addSessionInfo(session);
    } catch (error) {
      this.logger.error(`Get session failed: ${error.message}`, error.stack);
      return null;
    }
  }

  async updateSessionActivity(sessionToken: string): Promise<void> {
    try {
      const now = new Date();
      
      await this.prisma.userSession.update({
        where: { sessionToken },
        data: { lastActivityAt: now },
      });

      // Update in-memory cache
      const sessionKey = `session:${sessionToken}`;
      const cachedData = this.sessionStore.get(sessionKey);
      
      if (cachedData) {
        const sessionData = cachedData;
        sessionData.lastActivityAt = now;
        this.sessionStore.set(sessionKey, sessionData);
      }
    } catch (error) {
      this.logger.error(`Update session activity failed: ${error.message}`, error.stack);
      // Don't throw error as this is not critical
    }
  }

  async extendSession(sessionToken: string, additionalHours: number = 1): Promise<UserSession> {
    try {
      const session = await this.prisma.userSession.findUnique({
        where: { sessionToken },
      });

      if (!session || !session.isActive) {
        throw new NotFoundException('Session not found or inactive');
      }

      const newExpiresAt = new Date(session.expiresAt);
      newExpiresAt.setHours(newExpiresAt.getHours() + additionalHours);

      const updatedSession = await this.prisma.userSession.update({
        where: { id: session.id },
        data: {
          expiresAt: newExpiresAt,
          lastActivityAt: new Date(),
        },
      });

      // Update in-memory cache
      const sessionKey = `session:${sessionToken}`;
      const cachedData = this.sessionStore.get(sessionKey);
      
      if (cachedData) {
        const sessionData = cachedData;
        sessionData.expiresAt = newExpiresAt;
        sessionData.lastActivityAt = new Date();
        this.sessionStore.set(sessionKey, sessionData);
        
        // Update timeout
        const ttlSeconds = Math.floor((newExpiresAt.getTime() - Date.now()) / 1000);
        setTimeout(() => {
          this.sessionStore.delete(sessionKey);
        }, ttlSeconds * 1000);
      }

      this.logger.debug(`Session extended for ${additionalHours} hours: ${sessionToken}`);
      
      return updatedSession;
    } catch (error) {
      this.logger.error(`Extend session failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async terminateSession(sessionId: string, userId?: string): Promise<void> {
    try {
      const whereCondition: any = { id: sessionId };
      if (userId) {
        whereCondition.userId = userId;
      }

      const session = await this.prisma.userSession.findFirst({
        where: whereCondition,
      });

      if (!session) {
        throw new NotFoundException('Session not found');
      }

      // Update session in database
      await this.prisma.userSession.update({
        where: { id: sessionId },
        data: {
          isActive: false,
          terminatedAt: new Date(),
          terminationReason: 'MANUAL_LOGOUT',
        },
      });

      // Remove from memory
      const sessionKey = `session:${session.sessionToken}`;
      this.sessionStore.delete(sessionKey);

      this.logger.debug(`Session terminated: ${sessionId}`);
    } catch (error) {
      this.logger.error(`Terminate session failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async terminateUserSessions(userId: string, excludeSessionId?: string): Promise<void> {
    try {
      const whereCondition: any = {
        userId,
        isActive: true,
      };

      if (excludeSessionId) {
        whereCondition.NOT = { id: excludeSessionId };
      }

      // Get sessions to terminate
      const sessions = await this.prisma.userSession.findMany({
        where: whereCondition,
        select: { id: true, sessionToken: true },
      });

      if (sessions.length === 0) {
        return;
      }

      // Update database
      await this.prisma.userSession.updateMany({
        where: whereCondition,
        data: {
          isActive: false,
          terminatedAt: new Date(),
          terminationReason: 'USER_LOGOUT_ALL',
        },
      });

      // Remove from memory
      sessions.forEach(s => {
        const sessionKey = `session:${s.sessionToken}`;
        this.sessionStore.delete(sessionKey);
      });

      this.logger.debug(`Terminated ${sessions.length} sessions for user ${userId}`);
    } catch (error) {
      this.logger.error(`Terminate user sessions failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async terminateDeviceSessions(userId: string, deviceId: string): Promise<void> {
    try {
      // Get sessions to terminate
      const sessions = await this.prisma.userSession.findMany({
        where: {
          userId,
          deviceId,
          isActive: true,
        },
        select: { id: true, sessionToken: true },
      });

      if (sessions.length === 0) {
        return;
      }

      // Update database
      await this.prisma.userSession.updateMany({
        where: {
          userId,
          deviceId,
          isActive: true,
        },
        data: {
          isActive: false,
          terminatedAt: new Date(),
          terminationReason: 'DEVICE_LOGOUT',
        },
      });

      // Remove from memory
      sessions.forEach(s => {
        const sessionKey = `session:${s.sessionToken}`;
        this.sessionStore.delete(sessionKey);
      });

      this.logger.debug(`Terminated ${sessions.length} device sessions for user ${userId}, device ${deviceId}`);
    } catch (error) {
      this.logger.error(`Terminate device sessions failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getUserActiveSessions(userId: string): Promise<SessionInfo[]> {
    try {
      const sessions = await this.prisma.userSession.findMany({
        where: {
          userId,
          isActive: true,
          expiresAt: {
            gt: new Date(),
          },
        },
        include: {
          device: {
            select: {
              deviceName: true,
              deviceModel: true,
              osVersion: true,
              isAuthorized: true,
              isPrimary: true,
            },
          },
        },
        orderBy: {
          lastActivityAt: 'desc',
        },
      });

      return sessions.map(session => this.addSessionInfo(session));
    } catch (error) {
      this.logger.error(`Get user active sessions failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async cleanupExpiredSessions(): Promise<{ deletedCount: number }> {
    try {
      const expiredSessions = await this.prisma.userSession.findMany({
        where: {
          OR: [
            {
              expiresAt: {
                lt: new Date(),
              },
            },
            {
              isActive: false,
              terminatedAt: {
                lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
              },
            },
          ],
        },
        select: { sessionToken: true },
      });

      // Remove from memory
      expiredSessions.forEach(s => {
        const sessionKey = `session:${s.sessionToken}`;
        this.sessionStore.delete(sessionKey);
      });

      // Update database (mark as inactive rather than delete for audit purposes)
      const result = await this.prisma.userSession.updateMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
          isActive: true,
        },
        data: {
          isActive: false,
          terminatedAt: new Date(),
          terminationReason: 'EXPIRED',
        },
      });

      this.logger.debug(`Cleaned up ${result.count} expired sessions`);
      
      return { deletedCount: result.count };
    } catch (error) {
      this.logger.error(`Cleanup expired sessions failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getSessionStatistics(userId?: string): Promise<{
    totalSessions: number;
    activeSessions: number;
    expiredSessions: number;
    platformBreakdown: Record<PlatformType, number>;
  }> {
    try {
      const whereCondition = userId ? { userId } : {};

      const [
        totalSessions,
        activeSessions,
        expiredSessions,
        platformStats,
      ] = await Promise.all([
        this.prisma.userSession.count({ where: whereCondition }),
        this.prisma.userSession.count({
          where: {
            ...whereCondition,
            isActive: true,
            expiresAt: { gt: new Date() },
          },
        }),
        this.prisma.userSession.count({
          where: {
            ...whereCondition,
            OR: [
              { isActive: false },
              { expiresAt: { lt: new Date() } },
            ],
          },
        }),
        this.prisma.userSession.groupBy({
          where: whereCondition,
          by: ['platform'],
          _count: { platform: true },
        }),
      ]);

      const platformBreakdown: Record<PlatformType, number> = {
        WEB: 0,
        MOBILE_ANDROID: 0,
        MOBILE_IOS: 0,
        API: 0,
      };

      platformStats.forEach(stat => {
        platformBreakdown[stat.platform] = stat._count.platform;
      });

      return {
        totalSessions,
        activeSessions,
        expiredSessions,
        platformBreakdown,
      };
    } catch (error) {
      this.logger.error(`Get session statistics failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  private generateSessionToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private getSessionExpirationHours(platform: PlatformType): number {
    const config = this.configService.get('auth.session');
    
    switch (platform) {
      case PlatformType.WEB:
        return config?.web?.expirationHours ?? 8; // 8 hours for web
      case PlatformType.MOBILE_ANDROID:
      case PlatformType.MOBILE_IOS:
        return config?.mobile?.expirationHours ?? 24 * 7; // 7 days for mobile
      case PlatformType.API:
        return config?.api?.expirationHours ?? 1; // 1 hour for API
      default:
        return 8;
    }
  }

  private addSessionInfo(session: any): SessionInfo {
    const now = new Date();
    const isExpired = now > session.expiresAt || !session.isActive;
    const timeUntilExpiry = isExpired ? 0 : Math.floor((session.expiresAt.getTime() - now.getTime()) / 1000);

    return {
      ...session,
      isExpired,
      timeUntilExpiry: timeUntilExpiry > 0 ? timeUntilExpiry : undefined,
    };
  }
}