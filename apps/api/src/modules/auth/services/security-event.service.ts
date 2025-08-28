import {
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import {
  SecurityEvent,
  SecurityEventType,
  SecuritySeverity,
  PlatformType,
} from '@prisma/client';

export interface CreateSecurityEventData {
  userId?: string;
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  description: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  deviceId?: string;
  platform?: PlatformType;
}

export interface SecurityEventFilter {
  userId?: string;
  eventType?: SecurityEventType;
  severity?: SecuritySeverity;
  platform?: PlatformType;
  deviceId?: string;
  ipAddress?: string;
  dateFrom?: Date;
  dateTo?: Date;
  isResolved?: boolean;
}

export interface SecurityEventStats {
  totalEvents: number;
  unresolvedEvents: number;
  criticalEvents: number;
  highSeverityEvents: number;
  recentEvents: number;
  eventsByType: Record<SecurityEventType, number>;
  eventsBySeverity: Record<SecuritySeverity, number>;
  eventsByPlatform: Record<PlatformType, number>;
}

@Injectable()
export class SecurityEventService {
  private readonly logger = new Logger(SecurityEventService.name);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {}

  async logEvent(eventData: CreateSecurityEventData): Promise<SecurityEvent> {
    try {
      const securityEvent = await this.prisma.securityEvent.create({
        data: {
          userId: eventData.userId,
          eventType: eventData.eventType,
          severity: eventData.severity,
          description: eventData.description,
          metadata: eventData.metadata || {},
          ipAddress: eventData.ipAddress,
          userAgent: eventData.userAgent,
          deviceId: eventData.deviceId,
          platform: eventData.platform,
          occurredAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              fullName: true,
              email: true,
              role: true,
            },
          },
        },
      });

      // Log to application logger based on severity
      this.logToApplicationLogger(securityEvent);

      // Send notifications for critical/high severity events
      if (this.shouldNotify(eventData.severity, eventData.eventType)) {
        await this.sendSecurityNotification(securityEvent);
      }

      // Log security event for monitoring (Redis pub/sub removed)
      this.logger.log(`Security event published: ${securityEvent.eventType} - ${securityEvent.severity}`);

      return securityEvent;
    } catch (error) {
      this.logger.error(`Failed to log security event: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getEvents(
    filter: SecurityEventFilter = {},
    pagination: { page: number; limit: number } = { page: 1, limit: 50 },
  ): Promise<{
    data: SecurityEvent[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  }> {
    try {
      const skip = (pagination.page - 1) * pagination.limit;
      const whereCondition = this.buildWhereCondition(filter);

      const [events, total] = await Promise.all([
        this.prisma.securityEvent.findMany({
          where: whereCondition,
          include: {
            user: {
              select: {
                id: true,
                username: true,
                fullName: true,
                email: true,
                role: true,
              },
            },
          },
          orderBy: { occurredAt: 'desc' },
          skip,
          take: pagination.limit,
        }),
        this.prisma.securityEvent.count({
          where: whereCondition,
        }),
      ]);

      return {
        data: events,
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          total,
          pages: Math.ceil(total / pagination.limit),
        },
      };
    } catch (error) {
      this.logger.error(`Failed to get security events: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getUserEvents(
    userId: string,
    pagination: { page: number; limit: number } = { page: 1, limit: 20 },
  ): Promise<{
    data: SecurityEvent[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  }> {
    return this.getEvents({ userId }, pagination);
  }

  async getEventById(eventId: string): Promise<SecurityEvent | null> {
    try {
      const event = await this.prisma.securityEvent.findUnique({
        where: { id: eventId },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              fullName: true,
              email: true,
              role: true,
            },
          },
        },
      });

      return event;
    } catch (error) {
      this.logger.error(`Failed to get security event by ID: ${error.message}`, error.stack);
      return null;
    }
  }

  async resolveEvent(
    eventId: string,
    resolvedBy: string,
    resolution?: string,
  ): Promise<SecurityEvent> {
    try {
      const event = await this.prisma.securityEvent.update({
        where: { id: eventId },
        data: {
          isResolved: true,
          resolvedAt: new Date(),
          resolvedBy,
          metadata: {
            resolution,
          },
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              fullName: true,
              email: true,
              role: true,
            },
          },
        },
      });

      // Log resolution
      await this.logEvent({
        userId: resolvedBy,
        eventType: SecurityEventType.SECURITY_POLICY_VIOLATION, // Generic type for admin actions
        severity: SecuritySeverity.LOW,
        description: `Security event resolved: ${event.description}`,
        metadata: {
          resolvedEventId: eventId,
          originalEventType: event.eventType,
          resolution,
        },
      });

      return event;
    } catch (error) {
      this.logger.error(`Failed to resolve security event: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getStatistics(
    filter: Omit<SecurityEventFilter, 'isResolved'> = {},
    dateRange?: { from: Date; to: Date },
  ): Promise<SecurityEventStats> {
    try {
      const whereCondition = this.buildWhereCondition({
        ...filter,
        dateFrom: dateRange?.from,
        dateTo: dateRange?.to,
      });

      const [
        totalEvents,
        unresolvedEvents,
        criticalEvents,
        highSeverityEvents,
        recentEvents,
        eventsByType,
        eventsBySeverity,
        eventsByPlatform,
      ] = await Promise.all([
        // Total events
        this.prisma.securityEvent.count({
          where: whereCondition,
        }),

        // Unresolved events
        this.prisma.securityEvent.count({
          where: {
            ...whereCondition,
            isResolved: false,
          },
        }),

        // Critical events
        this.prisma.securityEvent.count({
          where: {
            ...whereCondition,
            severity: SecuritySeverity.CRITICAL,
          },
        }),

        // High severity events
        this.prisma.securityEvent.count({
          where: {
            ...whereCondition,
            severity: SecuritySeverity.HIGH,
          },
        }),

        // Recent events (last 24 hours)
        this.prisma.securityEvent.count({
          where: {
            ...whereCondition,
            occurredAt: {
              gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
            },
          },
        }),

        // Events by type
        this.prisma.securityEvent.groupBy({
          where: whereCondition,
          by: ['eventType'],
          _count: { eventType: true },
        }),

        // Events by severity
        this.prisma.securityEvent.groupBy({
          where: whereCondition,
          by: ['severity'],
          _count: { severity: true },
        }),

        // Events by platform
        this.prisma.securityEvent.groupBy({
          where: {
            ...whereCondition,
            platform: { not: null },
          },
          by: ['platform'],
          _count: { platform: true },
        }),
      ]);

      // Initialize stats objects
      const eventsByTypeMap: Record<SecurityEventType, number> = {} as any;
      Object.values(SecurityEventType).forEach(type => {
        eventsByTypeMap[type] = 0;
      });

      const eventsBySeverityMap: Record<SecuritySeverity, number> = {} as any;
      Object.values(SecuritySeverity).forEach(severity => {
        eventsBySeverityMap[severity] = 0;
      });

      const eventsByPlatformMap: Record<PlatformType, number> = {} as any;
      Object.values(PlatformType).forEach(platform => {
        eventsByPlatformMap[platform] = 0;
      });

      // Populate stats
      eventsByType.forEach(stat => {
        eventsByTypeMap[stat.eventType] = stat._count.eventType;
      });

      eventsBySeverity.forEach(stat => {
        eventsBySeverityMap[stat.severity] = stat._count.severity;
      });

      eventsByPlatform.forEach(stat => {
        if (stat.platform) {
          eventsByPlatformMap[stat.platform] = stat._count.platform;
        }
      });

      return {
        totalEvents,
        unresolvedEvents,
        criticalEvents,
        highSeverityEvents,
        recentEvents,
        eventsByType: eventsByTypeMap,
        eventsBySeverity: eventsBySeverityMap,
        eventsByPlatform: eventsByPlatformMap,
      };
    } catch (error) {
      this.logger.error(`Failed to get security statistics: ${error.message}`, error.stack);
      throw error;
    }
  }

  async cleanupOldEvents(): Promise<{ deletedCount: number }> {
    try {
      const retentionDays = this.configService.get<number>('security.eventRetentionDays', 365);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      // Delete old resolved events (keep unresolved events regardless of age)
      const result = await this.prisma.securityEvent.deleteMany({
        where: {
          occurredAt: {
            lt: cutoffDate,
          },
          isResolved: true,
          severity: {
            not: SecuritySeverity.CRITICAL, // Never delete critical events
          },
        },
      });

      this.logger.debug(`Cleaned up ${result.count} old security events`);

      return { deletedCount: result.count };
    } catch (error) {
      this.logger.error(`Failed to cleanup old security events: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getAnomalousActivity(
    userId?: string,
    lookbackHours: number = 24,
  ): Promise<{
    suspiciousLogins: SecurityEvent[];
    multipleFailedAttempts: SecurityEvent[];
    unusualPlatforms: SecurityEvent[];
    rapidSuccession: SecurityEvent[];
  }> {
    try {
      const since = new Date(Date.now() - lookbackHours * 60 * 60 * 1000);
      const whereBase: any = {
        occurredAt: { gte: since },
      };

      if (userId) {
        whereBase.userId = userId;
      }

      const [suspiciousLogins, multipleFailedAttempts, unusualPlatforms, rapidSuccession] = await Promise.all([
        // Suspicious login events
        this.prisma.securityEvent.findMany({
          where: {
            ...whereBase,
            eventType: SecurityEventType.SUSPICIOUS_ACTIVITY,
          },
          orderBy: { occurredAt: 'desc' },
          take: 20,
        }),

        // Multiple failed login attempts
        this.prisma.securityEvent.findMany({
          where: {
            ...whereBase,
            eventType: SecurityEventType.LOGIN_FAILURE,
          },
          orderBy: { occurredAt: 'desc' },
          take: 50,
        }),

        // Unusual platform access
        this.prisma.securityEvent.findMany({
          where: {
            ...whereBase,
            eventType: SecurityEventType.LOGIN_SUCCESS,
            metadata: {
              path: ['unusualPlatform'],
              equals: true,
            },
          },
          orderBy: { occurredAt: 'desc' },
          take: 20,
        }),

        // Events in rapid succession
        this.prisma.securityEvent.findMany({
          where: {
            ...whereBase,
            eventType: {
              in: [
                SecurityEventType.LOGIN_SUCCESS,
                SecurityEventType.LOGIN_FAILURE,
                SecurityEventType.PASSWORD_CHANGED,
                SecurityEventType.DEVICE_REGISTERED,
              ],
            },
          },
          orderBy: { occurredAt: 'desc' },
          take: 100,
        }),
      ]);

      // Filter rapid succession events (more than 5 events in 5 minutes)
      const rapidEvents = this.findRapidSuccessionEvents(rapidSuccession, 5, 5 * 60 * 1000);

      return {
        suspiciousLogins,
        multipleFailedAttempts,
        unusualPlatforms,
        rapidSuccession: rapidEvents,
      };
    } catch (error) {
      this.logger.error(`Failed to get anomalous activity: ${error.message}`, error.stack);
      throw error;
    }
  }

  private buildWhereCondition(filter: SecurityEventFilter): any {
    const where: any = {};

    if (filter.userId) {
      where.userId = filter.userId;
    }

    if (filter.eventType) {
      where.eventType = filter.eventType;
    }

    if (filter.severity) {
      where.severity = filter.severity;
    }

    if (filter.platform) {
      where.platform = filter.platform;
    }

    if (filter.deviceId) {
      where.deviceId = filter.deviceId;
    }

    if (filter.ipAddress) {
      where.ipAddress = filter.ipAddress;
    }

    if (filter.isResolved !== undefined) {
      where.isResolved = filter.isResolved;
    }

    if (filter.dateFrom || filter.dateTo) {
      where.occurredAt = {};
      if (filter.dateFrom) {
        where.occurredAt.gte = filter.dateFrom;
      }
      if (filter.dateTo) {
        where.occurredAt.lte = filter.dateTo;
      }
    }

    return where;
  }

  private logToApplicationLogger(event: SecurityEvent): void {
    const logMessage = `Security Event [${event.eventType}] - ${event.description}`;
    const context = {
      eventId: event.id,
      userId: event.userId,
      severity: event.severity,
      platform: event.platform,
      ipAddress: event.ipAddress,
      metadata: event.metadata,
    };

    switch (event.severity) {
      case SecuritySeverity.CRITICAL:
        this.logger.error(logMessage, context);
        break;
      case SecuritySeverity.HIGH:
        this.logger.warn(logMessage, context);
        break;
      case SecuritySeverity.MEDIUM:
        this.logger.log(logMessage, context);
        break;
      case SecuritySeverity.LOW:
        this.logger.debug(logMessage, context);
        break;
      default:
        this.logger.log(logMessage, context);
    }
  }

  private shouldNotify(severity: SecuritySeverity, eventType: SecurityEventType): boolean {
    const criticalEvents = [
      SecurityEventType.DATA_BREACH_DETECTED,
      SecurityEventType.UNAUTHORIZED_ACCESS,
      SecurityEventType.PRIVILEGE_ESCALATION,
      SecurityEventType.SUSPICIOUS_ACTIVITY,
    ];

    const highSeverityEvents = [
      SecurityEventType.ACCOUNT_LOCKED,
      SecurityEventType.DEVICE_REVOKED,
      SecurityEventType.PASSWORD_RESET,
    ];

    return (
      severity === SecuritySeverity.CRITICAL ||
      (severity === SecuritySeverity.HIGH && highSeverityEvents.includes(eventType as any)) ||
      criticalEvents.includes(eventType as any)
    );
  }

  private async sendSecurityNotification(event: SecurityEvent): Promise<void> {
    try {
      // Log high-priority security notification (Redis pub/sub removed)
      this.logger.warn(`Security alert: ${event.eventType} - ${event.severity} - ${event.description}`);

      // Here you could also integrate with external alerting systems
      // like email notifications, Slack, PagerDuty, etc.
      
      this.logger.log(`Security notification sent for event: ${event.id}`);
    } catch (error) {
      this.logger.error(`Failed to send security notification: ${error.message}`, error.stack);
    }
  }

  private findRapidSuccessionEvents(
    events: SecurityEvent[],
    maxEvents: number,
    timeWindowMs: number,
  ): SecurityEvent[] {
    const rapidEvents: SecurityEvent[] = [];
    const eventsByUser = new Map<string, SecurityEvent[]>();

    // Group events by user
    events.forEach(event => {
      if (event.userId) {
        if (!eventsByUser.has(event.userId)) {
          eventsByUser.set(event.userId, []);
        }
        eventsByUser.get(event.userId)!.push(event);
      }
    });

    // Find rapid succession events for each user
    eventsByUser.forEach(userEvents => {
      userEvents.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());

      for (let i = 0; i < userEvents.length - maxEvents + 1; i++) {
        const startTime = userEvents[i + maxEvents - 1].occurredAt.getTime();
        const endTime = userEvents[i].occurredAt.getTime();

        if (endTime - startTime <= timeWindowMs) {
          rapidEvents.push(...userEvents.slice(i, i + maxEvents));
        }
      }
    });

    return rapidEvents;
  }
}