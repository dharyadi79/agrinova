import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

export interface LogEntry {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  context?: string;
  userId?: string;
  companyId?: string;
  metadata?: Record<string, any>;
  timestamp?: Date;
}

export interface AuditLogEntry {
  level: 'debug' | 'info' | 'warn' | 'error';
  action: string;
  entityType: string;
  entityId: string;
  userId: string;
  message?: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  timestamp?: Date;
}

@Injectable()
export class LoggingCoreService {
  private readonly logger = new Logger(LoggingCoreService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Log application events with structured data
   */
  async log(entry: LogEntry): Promise<void> {
    const { level, message, context, userId, companyId, metadata, timestamp } = entry;

    // Console logging
    const logMethod = this.logger[level] || this.logger.log;
    logMethod.call(this.logger, message, context);

    // Database logging for important events
    if (level === 'error' || level === 'warn') {
      try {
        await this.prisma.systemLog.create({
          data: {
            level,
            message,
            context: context || 'Application',
            userId,
            companyId,
            metadata: metadata ? JSON.stringify(metadata) : null,
            timestamp: timestamp || new Date(),
          }
        });
      } catch (error) {
        // Don't let logging errors break the application
        console.error('Failed to save log to database:', error);
      }
    }
  }

  /**
   * Log audit events for compliance and security
   */
  async auditLog(entry: AuditLogEntry): Promise<void> {
    const {
      action,
      entityType,
      entityId,
      oldValues,
      newValues,
      userId,
      ipAddress,
      userAgent,
      message,
      timestamp
    } = entry;

    try {
      await this.prisma.auditLog.create({
        data: {
          operation: action,
          tableName: entityType,
          recordId: entityId,
          oldValues: oldValues ? oldValues : null,
          newValues: newValues ? newValues : null,
          userId,
          ipAddress,
          userAgent,
          timestamp: timestamp || new Date(),
        }
      });

      // Also log to application logger
      await this.log({
        level: 'info',
        message: `Audit: ${action} ${entityType} ${entityId}`,
        context: 'AuditLog',
        userId,
        metadata: { action, entityType, entityId }
      });
    } catch (error) {
      console.error('Failed to save audit log:', error);
      // Still log to console for debugging
      this.logger.error(
        `Audit Log Failed: ${action} ${entityType} ${entityId}`,
        error.stack
      );
    }
  }

  /**
   * Log user activity for analytics and monitoring
   */
  async logUserActivity(
    userId: string,
    action: string,
    entityType?: string,
    entityId?: string,
    details?: Record<string, any>
  ): Promise<void> {
    try {
      await this.prisma.userActivityLog.create({
        data: {
          userId,
          action,
          entityType: entityType || 'Unknown',
          entityId,
          details: details ? JSON.stringify(details) : null,
          timestamp: new Date(),
        }
      });
    } catch (error) {
      console.error('Failed to log user activity:', error);
    }
  }

  /**
   * Log security events for monitoring threats
   */
  async logSecurityEvent(
    type: 'LOGIN_SUCCESS' | 'LOGIN_FAILURE' | 'LOGOUT' | 'PASSWORD_CHANGED' | 'SUSPICIOUS_ACTIVITY',
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'MEDIUM',
    description: string,
    userId?: string,
    details?: {
      ipAddress?: string;
      userAgent?: string;
      deviceId?: string;
      platform?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<void> {
    const { ipAddress, userAgent, deviceId, platform, metadata } = details || {};

    try {
      await this.prisma.securityEvent.create({
        data: {
          eventType: type,
          severity,
          description,
          userId,
          ipAddress,
          userAgent,
          deviceId,
          platform: platform as any,
          metadata: metadata ? metadata : null,
        }
      });

      // Also log critical security events to application logger
      if (['LOGIN_FAILURE', 'SUSPICIOUS_ACTIVITY'].includes(type)) {
        await this.log({
          level: 'warn',
          message: `Security Event: ${type}${userId ? ` for user ${userId}` : ''}`,
          context: 'Security',
          userId,
          metadata: { type, ipAddress, userAgent, deviceId, platform }
        });
      }
    } catch (error) {
      console.error('Failed to log security event:', error);
    }
  }

  /**
   * Get logs for analysis (with pagination)
   */
  async getLogs(
    filters: {
      level?: string;
      context?: string;
      userId?: string;
      companyId?: string;
      startDate?: Date;
      endDate?: Date;
    },
    pagination: { page: number; limit: number } = { page: 1, limit: 50 }
  ) {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const where: any = {};
    
    if (filters.level) where.level = filters.level;
    if (filters.context) where.context = filters.context;
    if (filters.userId) where.userId = filters.userId;
    if (filters.companyId) where.companyId = filters.companyId;
    if (filters.startDate || filters.endDate) {
      where.timestamp = {};
      if (filters.startDate) where.timestamp.gte = filters.startDate;
      if (filters.endDate) where.timestamp.lte = filters.endDate;
    }

    const [logs, total] = await Promise.all([
      this.prisma.systemLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.systemLog.count({ where })
    ]);

    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get audit logs for compliance reporting
   */
  async getAuditLogs(
    filters: {
      action?: string;
      entityType?: string;
      userId?: string;
      companyId?: string;
      startDate?: Date;
      endDate?: Date;
    },
    pagination: { page: number; limit: number } = { page: 1, limit: 50 }
  ) {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const where: any = {};
    
    if (filters.action) where.action = filters.action;
    if (filters.entityType) where.entityType = filters.entityType;
    if (filters.userId) where.userId = filters.userId;
    if (filters.companyId) where.companyId = filters.companyId;
    if (filters.startDate || filters.endDate) {
      where.timestamp = {};
      if (filters.startDate) where.timestamp.gte = filters.startDate;
      if (filters.endDate) where.timestamp.lte = filters.endDate;
    }

    const [auditLogs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
        include: {
          user: {
            select: { id: true, fullName: true, email: true }
          }
        }
      }),
      this.prisma.auditLog.count({ where })
    ]);

    return {
      auditLogs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }
}