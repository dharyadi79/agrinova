import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:graphql_flutter/graphql_flutter.dart';
import 'package:device_info_plus/device_info_plus.dart';
import 'package:logger/logger.dart';

import '../routes/app_routes.dart';
import '../di/service_locator.dart';
import '../network/graphql_client_service.dart';
import 'notification_storage_service.dart';

/// Background message handler - must be a top-level function
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  debugPrint('Handling background message: ${message.messageId}');
}

/// FCM Service for handling Firebase Cloud Messaging
class FCMService {
  static final FCMService _instance = FCMService._internal();
  factory FCMService() => _instance;
  FCMService._internal();

  final FirebaseMessaging _fcm = FirebaseMessaging.instance;
  final FlutterLocalNotificationsPlugin _localNotifications =
      FlutterLocalNotificationsPlugin();
  final Logger _logger = Logger();

  GraphQLClient? _graphqlClient;
  NotificationStorageService? _notificationStorage;
  Function(String panenId, String action)? _onHarvestNotification;

  bool _isAuthenticated = false;

  /// Initialize FCM service
  /// Note: Token registration is NOT done here. Call registerTokenIfAuthenticated() after login.
  Future<void> initialize({
    GraphQLClient? graphqlClient,
    Function(String panenId, String action)? onHarvestNotification,
  }) async {
    if (graphqlClient != null) {
      _graphqlClient = graphqlClient;
    } else {
      try {
        final service = ServiceLocator.get<GraphQLClientService>();
        _graphqlClient = service.client;
      } catch (e) {
        _logger.w('Failed to get GraphQLClientService from ServiceLocator: $e');
      }
    }
    
    // Initialize notification storage
    try {
      _notificationStorage = NotificationStorageService();
      await _notificationStorage!.initialize();
    } catch (e) {
      _logger.w('Failed to initialize NotificationStorageService: $e');
    }
    
    _onHarvestNotification = onHarvestNotification;

    // Request permission
    await _requestPermission();

    // Initialize local notifications
    await _initializeLocalNotifications();

    // Setup message handlers
    _setupMessageHandlers();

    // NOTE: Token registration is deferred until after authentication
    // Call registerTokenIfAuthenticated() after successful login

    // Listen for token refresh (will only send if authenticated)
    _fcm.onTokenRefresh.listen(_onTokenRefresh);

    _logger.i('FCM Service initialized (token registration deferred)');
  }

  /// Register FCM token after successful authentication
  /// Call this method after the user logs in successfully
  Future<void> registerTokenIfAuthenticated() async {
    _isAuthenticated = true;
    await _registerToken();
  }

  /// Clear authentication state (call on logout)
  void clearAuthState() {
    _isAuthenticated = false;
  }

  /// Request notification permission
  Future<void> _requestPermission() async {
    final settings = await _fcm.requestPermission(
      alert: true,
      badge: true,
      sound: true,
      announcement: false,
      carPlay: false,
      criticalAlert: false,
      provisional: false,
    );

    _logger.i('FCM permission status: ${settings.authorizationStatus}');
  }

  /// Initialize local notifications plugin
  Future<void> _initializeLocalNotifications() async {
    const androidSettings = AndroidInitializationSettings('@mipmap/ic_launcher');
    const iosSettings = DarwinInitializationSettings(
      requestAlertPermission: true,
      requestBadgePermission: true,
      requestSoundPermission: true,
    );

    await _localNotifications.initialize(
      const InitializationSettings(android: androidSettings, iOS: iosSettings),
      onDidReceiveNotificationResponse: _handleNotificationTap,
    );

    // Create notification channel for Android
    if (Platform.isAndroid) {
      await _createNotificationChannel();
    }
  }

  /// Create Android notification channel
  Future<void> _createNotificationChannel() async {
    const channel = AndroidNotificationChannel(
      'harvest_notifications',
      'Harvest Notifications',
      description: 'Notifications for harvest approval and status updates',
      importance: Importance.high,
      playSound: true,
      enableVibration: true,
    );

    await _localNotifications
        .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(channel);
  }

  /// Setup FCM message handlers
  void _setupMessageHandlers() {
    // Foreground messages
    FirebaseMessaging.onMessage.listen(_handleForegroundMessage);

    // Background/terminated -> opened app
    FirebaseMessaging.onMessageOpenedApp.listen(_handleMessageOpenedApp);

    // Check for initial message (app was terminated)
    _checkInitialMessage();
  }

  /// Check for message that launched the app
  Future<void> _checkInitialMessage() async {
    final initialMessage = await _fcm.getInitialMessage();
    if (initialMessage != null) {
      _handleMessageOpenedApp(initialMessage);
    }
  }

  /// Handle foreground message
  void _handleForegroundMessage(RemoteMessage message) {
    _logger.i('Foreground message received: ${message.messageId}');

    final data = message.data;
    final notification = message.notification;

    // Show local notification
    if (notification != null) {
      _showLocalNotification(
        id: message.hashCode,
        title: notification.title ?? 'Agrinova',
        body: notification.body ?? '',
        payload: data['panen_id'],
      );
      
      // Store notification locally
      _storeNotification(
        title: notification.title ?? 'Agrinova',
        body: notification.body ?? '',
        data: data,
      );
    }

    // Trigger callback for harvest notifications
    _triggerHarvestCallback(data);
  }

  /// Handle message when app is opened from background
  void _handleMessageOpenedApp(RemoteMessage message) {
    _logger.i('Message opened app: ${message.messageId}');
    
    final data = message.data;
    _navigateBasedOnPayload(data);
    _triggerHarvestCallback(data);
  }

  /// Handle notification tap from local notification
  void _handleNotificationTap(NotificationResponse response) {
    _logger.i('Notification tapped: ${response.payload}');
    
    if (response.payload != null && response.payload!.isNotEmpty) {
      // In this simple case, payload is just panenId
      // But we ideally need the type/action to navigate correctly
      // For now, we'll try to navigate to history or detail
      _navigateToHarvestDetail(response.payload!);
    }
  }

  /// Show local notification
  Future<void> _showLocalNotification({
    required int id,
    required String title,
    required String body,
    String? payload,
  }) async {
    await _localNotifications.show(
      id,
      title,
      body,
      const NotificationDetails(
        android: AndroidNotificationDetails(
          'harvest_notifications',
          'Harvest Notifications',
          channelDescription: 'Notifications for harvest approval and status updates',
          importance: Importance.high,
          priority: Priority.high,
          showWhen: true,
          icon: '@mipmap/ic_launcher',
        ),
        iOS: DarwinNotificationDetails(
          presentAlert: true,
          presentBadge: true,
          presentSound: true,
        ),
      ),
      payload: payload,
    );
  }

  /// Navigate based on notification payload
  void _navigateBasedOnPayload(Map<String, dynamic> data) {
    final type = data['type'] as String?;
    final panenId = data['panen_id'] as String?;
    final clickAction = data['click_action'] as String?;

    if (panenId == null) return;

    switch (type) {
      case 'HARVEST_APPROVAL_NEEDED':
        _navigateToApproval(panenId);
        break;
      case 'HARVEST_STATUS_UPDATE':
        final action = data['action'] as String?;
        if (action == 'APPROVED') {
          _navigateToHistory(panenId);
        } else if (action == 'REJECTED') {
          _navigateToHarvestDetail(panenId);
        }
        break;
      default:
        if (clickAction != null) {
          _navigateToPath(clickAction, panenId);
        }
    }
  }

  /// Trigger harvest notification callback
  void _triggerHarvestCallback(Map<String, dynamic> data) {
    final panenId = data['panen_id'] as String?;
    final action = data['action'] as String?;

    if (panenId != null && action != null && _onHarvestNotification != null) {
      _onHarvestNotification!(panenId, action);
    }
  }

  /// Store notification locally for display in notification page
  void _storeNotification({
    required String title,
    required String body,
    required Map<String, dynamic> data,
  }) {
    if (_notificationStorage == null) {
      _logger.w('NotificationStorageService not initialized, skipping storage');
      return;
    }

    // Map FCM data type to notification type
    String type = 'system';
    final fcmType = data['type'] as String?;
    final action = data['action'] as String?;

    if (fcmType == 'HARVEST_APPROVAL_NEEDED') {
      type = 'harvest_new';
    } else if (fcmType == 'HARVEST_STATUS_UPDATE') {
      if (action == 'APPROVED') {
        type = 'harvest_approved';
      } else if (action == 'REJECTED') {
        type = 'harvest_rejected';
      }
    }

    // Store with metadata
    _notificationStorage!.addNotification(
      title: title,
      message: body,
      type: type,
      metadata: {
        'panen_id': data['panen_id'],
        'mandor_name': data['mandor_name'],
        'block_name': data['block_name'],
        'action': action,
      },
    );

    _logger.d('Notification stored: $title (type: $type)');
  }

  // Navigation methods
  void _navigateToApproval(String panenId) {
    _logger.d('Navigate to approval: $panenId');
    AppRoutes.navigatorKey.currentState?.pushNamed(
      AppRoutes.asisten, // Assuming approval is on dashboard for now or specific route
      arguments: {'tab': 1, 'panenId': panenId}, // Tab 1 might be Approval tab
    );
  }

  void _navigateToHistory(String panenId) {
    _logger.d('Navigate to history: $panenId');
    // Mandor history usually in dashboard
    AppRoutes.navigatorKey.currentState?.pushNamed(
      AppRoutes.mandor,
      arguments: {'tab': 1, 'panenId': panenId}, // Tab 1 might be History
    );
  }

  void _navigateToHarvestDetail(String panenId) {
    _logger.d('Navigate to harvest detail: $panenId');
    // If we have a specific detail route, use it. 
    // Otherwise go to history
     AppRoutes.navigatorKey.currentState?.pushNamed(
      AppRoutes.mandor,
       arguments: {'tab': 1, 'panenId': panenId},
    );
  }

  void _navigateToPath(String path, String panenId) {
    _logger.d('Navigate to path: $path with panen: $panenId');
    // Basic deep link handling
    if (path.startsWith('/')) {
        AppRoutes.navigatorKey.currentState?.pushNamed(path);
    }
  }

  /// Get and register FCM token
  Future<void> _registerToken() async {
    try {
      final token = await _fcm.getToken();
      if (token != null) {
        await _sendTokenToServer(token);
      }
    } catch (e) {
      _logger.e('Failed to get FCM token: $e');
    }
  }

  /// Handle token refresh
  Future<void> _onTokenRefresh(String token) async {
    _logger.i('FCM token refreshed');
    // Only send token if user is authenticated
    if (_isAuthenticated) {
      await _sendTokenToServer(token);
    } else {
      _logger.d('Skipping token refresh - user not authenticated');
    }
  }

  /// Send token to backend
  Future<void> _sendTokenToServer(String token) async {
    // Retry getting client if failed earlier
    if (_graphqlClient == null) {
       try {
        final service = ServiceLocator.get<GraphQLClientService>();
        _graphqlClient = service.client;
      } catch (e) {
        _logger.w('GraphQL client still not available for FCM token registration');
        return;
      }
    }

    try {
      final deviceId = await _getDeviceId();
      final platform = Platform.isAndroid ? 'ANDROID' : 'IOS';

      const mutation = '''
        mutation RegisterFCMToken(\$input: RegisterFCMTokenInput!) {
          registerFCMToken(input: \$input)
        }
      ''';

      final result = await _graphqlClient!.mutate(
        MutationOptions(
          document: gql(mutation),
          variables: {
            'input': {
              'token': token,
              'platform': platform,
              'deviceId': deviceId,
            },
          },
        ),
      );

      if (result.hasException) {
        _logger.e('Failed to register FCM token: ${result.exception}');
      } else {
        _logger.i('FCM token registered successfully');
      }
    } catch (e) {
      _logger.e('Error registering FCM token: $e');
    }
  }

  /// Unregister token (call on logout)
  Future<void> unregisterToken() async {
    // Clear auth state
    clearAuthState();
    
    try {
      final token = await _fcm.getToken();
      if (token != null) {
         if (_graphqlClient == null) {
            try {
              final service = ServiceLocator.get<GraphQLClientService>();
              _graphqlClient = service.client;
            } catch (e) { /* ignore */ }
         }

         if (_graphqlClient != null) {
            const mutation = '''
              mutation UnregisterFCMToken(\$token: String!) {
                unregisterFCMToken(token: \$token)
              }
            ''';

            await _graphqlClient!.mutate(
              MutationOptions(
                document: gql(mutation),
                variables: {'token': token},
              ),
            );
            _logger.i('FCM token unregistered');
         }
      }
    } catch (e) {
      _logger.e('Error unregistering FCM token: $e');
    }
  }

  /// Get device ID
  Future<String> _getDeviceId() async {
    final deviceInfo = DeviceInfoPlugin();
    
    if (Platform.isAndroid) {
      final androidInfo = await deviceInfo.androidInfo;
      return androidInfo.id;
    } else if (Platform.isIOS) {
      final iosInfo = await deviceInfo.iosInfo;
      return iosInfo.identifierForVendor ?? 'unknown';
    }
    
    return 'unknown';
  }

  /// Get current FCM token
  Future<String?> getToken() async {
    return await _fcm.getToken();
  }
}
