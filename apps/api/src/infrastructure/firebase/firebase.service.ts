import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

export interface PushNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
  imageUrl?: string;
}

export interface NotificationTarget {
  token?: string;
  tokens?: string[];
  topic?: string;
  condition?: string;
}

@Injectable()
export class FirebaseService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseService.name);
  private app: admin.app.App;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    try {
      const projectId = this.configService.get('firebase.projectId');
      const privateKey = this.configService.get('firebase.privateKey');
      const clientEmail = this.configService.get('firebase.clientEmail');

      // Try to use firebase.json file first
      try {
        const firebaseConfigPath = './firebase.json';
        this.app = admin.initializeApp({
          credential: admin.credential.cert(firebaseConfigPath),
        });
        this.logger.log('Firebase Admin SDK initialized successfully using firebase.json');
        return;
      } catch (fileError) {
        this.logger.debug('firebase.json not found, falling back to environment variables');
      }

      // Fallback to environment variables
      if (!projectId || !privateKey || !clientEmail) {
        this.logger.warn('Firebase configuration not found. Push notifications will be disabled.');
        return;
      }

      // Initialize Firebase Admin SDK with environment variables
      this.app = admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          privateKey: privateKey.replace(/\\n/g, '\n'),
          clientEmail,
        }),
      });

      this.logger.log('Firebase Admin SDK initialized successfully using environment variables');
    } catch (error) {
      this.logger.error('Failed to initialize Firebase Admin SDK:', error);
    }
  }

  // Send push notification to single device
  async sendToDevice(
    token: string,
    payload: PushNotificationPayload,
    options?: admin.messaging.MessagingOptions,
  ): Promise<string> {
    if (!this.app) {
      throw new Error('Firebase not initialized');
    }

    try {
      const message: admin.messaging.Message = {
        token,
        notification: {
          title: payload.title,
          body: payload.body,
          imageUrl: payload.imageUrl,
        },
        data: payload.data,
        android: {
          priority: 'high',
          notification: {
            channelId: 'agrinova_notifications',
            priority: 'high',
            defaultSound: true,
            defaultVibrateTimings: true,
          },
        },
        apns: {
          payload: {
            aps: {
              alert: {
                title: payload.title,
                body: payload.body,
              },
              sound: 'default',
              badge: 1,
            },
          },
        },
        ...options,
      };

      const response = await admin.messaging().send(message);
      this.logger.debug(`Push notification sent successfully: ${response}`);
      return response;
    } catch (error) {
      this.logger.error('Failed to send push notification:', error);
      throw error;
    }
  }

  // Send push notification to multiple devices
  async sendToDevices(
    tokens: string[],
    payload: PushNotificationPayload,
    options?: admin.messaging.MessagingOptions,
  ): Promise<admin.messaging.BatchResponse> {
    if (!this.app) {
      throw new Error('Firebase not initialized');
    }

    try {
      const message: admin.messaging.MulticastMessage = {
        tokens,
        notification: {
          title: payload.title,
          body: payload.body,
          imageUrl: payload.imageUrl,
        },
        data: payload.data,
        android: {
          priority: 'high',
          notification: {
            channelId: 'agrinova_notifications',
            priority: 'high',
            defaultSound: true,
            defaultVibrateTimings: true,
          },
        },
        apns: {
          payload: {
            aps: {
              alert: {
                title: payload.title,
                body: payload.body,
              },
              sound: 'default',
              badge: 1,
            },
          },
        },
        ...options,
      };

      const response = await admin.messaging().sendEachForMulticast(message);
      this.logger.debug(`Push notifications sent to ${tokens.length} devices. Success: ${response.successCount}, Failure: ${response.failureCount}`);
      
      // Log failed tokens for cleanup
      if (response.failureCount > 0) {
        response.responses.forEach((resp, index) => {
          if (!resp.success) {
            this.logger.warn(`Failed to send to token ${tokens[index]}: ${resp.error?.message}`);
          }
        });
      }

      return response;
    } catch (error) {
      this.logger.error('Failed to send push notifications:', error);
      throw error;
    }
  }

  // Send to topic
  async sendToTopic(
    topic: string,
    payload: PushNotificationPayload,
    options?: admin.messaging.MessagingOptions,
  ): Promise<string> {
    if (!this.app) {
      throw new Error('Firebase not initialized');
    }

    try {
      const message: admin.messaging.Message = {
        topic,
        notification: {
          title: payload.title,
          body: payload.body,
          imageUrl: payload.imageUrl,
        },
        data: payload.data,
        ...options,
      };

      const response = await admin.messaging().send(message);
      this.logger.debug(`Push notification sent to topic ${topic}: ${response}`);
      return response;
    } catch (error) {
      this.logger.error(`Failed to send push notification to topic ${topic}:`, error);
      throw error;
    }
  }

  // Subscribe device to topic
  async subscribeToTopic(tokens: string[], topic: string): Promise<admin.messaging.MessagingTopicManagementResponse> {
    if (!this.app) {
      throw new Error('Firebase not initialized');
    }

    try {
      const response = await admin.messaging().subscribeToTopic(tokens, topic);
      this.logger.debug(`Subscribed ${tokens.length} devices to topic ${topic}. Success: ${response.successCount}, Failure: ${response.failureCount}`);
      return response;
    } catch (error) {
      this.logger.error(`Failed to subscribe devices to topic ${topic}:`, error);
      throw error;
    }
  }

  // Unsubscribe device from topic
  async unsubscribeFromTopic(tokens: string[], topic: string): Promise<admin.messaging.MessagingTopicManagementResponse> {
    if (!this.app) {
      throw new Error('Firebase not initialized');
    }

    try {
      const response = await admin.messaging().unsubscribeFromTopic(tokens, topic);
      this.logger.debug(`Unsubscribed ${tokens.length} devices from topic ${topic}. Success: ${response.successCount}, Failure: ${response.failureCount}`);
      return response;
    } catch (error) {
      this.logger.error(`Failed to unsubscribe devices from topic ${topic}:`, error);
      throw error;
    }
  }

  // Validate FCM token
  async validateToken(token: string): Promise<boolean> {
    try {
      await admin.messaging().send({
        token,
        notification: {
          title: 'Test',
          body: 'Test',
        },
      }, true); // dry run
      return true;
    } catch (error) {
      return false;
    }
  }

  // Send notification for Agrinova specific events
  async sendPanenNotification(
    userTokens: string[],
    type: 'pending' | 'approved' | 'rejected',
    panenData: any,
  ): Promise<admin.messaging.BatchResponse> {
    const titles = {
      pending: '📝 Panen Baru Menunggu Persetujuan',
      approved: '✅ Panen Telah Disetujui',
      rejected: '❌ Panen Ditolak',
    };

    const bodies = {
      pending: `Panen ${panenData.panenNumber} dari blok ${panenData.blockName} menunggu persetujuan Anda`,
      approved: `Panen ${panenData.panenNumber} telah disetujui`,
      rejected: `Panen ${panenData.panenNumber} ditolak: ${panenData.rejectionReason}`,
    };

    return this.sendToDevices(userTokens, {
      title: titles[type],
      body: bodies[type],
      data: {
        type: 'panen_notification',
        panenId: panenData.id,
        panenNumber: panenData.panenNumber,
        status: type,
      },
    });
  }

  async sendGateCheckNotification(
    userTokens: string[],
    gateCheckData: any,
  ): Promise<admin.messaging.BatchResponse> {
    return this.sendToDevices(userTokens, {
      title: '🚛 Gate Check Baru',
      body: `Truk ${gateCheckData.truckPlate} telah ${gateCheckData.gateType === 'IN' ? 'masuk' : 'keluar'} gate`,
      data: {
        type: 'gate_check_notification',
        gateCheckId: gateCheckData.id,
        truckPlate: gateCheckData.truckPlate,
        gateType: gateCheckData.gateType,
      },
    });
  }

  async sendSyncNotification(
    userTokens: string[],
    syncResult: any,
  ): Promise<admin.messaging.BatchResponse> {
    return this.sendToDevices(userTokens, {
      title: '🔄 Sinkronisasi Selesai',
      body: `Data berhasil disinkronkan: ${syncResult.recordCount} record`,
      data: {
        type: 'sync_notification',
        recordCount: syncResult.recordCount.toString(),
        syncId: syncResult.syncId,
      },
    });
  }

  // Get Firebase app instance for custom operations
  getApp(): admin.app.App {
    return this.app;
  }

  // Health check
  isInitialized(): boolean {
    return !!this.app;
  }
}