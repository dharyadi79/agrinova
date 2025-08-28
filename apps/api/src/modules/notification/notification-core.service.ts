import { Injectable, Logger } from '@nestjs/common';
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { UnitOfWork } from '../core/database/unit-of-work.service';
import { LoggingCoreService } from '../core/logging/logging-core.service';
import { FirebaseService } from '../../infrastructure/firebase/firebase.service';
import { HarvestCreatedEvent } from '../harvest/events/harvest-created.event';
import { HarvestApprovedEvent, HarvestRejectedEvent } from '../harvest/events/harvest-approved.event';
import { UserRole } from '../../types/user-roles.enum';

export interface NotificationTemplate {
  type: string;
  title: string;
  body: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  channels: NotificationChannel[];
  data?: Record<string, any>;
}

export enum NotificationChannel {
  WEBSOCKET = 'websocket',
  PUSH = 'push',
  EMAIL = 'email',
  SMS = 'sms',
  IN_APP = 'in_app'
}

export enum NotificationType {
  HARVEST_PENDING = 'harvest_pending',
  HARVEST_APPROVED = 'harvest_approved',
  HARVEST_REJECTED = 'harvest_rejected',
  GATE_CHECK_ALERT = 'gate_check_alert',
  SYSTEM_ALERT = 'system_alert',
  APPROVAL_REMINDER = 'approval_reminder',
  SYNC_COMPLETED = 'sync_completed',
  SYNC_FAILED = 'sync_failed'
}

@Injectable()
export class NotificationCoreService {
  private readonly logger = new Logger(NotificationCoreService.name);

  // Notification templates
  private readonly templates: Map<NotificationType, NotificationTemplate> = new Map([
    [NotificationType.HARVEST_PENDING, {
      type: NotificationType.HARVEST_PENDING,
      title: '🌴 Panen Baru Menunggu Persetujuan',
      body: 'Panen {{panenNumber}} dari Mandor {{mandorName}} di Blok {{blockName}} menunggu persetujuan Anda.',
      priority: 'HIGH',
      channels: [NotificationChannel.WEBSOCKET, NotificationChannel.PUSH, NotificationChannel.IN_APP],
      data: {
        action: 'view_approval',
        soundName: 'harvest_notification.mp3'
      }
    }],
    [NotificationType.HARVEST_APPROVED, {
      type: NotificationType.HARVEST_APPROVED,
      title: '✅ Panen Disetujui',
      body: 'Panen {{panenNumber}} Anda telah disetujui oleh Asisten {{asistenName}}.',
      priority: 'NORMAL',
      channels: [NotificationChannel.WEBSOCKET, NotificationChannel.PUSH, NotificationChannel.IN_APP],
      data: {
        action: 'view_harvest'
      }
    }],
    [NotificationType.HARVEST_REJECTED, {
      type: NotificationType.HARVEST_REJECTED,
      title: '❌ Panen Ditolak',
      body: 'Panen {{panenNumber}} Anda ditolak. Alasan: {{rejectionReason}}',
      priority: 'HIGH',
      channels: [NotificationChannel.WEBSOCKET, NotificationChannel.PUSH, NotificationChannel.IN_APP],
      data: {
        action: 'view_harvest',
        soundName: 'rejection_notification.mp3'
      }
    }],
    [NotificationType.GATE_CHECK_ALERT, {
      type: NotificationType.GATE_CHECK_ALERT,
      title: '🚛 Alert Gate Check',
      body: 'Truck {{truckPlate}} dengan driver {{driverName}} {{gateType}} gate. Estimasi muatan: {{estimatedLoad}} ton.',
      priority: 'HIGH',
      channels: [NotificationChannel.WEBSOCKET, NotificationChannel.PUSH, NotificationChannel.IN_APP],
      data: {
        action: 'view_gate_check',
        soundName: 'gate_alert.mp3'
      }
    }],
    [NotificationType.SYNC_COMPLETED, {
      type: NotificationType.SYNC_COMPLETED,
      title: '🔄 Sinkronisasi Berhasil',
      body: 'Data berhasil disinkronkan. {{successCount}} dari {{totalCount}} data berhasil diproses.',
      priority: 'LOW',
      channels: [NotificationChannel.IN_APP],
      data: {
        action: 'view_sync_status'
      }
    }],
    [NotificationType.SYNC_FAILED, {
      type: NotificationType.SYNC_FAILED,
      title: '⚠️ Sinkronisasi Gagal',
      body: 'Beberapa data gagal disinkronkan. Silakan coba lagi atau hubungi support.',
      priority: 'HIGH',
      channels: [NotificationChannel.WEBSOCKET, NotificationChannel.PUSH, NotificationChannel.IN_APP],
      data: {
        action: 'view_sync_status',
        soundName: 'error_notification.mp3'
      }
    }]
  ]);

  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly loggingService: LoggingCoreService,
    private readonly firebaseService: FirebaseService
  ) {}

  /**
   * Send notification to specific user with multiple channels
   */
  async sendNotification(
    userId: string,
    type: NotificationType,
    data: Record<string, any>,
    options?: {
      priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
      channels?: NotificationChannel[];
      scheduleAt?: Date;
      expiresAt?: Date;
    }
  ): Promise<void> {
    try {
      const template = this.templates.get(type);
      if (!template) {
        throw new Error(`Unknown notification type: ${type}`);
      }

      // Get user details
      const user = await this.getUserWithPreferences(userId);
      if (!user) {
        this.logger.warn(`User not found: ${userId}`);
        return;
      }

      // Apply user preferences and filters
      const effectiveChannels = this.filterChannelsByUserPreferences(
        options?.channels || template.channels,
        user.notificationPreferences
      );

      if (effectiveChannels.length === 0) {
        this.logger.debug(`No channels available for user ${userId}, type ${type}`);
        return;
      }

      // Build notification content
      const notification = {
        id: crypto.randomUUID(),
        userId,
        type,
        title: this.interpolateTemplate(template.title, data),
        body: this.interpolateTemplate(template.body, data),
        priority: options?.priority || template.priority,
        data: { ...template.data, ...data },
        channels: effectiveChannels,
        createdAt: new Date(),
        scheduleAt: options?.scheduleAt,
        expiresAt: options?.expiresAt
      };

      // Store notification in database
      await this.storeNotification(notification);

      // Send through each channel
      await Promise.allSettled(
        effectiveChannels.map(channel => this.sendThroughChannel(channel, user, notification))
      );

      // Log notification sent
      await this.loggingService.auditLog({
        level: 'info',
        action: 'NOTIFICATION_SENT',
        entityType: 'Notification',
        entityId: notification.id,
        userId,
        message: `Notification sent: ${type}`,
        newValues: {
          type,
          channels: effectiveChannels,
          priority: notification.priority
        }
      });

    } catch (error) {
      this.logger.error(`Failed to send notification to ${userId}:`, error);
      
      await this.loggingService.log({
        level: 'error',
        message: `Notification failed: ${type} to ${userId}`,
        context: 'NotificationService',
        userId,
        metadata: { type, error: error.message }
      });
    }
  }

  /**
   * Send notification to multiple users based on roles and scope
   */
  async sendBulkNotification(
    criteria: {
      roles?: UserRole[];
      companyId?: string;
      estateId?: string;
      divisiId?: string;
      excludeUserIds?: string[];
    },
    type: NotificationType,
    data: Record<string, any>,
    options?: {
      priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
      channels?: NotificationChannel[];
      batchSize?: number;
    }
  ): Promise<{ sentCount: number; failedCount: number }> {
    const batchSize = options?.batchSize || 50;
    let sentCount = 0;
    let failedCount = 0;

    try {
      // Get target users
      const users = await this.getTargetUsers(criteria);
      this.logger.log(`Sending bulk notification to ${users.length} users`);

      // Process in batches
      for (let i = 0; i < users.length; i += batchSize) {
        const batch = users.slice(i, i + batchSize);
        
        const promises = batch.map(async (user) => {
          try {
            await this.sendNotification(user.id, type, data, options);
            return { success: true };
          } catch (error) {
            this.logger.error(`Failed to send notification to ${user.id}:`, error);
            return { success: false, error: error.message };
          }
        });

        const results = await Promise.allSettled(promises);
        
        for (const result of results) {
          if (result.status === 'fulfilled' && result.value.success) {
            sentCount++;
          } else {
            failedCount++;
          }
        }
      }

      return { sentCount, failedCount };
    } catch (error) {
      this.logger.error('Bulk notification failed:', error);
      throw error;
    }
  }

  /**
   * Send through specific notification channel
   */
  private async sendThroughChannel(
    channel: NotificationChannel,
    user: any,
    notification: any
  ): Promise<void> {
    switch (channel) {
      case NotificationChannel.WEBSOCKET:
        await this.sendWebSocketNotification(user, notification);
        break;
      
      case NotificationChannel.PUSH:
        await this.sendPushNotification(user, notification);
        break;
      
      case NotificationChannel.EMAIL:
        await this.sendEmailNotification(user, notification);
        break;
      
      case NotificationChannel.SMS:
        await this.sendSMSNotification(user, notification);
        break;
      
      case NotificationChannel.IN_APP:
        // Already stored in database, no additional action needed
        break;
      
      default:
        this.logger.warn(`Unknown notification channel: ${channel}`);
    }
  }

  /**
   * Send WebSocket notification for real-time updates (Redis removed)
   */
  private async sendWebSocketNotification(user: any, notification: any): Promise<void> {
    try {
      // WebSocket notifications would now need to use a different mechanism
      // For now, just log that this feature is disabled
      this.logger.debug(`WebSocket notification disabled (Redis removed) for ${user.id}: ${notification.title}`);
    } catch (error) {
      this.logger.error(`WebSocket notification failed for ${user.id}:`, error);
      throw error;
    }
  }

  /**
   * Send push notification through Firebase
   */
  private async sendPushNotification(user: any, notification: any): Promise<void> {
    try {
      // Extract FCM tokens from user devices
      const fcmTokens = user.userDevices
        ?.filter(device => device.fcmToken)
        .map(device => device.fcmToken) || [];
        
      if (fcmTokens.length === 0) {
        this.logger.debug(`No FCM tokens for user ${user.id}`);
        return;
      }

      await this.firebaseService.sendToDevices(
        fcmTokens,
        {
          title: notification.title,
          body: notification.body,
          data: {
            ...notification.data,
            notificationId: notification.id,
            type: notification.type
          }
        }
      );
    } catch (error) {
      this.logger.error(`Push notification failed for ${user.id}:`, error);
      throw error;
    }
  }

  /**
   * Send email notification
   */
  private async sendEmailNotification(user: any, notification: any): Promise<void> {
    // Email notification implementation would go here
    // For now, just log
    this.logger.debug(`Email notification for ${user.id}: ${notification.title}`);
  }

  /**
   * Send SMS notification
   */
  private async sendSMSNotification(user: any, notification: any): Promise<void> {
    // SMS notification implementation would go here
    // For now, just log
    this.logger.debug(`SMS notification for ${user.id}: ${notification.title}`);
  }

  /**
   * Store notification in database
   */
  private async storeNotification(notification: any): Promise<void> {
    await this.unitOfWork.transaction(async (tx) => {
      await tx.notification.create({
        data: {
          id: notification.id,
          userId: notification.userId,
          type: notification.type,
          title: notification.title,
          body: notification.body,
          priority: notification.priority,
          data: JSON.stringify(notification.data),
          channels: JSON.stringify(notification.channels),
          isRead: false,
          createdAt: notification.createdAt,
          scheduleAt: notification.scheduleAt,
          expiresAt: notification.expiresAt
        }
      });
    });
  }

  /**
   * Get user with notification preferences
   */
  private async getUserWithPreferences(userId: string): Promise<any> {
    return await this.unitOfWork.transaction(async (tx) => {
      return tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          userDevices: {
            where: {
              isActive: true,
              pushNotificationsEnabled: true
            },
            select: {
              fcmToken: true
            }
          }
        }
      });
    });
  }

  /**
   * Get target users based on criteria
   */
  private async getTargetUsers(criteria: {
    roles?: UserRole[];
    companyId?: string;
    estateId?: string;
    divisiId?: string;
    excludeUserIds?: string[];
  }): Promise<any[]> {
    return await this.unitOfWork.transaction(async (tx) => {
      const where: any = {
        isActive: true
      };

      if (criteria.roles && criteria.roles.length > 0) {
        where.role = { in: criteria.roles };
      }

      if (criteria.companyId) {
        where.companyId = criteria.companyId;
      }

      if (criteria.excludeUserIds && criteria.excludeUserIds.length > 0) {
        where.id = { notIn: criteria.excludeUserIds };
      }

      // Add estate/divisi filtering logic based on user assignments
      if (criteria.estateId || criteria.divisiId) {
        where.OR = [
          // Direct company match
          { companyId: criteria.companyId },
          // Estate assignments
          criteria.estateId ? {
            estateAssignments: {
              some: {
                estateId: criteria.estateId,
                isActive: true
              }
            }
          } : undefined,
          // Divisi assignments  
          criteria.divisiId ? {
            divisiAssignments: {
              some: {
                divisiId: criteria.divisiId,
                isActive: true
              }
            }
          } : undefined
        ].filter(Boolean);
      }

      return tx.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          userDevices: {
            where: {
              isActive: true,
              pushNotificationsEnabled: true
            },
            select: {
              fcmToken: true
            }
          }
        }
      });
    });
  }

  /**
   * Filter channels based on user preferences
   */
  private filterChannelsByUserPreferences(
    channels: NotificationChannel[],
    preferences: any
  ): NotificationChannel[] {
    if (!preferences) return channels;

    return channels.filter(channel => {
      switch (channel) {
        case NotificationChannel.PUSH:
          return preferences.enablePushNotifications !== false;
        case NotificationChannel.EMAIL:
          return preferences.enableEmailNotifications !== false;
        case NotificationChannel.SMS:
          return preferences.enableSmsNotifications !== false;
        default:
          return true; // WebSocket and in-app always enabled
      }
    });
  }

  /**
   * Interpolate template with data
   */
  private interpolateTemplate(template: string, data: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return data[key]?.toString() || match;
    });
  }

  /**
   * Get Android notification channel ID
   */
  private getAndroidChannelId(type: NotificationType): string {
    const channelMap = {
      [NotificationType.HARVEST_PENDING]: 'harvest_approval',
      [NotificationType.HARVEST_APPROVED]: 'harvest_status',
      [NotificationType.HARVEST_REJECTED]: 'harvest_status',
      [NotificationType.GATE_CHECK_ALERT]: 'gate_alerts',
      [NotificationType.SYSTEM_ALERT]: 'system_alerts',
      [NotificationType.SYNC_COMPLETED]: 'sync_status',
      [NotificationType.SYNC_FAILED]: 'sync_status'
    };

    return channelMap[type] || 'general';
  }
}

// Event Handlers for automatic notifications
@EventsHandler(HarvestCreatedEvent)
export class HarvestCreatedEventHandler implements IEventHandler<HarvestCreatedEvent> {
  constructor(private readonly notificationService: NotificationCoreService) {}

  async handle(event: HarvestCreatedEvent): Promise<void> {
    // Notify Asisten about pending harvest approval
    await this.notificationService.sendBulkNotification(
      {
        roles: [UserRole.ASISTEN],
        companyId: event.companyId,
        // Get divisiId from block relationship - would need to fetch this
      },
      NotificationType.HARVEST_PENDING,
      {
        panenNumber: event.panenNumber,
        mandorName: 'Mandor Name', // Would fetch from event or database
        blockName: 'Block Name',  // Would fetch from event or database
        harvestId: event.harvestId,
        totalTBS: event.totalTBS,
        totalWeight: event.totalWeight
      },
      {
        priority: 'HIGH',
        channels: [NotificationChannel.WEBSOCKET, NotificationChannel.PUSH, NotificationChannel.IN_APP]
      }
    );
  }
}

@EventsHandler(HarvestApprovedEvent)
export class HarvestApprovedEventHandler implements IEventHandler<HarvestApprovedEvent> {
  constructor(private readonly notificationService: NotificationCoreService) {}

  async handle(event: HarvestApprovedEvent): Promise<void> {
    // Notify Mandor about harvest approval
    await this.notificationService.sendNotification(
      event.mandorId,
      NotificationType.HARVEST_APPROVED,
      {
        panenNumber: event.panenNumber,
        asistenName: 'Asisten Name', // Would fetch from database
        harvestId: event.harvestId,
        approvalNotes: event.approvalNotes
      },
      {
        priority: 'NORMAL',
        channels: [NotificationChannel.WEBSOCKET, NotificationChannel.PUSH, NotificationChannel.IN_APP]
      }
    );
  }
}

@EventsHandler(HarvestRejectedEvent)
export class HarvestRejectedEventHandler implements IEventHandler<HarvestRejectedEvent> {
  constructor(private readonly notificationService: NotificationCoreService) {}

  async handle(event: HarvestRejectedEvent): Promise<void> {
    // Notify Mandor about harvest rejection
    await this.notificationService.sendNotification(
      event.mandorId,
      NotificationType.HARVEST_REJECTED,
      {
        panenNumber: event.panenNumber,
        asistenName: 'Asisten Name', // Would fetch from database
        harvestId: event.harvestId,
        rejectionReason: event.rejectionReason,
        requiredCorrections: event.requiredCorrections
      },
      {
        priority: 'HIGH',
        channels: [NotificationChannel.WEBSOCKET, NotificationChannel.PUSH, NotificationChannel.IN_APP]
      }
    );
  }
}