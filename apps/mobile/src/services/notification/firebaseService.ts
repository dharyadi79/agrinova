import messaging from '@react-native-firebase/messaging';
import { Platform, Alert, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface FirebaseNotification {
  title?: string;
  body?: string;
  data?: { [key: string]: string };
}

export class FirebaseService {
  private static fcmToken: string | null = null;
  private static isInitialized = false;

  static async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      // Check if Firebase is available
      const enabled = messaging().isDeviceRegisteredForRemoteMessages;
      console.log('Firebase messaging available:', enabled);

      // Register device for remote messages
      if (!messaging().isDeviceRegisteredForRemoteMessages) {
        await messaging().registerDeviceForRemoteMessages();
      }

      this.isInitialized = true;
      console.log('Firebase service initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Firebase service:', error);
      throw error;
    }
  }

  static async setupPushNotifications(): Promise<void> {
    try {
      // Request notification permissions
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        console.log('Push notification permission not granted');
        return;
      }

      // Get FCM token
      await this.refreshFCMToken();

      // Set up message handlers
      this.setupMessageHandlers();

      console.log('Push notifications set up successfully');
    } catch (error) {
      console.error('Failed to setup push notifications:', error);
    }
  }

  static async refreshFCMToken(): Promise<string | null> {
    try {
      const token = await messaging().getToken();
      
      if (token) {
        this.fcmToken = token;
        await AsyncStorage.setItem('fcm_token', token);
        console.log('FCM Token obtained:', token.substring(0, 20) + '...');
        
        // Here you would typically send the token to your backend
        // await ApiService.updateFCMToken(token);
        
        return token;
      }
      
      return null;
    } catch (error) {
      console.error('Failed to get FCM token:', error);
      return null;
    }
  }

  static getFCMToken(): string | null {
    return this.fcmToken;
  }

  private static setupMessageHandlers(): void {
    // Handle foreground messages
    messaging().onMessage(async (remoteMessage) => {
      console.log('Foreground message received:', remoteMessage);
      
      // Show alert for foreground messages
      if (remoteMessage.notification) {
        Alert.alert(
          remoteMessage.notification.title || 'Notification',
          remoteMessage.notification.body || '',
          [
            {
              text: 'OK',
              onPress: () => {
                // Handle notification tap
                this.handleNotificationPress(remoteMessage);
              }
            }
          ]
        );
      }
    });

    // Handle background messages
    messaging().setBackgroundMessageHandler(async (remoteMessage) => {
      console.log('Background message received:', remoteMessage);
      
      // Process the notification in background
      await this.processBackgroundNotification(remoteMessage);
    });

    // Handle notification opened app
    messaging().onNotificationOpenedApp((remoteMessage) => {
      console.log('Notification caused app to open:', remoteMessage);
      this.handleNotificationPress(remoteMessage);
    });

    // Check if the app was opened by a notification
    messaging()
      .getInitialNotification()
      .then((remoteMessage) => {
        if (remoteMessage) {
          console.log('App opened by notification:', remoteMessage);
          this.handleNotificationPress(remoteMessage);
        }
      });

    // Handle token refresh
    messaging().onTokenRefresh((token) => {
      console.log('FCM Token refreshed');
      this.fcmToken = token;
      AsyncStorage.setItem('fcm_token', token);
      
      // Update token on server
      // ApiService.updateFCMToken(token);
    });
  }

  private static handleNotificationPress(remoteMessage: any): void {
    const { data } = remoteMessage;
    
    if (data) {
      // Handle different notification types based on data
      switch (data.type) {
        case 'PANEN_APPROVAL':
          // Navigate to panen approval screen
          console.log('Navigate to panen approval:', data.panenId);
          break;
        case 'GATE_CHECK':
          // Navigate to gate check screen
          console.log('Navigate to gate check:', data.gateCheckId);
          break;
        case 'SYNC_COMPLETE':
          // Show sync complete status
          console.log('Sync completed notification');
          break;
        default:
          console.log('Unknown notification type:', data.type);
      }
    }
  }

  private static async processBackgroundNotification(remoteMessage: any): Promise<void> {
    const { data } = remoteMessage;
    
    if (data) {
      // Process notification data when app is in background
      switch (data.type) {
        case 'PANEN_APPROVAL':
          // Update local database with approval status
          console.log('Processing panen approval in background');
          break;
        case 'SYNC_REQUEST':
          // Trigger background sync
          console.log('Processing sync request in background');
          break;
        default:
          console.log('Unknown background notification:', data.type);
      }
    }
  }

  static async sendNotification(
    to: string,
    notification: FirebaseNotification
  ): Promise<boolean> {
    try {
      // This would typically be done from your backend
      // Here for reference only
      console.log('Sending notification to:', to, notification);
      return true;
    } catch (error) {
      console.error('Failed to send notification:', error);
      return false;
    }
  }

  static async subscribeToTopic(topic: string): Promise<void> {
    try {
      await messaging().subscribeToTopic(topic);
      console.log('Subscribed to topic:', topic);
    } catch (error) {
      console.error('Failed to subscribe to topic:', error);
    }
  }

  static async unsubscribeFromTopic(topic: string): Promise<void> {
    try {
      await messaging().unsubscribeFromTopic(topic);
      console.log('Unsubscribed from topic:', topic);
    } catch (error) {
      console.error('Failed to unsubscribe from topic:', error);
    }
  }
}