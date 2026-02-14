import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:logger/logger.dart';

/// Model class for storing notification data
class AppNotification {
  final String id;
  final String title;
  final String message;
  final String type; // 'harvest_new', 'harvest_approved', 'harvest_rejected', 'system'
  final DateTime createdAt;
  bool isRead;
  final Map<String, dynamic>? metadata; // panenId, mandorName, blockName, etc.

  AppNotification({
    required this.id,
    required this.title,
    required this.message,
    required this.type,
    required this.createdAt,
    this.isRead = false,
    this.metadata,
  });

  /// Create from JSON
  factory AppNotification.fromJson(Map<String, dynamic> json) {
    return AppNotification(
      id: json['id'] as String,
      title: json['title'] as String,
      message: json['message'] as String,
      type: json['type'] as String,
      createdAt: DateTime.parse(json['createdAt'] as String),
      isRead: json['isRead'] as bool? ?? false,
      metadata: json['metadata'] as Map<String, dynamic>?,
    );
  }

  /// Convert to JSON
  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'message': message,
      'type': type,
      'createdAt': createdAt.toIso8601String(),
      'isRead': isRead,
      'metadata': metadata,
    };
  }

  /// Get formatted relative time string
  String get relativeTime {
    final now = DateTime.now();
    final diff = now.difference(createdAt);

    if (diff.inMinutes < 1) {
      return 'Baru saja';
    } else if (diff.inMinutes < 60) {
      return '${diff.inMinutes} menit lalu';
    } else if (diff.inHours < 24) {
      return '${diff.inHours} jam lalu';
    } else if (diff.inDays < 7) {
      return '${diff.inDays} hari lalu';
    } else {
      return '${createdAt.day}/${createdAt.month}/${createdAt.year}';
    }
  }

  /// Create a copy with updated read status
  AppNotification copyWith({bool? isRead}) {
    return AppNotification(
      id: id,
      title: title,
      message: message,
      type: type,
      createdAt: createdAt,
      isRead: isRead ?? this.isRead,
      metadata: metadata,
    );
  }
}

/// Service for storing and retrieving FCM notifications locally
class NotificationStorageService {
  static const String _storageKey = 'app_notifications';
  static const int _maxNotifications = 100; // Limit stored notifications
  
  final Logger _logger = Logger();
  SharedPreferences? _prefs;

  /// Initialize the service
  Future<void> initialize() async {
    _prefs = await SharedPreferences.getInstance();
    _logger.d('NotificationStorageService initialized');
  }

  /// Add a new notification
  Future<void> addNotification({
    required String title,
    required String message,
    required String type,
    Map<String, dynamic>? metadata,
  }) async {
    try {
      final prefs = await _getPrefs();
      final notifications = await getNotifications();
      
      final newNotification = AppNotification(
        id: DateTime.now().millisecondsSinceEpoch.toString(),
        title: title,
        message: message,
        type: type,
        createdAt: DateTime.now(),
        isRead: false,
        metadata: metadata,
      );

      // Add to beginning of list (newest first)
      notifications.insert(0, newNotification);

      // Trim if exceeding max
      if (notifications.length > _maxNotifications) {
        notifications.removeRange(_maxNotifications, notifications.length);
      }

      await _saveNotifications(prefs, notifications);
      _logger.d('Notification added: ${newNotification.title}');
    } catch (e) {
      _logger.e('Error adding notification: $e');
    }
  }

  /// Get all notifications
  Future<List<AppNotification>> getNotifications() async {
    try {
      final prefs = await _getPrefs();
      final jsonString = prefs.getString(_storageKey);
      
      if (jsonString == null || jsonString.isEmpty) {
        return [];
      }

      final List<dynamic> jsonList = jsonDecode(jsonString);
      return jsonList
          .map((json) => AppNotification.fromJson(json as Map<String, dynamic>))
          .toList();
    } catch (e) {
      _logger.e('Error getting notifications: $e');
      return [];
    }
  }

  /// Get unread notification count
  Future<int> getUnreadCount() async {
    final notifications = await getNotifications();
    return notifications.where((n) => !n.isRead).length;
  }

  /// Mark a notification as read
  Future<void> markAsRead(String notificationId) async {
    try {
      final prefs = await _getPrefs();
      final notifications = await getNotifications();
      
      final index = notifications.indexWhere((n) => n.id == notificationId);
      if (index != -1) {
        notifications[index] = notifications[index].copyWith(isRead: true);
        await _saveNotifications(prefs, notifications);
        _logger.d('Notification marked as read: $notificationId');
      }
    } catch (e) {
      _logger.e('Error marking notification as read: $e');
    }
  }

  /// Mark all notifications as read
  Future<void> markAllAsRead() async {
    try {
      final prefs = await _getPrefs();
      final notifications = await getNotifications();
      
      final updatedNotifications = notifications
          .map((n) => n.copyWith(isRead: true))
          .toList();
      
      await _saveNotifications(prefs, updatedNotifications);
      _logger.d('All notifications marked as read');
    } catch (e) {
      _logger.e('Error marking all notifications as read: $e');
    }
  }

  /// Delete a single notification
  Future<void> deleteNotification(String notificationId) async {
    try {
      final prefs = await _getPrefs();
      final notifications = await getNotifications();
      
      notifications.removeWhere((n) => n.id == notificationId);
      await _saveNotifications(prefs, notifications);
      _logger.d('Notification deleted: $notificationId');
    } catch (e) {
      _logger.e('Error deleting notification: $e');
    }
  }

  /// Clear all notifications
  Future<void> clearAll() async {
    try {
      final prefs = await _getPrefs();
      await prefs.remove(_storageKey);
      _logger.d('All notifications cleared');
    } catch (e) {
      _logger.e('Error clearing all notifications: $e');
    }
  }

  /// Save notifications to SharedPreferences
  Future<void> _saveNotifications(
    SharedPreferences prefs,
    List<AppNotification> notifications,
  ) async {
    final jsonList = notifications.map((n) => n.toJson()).toList();
    await prefs.setString(_storageKey, jsonEncode(jsonList));
  }

  /// Get SharedPreferences instance
  Future<SharedPreferences> _getPrefs() async {
    _prefs ??= await SharedPreferences.getInstance();
    return _prefs!;
  }
}
