import { StorageService } from '../storage/storageService';
import { SecureStorageService } from '../storage/secureStorageService';
import { executeQuery } from '../storage/database';
import { User, UserRole } from '../../../../domains/auth/entities/User';

export interface LoginSession {
  id: string;
  userId: string;
  email: string;
  role: UserRole;
  loginTime: string;
  logoutTime?: string;
  isOffline: boolean;
  deviceInfo: DeviceInfo;
  location?: LocationInfo;
  duration?: number;
  sessionStatus: 'ACTIVE' | 'EXPIRED' | 'LOGGED_OUT';
}

export interface DeviceInfo {
  platform: string;
  version: string;
  deviceId: string;
  appVersion: string;
}

export interface LocationInfo {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: string;
}

export interface LoginHistory {
  totalLogins: number;
  lastLogin: string | null;
  lastOfflineLogin: string | null;
  lastOnlineLogin: string | null;
  averageSessionDuration: number;
  longestSession: number;
  shortestSession: number;
  offlineLoginCount: number;
  onlineLoginCount: number;
  mostUsedDevice: string | null;
  loginsByDay: { [key: string]: number };
  loginsByHour: { [key: string]: number };
}

export interface QuickAccessUser {
  email: string;
  name: string;
  role: UserRole;
  lastLogin: string;
  loginCount: number;
  isOfflineAvailable: boolean;
  isBiometricAvailable: boolean;
  avatarUrl?: string;
}

export class LoginTrackingService {
  private static readonly MAX_HISTORY_ENTRIES = 100;
  private static readonly MAX_QUICK_ACCESS_USERS = 5;

  /**
   * Start a new login session
   */
  static async startSession(
    user: User,
    isOffline: boolean,
    deviceInfo: DeviceInfo,
    location?: LocationInfo
  ): Promise<string> {
    try {
      const sessionId = this.generateSessionId();
      const loginTime = new Date().toISOString();

      const session: LoginSession = {
        id: sessionId,
        userId: user.id,
        email: user.email,
        role: user.role,
        loginTime,
        isOffline,
        deviceInfo,
        location,
        sessionStatus: 'ACTIVE'
      };

      // Store in database
      await executeQuery(
        `INSERT INTO login_sessions 
         (id, user_id, email, role, login_time, is_offline, device_info, location, session_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sessionId,
          user.id,
          user.email,
          user.role,
          loginTime,
          isOffline ? 1 : 0,
          JSON.stringify(deviceInfo),
          location ? JSON.stringify(location) : null,
          'ACTIVE',
          loginTime
        ]
      );

      // Update quick access data
      await this.updateQuickAccess(user, isOffline);

      // Update login history
      await this.updateLoginHistory(user.email, isOffline, deviceInfo);

      // Store current session
      await StorageService.setItem('current_session', session);

      console.log('Login session started:', sessionId);
      return sessionId;
    } catch (error) {
      console.error('Failed to start login session:', error);
      throw new Error('Failed to track login session');
    }
  }

  /**
   * End a login session
   */
  static async endSession(sessionId?: string): Promise<void> {
    try {
      const currentSession = await StorageService.getItem<LoginSession>('current_session');
      const targetSessionId = sessionId || currentSession?.id;

      if (!targetSessionId) {
        console.warn('No session to end');
        return;
      }

      const logoutTime = new Date().toISOString();
      
      // Calculate duration
      let duration = 0;
      if (currentSession?.loginTime) {
        duration = new Date(logoutTime).getTime() - new Date(currentSession.loginTime).getTime();
      }

      // Update session in database
      await executeQuery(
        `UPDATE login_sessions 
         SET logout_time = ?, duration = ?, session_status = ?, updated_at = ?
         WHERE id = ?`,
        [logoutTime, duration, 'LOGGED_OUT', logoutTime, targetSessionId]
      );

      // Clear current session
      await StorageService.removeItem('current_session');

      console.log('Login session ended:', targetSessionId);
    } catch (error) {
      console.error('Failed to end login session:', error);
    }
  }

  /**
   * Get current active session
   */
  static async getCurrentSession(): Promise<LoginSession | null> {
    try {
      return await StorageService.getItem<LoginSession>('current_session');
    } catch (error) {
      console.error('Failed to get current session:', error);
      return null;
    }
  }

  /**
   * Update quick access users
   */
  private static async updateQuickAccess(user: User, isOffline: boolean): Promise<void> {
    try {
      let quickAccessUsers = await StorageService.getItem<QuickAccessUser[]>('quick_access_users') || [];

      // Find existing user
      const existingIndex = quickAccessUsers.findIndex(u => u.email === user.email);

      const quickAccessUser: QuickAccessUser = {
        email: user.email,
        name: user.name,
        role: user.role,
        lastLogin: new Date().toISOString(),
        loginCount: existingIndex >= 0 ? quickAccessUsers[existingIndex].loginCount + 1 : 1,
        isOfflineAvailable: true, // Will be updated by offline auth service
        isBiometricAvailable: false // Will be updated by biometric service
      };

      if (existingIndex >= 0) {
        quickAccessUsers[existingIndex] = quickAccessUser;
      } else {
        quickAccessUsers.push(quickAccessUser);
      }

      // Sort by last login (most recent first)
      quickAccessUsers.sort((a, b) => new Date(b.lastLogin).getTime() - new Date(a.lastLogin).getTime());

      // Keep only top users
      quickAccessUsers = quickAccessUsers.slice(0, this.MAX_QUICK_ACCESS_USERS);

      await StorageService.setItem('quick_access_users', quickAccessUsers);
    } catch (error) {
      console.error('Failed to update quick access:', error);
    }
  }

  /**
   * Update login history statistics
   */
  private static async updateLoginHistory(
    email: string,
    isOffline: boolean,
    deviceInfo: DeviceInfo
  ): Promise<void> {
    try {
      let history = await StorageService.getItem<LoginHistory>(`login_history_${email}`) || {
        totalLogins: 0,
        lastLogin: null,
        lastOfflineLogin: null,
        lastOnlineLogin: null,
        averageSessionDuration: 0,
        longestSession: 0,
        shortestSession: 0,
        offlineLoginCount: 0,
        onlineLoginCount: 0,
        mostUsedDevice: null,
        loginsByDay: {},
        loginsByHour: {}
      };

      const now = new Date();
      const loginTime = now.toISOString();
      const dayKey = now.toISOString().split('T')[0];
      const hourKey = now.getHours().toString();

      // Update basic stats
      history.totalLogins++;
      history.lastLogin = loginTime;

      if (isOffline) {
        history.offlineLoginCount++;
        history.lastOfflineLogin = loginTime;
      } else {
        history.onlineLoginCount++;
        history.lastOnlineLogin = loginTime;
      }

      // Update device usage
      history.mostUsedDevice = deviceInfo.platform;

      // Update time-based stats
      history.loginsByDay[dayKey] = (history.loginsByDay[dayKey] || 0) + 1;
      history.loginsByHour[hourKey] = (history.loginsByHour[hourKey] || 0) + 1;

      await StorageService.setItem(`login_history_${email}`, history);
    } catch (error) {
      console.error('Failed to update login history:', error);
    }
  }

  /**
   * Get quick access users
   */
  static async getQuickAccessUsers(): Promise<QuickAccessUser[]> {
    try {
      return await StorageService.getItem<QuickAccessUser[]>('quick_access_users') || [];
    } catch (error) {
      console.error('Failed to get quick access users:', error);
      return [];
    }
  }

  /**
   * Get login history for a user
   */
  static async getLoginHistory(email: string): Promise<LoginHistory | null> {
    try {
      return await StorageService.getItem<LoginHistory>(`login_history_${email}`);
    } catch (error) {
      console.error('Failed to get login history:', error);
      return null;
    }
  }

  /**
   * Get recent login sessions
   */
  static async getRecentSessions(limit: number = 10): Promise<LoginSession[]> {
    try {
      const result = await executeQuery(
        `SELECT * FROM login_sessions 
         ORDER BY login_time DESC 
         LIMIT ?`,
        [limit]
      );

      const sessions: LoginSession[] = [];
      for (let i = 0; i < result.rows.length; i++) {
        const row = result.rows.item(i);
        sessions.push({
          id: row.id,
          userId: row.user_id,
          email: row.email,
          role: row.role,
          loginTime: row.login_time,
          logoutTime: row.logout_time,
          isOffline: row.is_offline === 1,
          deviceInfo: JSON.parse(row.device_info),
          location: row.location ? JSON.parse(row.location) : undefined,
          duration: row.duration,
          sessionStatus: row.session_status
        });
      }

      return sessions;
    } catch (error) {
      console.error('Failed to get recent sessions:', error);
      return [];
    }
  }

  /**
   * Get login statistics
   */
  static async getLoginStatistics(): Promise<{
    totalSessions: number;
    activeSessions: number;
    averageSessionDuration: number;
    onlineSessionsCount: number;
    offlineSessionsCount: number;
    uniqueUsers: number;
    mostActiveUser: string | null;
    mostUsedDevice: string | null;
  }> {
    try {
      const totalResult = await executeQuery(
        `SELECT COUNT(*) as count FROM login_sessions`
      );

      const activeResult = await executeQuery(
        `SELECT COUNT(*) as count FROM login_sessions WHERE session_status = 'ACTIVE'`
      );

      const avgDurationResult = await executeQuery(
        `SELECT AVG(duration) as avg_duration FROM login_sessions WHERE duration IS NOT NULL`
      );

      const onlineResult = await executeQuery(
        `SELECT COUNT(*) as count FROM login_sessions WHERE is_offline = 0`
      );

      const offlineResult = await executeQuery(
        `SELECT COUNT(*) as count FROM login_sessions WHERE is_offline = 1`
      );

      const uniqueUsersResult = await executeQuery(
        `SELECT COUNT(DISTINCT email) as count FROM login_sessions`
      );

      const mostActiveUserResult = await executeQuery(
        `SELECT email, COUNT(*) as login_count 
         FROM login_sessions 
         GROUP BY email 
         ORDER BY login_count DESC 
         LIMIT 1`
      );

      const mostUsedDeviceResult = await executeQuery(
        `SELECT device_info, COUNT(*) as usage_count 
         FROM login_sessions 
         GROUP BY device_info 
         ORDER BY usage_count DESC 
         LIMIT 1`
      );

      let mostUsedDevice = null;
      if (mostUsedDeviceResult.rows.length > 0) {
        const deviceInfo = JSON.parse(mostUsedDeviceResult.rows.item(0).device_info);
        mostUsedDevice = deviceInfo.platform;
      }

      return {
        totalSessions: totalResult.rows.item(0).count,
        activeSessions: activeResult.rows.item(0).count,
        averageSessionDuration: avgDurationResult.rows.item(0).avg_duration || 0,
        onlineSessionsCount: onlineResult.rows.item(0).count,
        offlineSessionsCount: offlineResult.rows.item(0).count,
        uniqueUsers: uniqueUsersResult.rows.item(0).count,
        mostActiveUser: mostActiveUserResult.rows.length > 0 ? mostActiveUserResult.rows.item(0).email : null,
        mostUsedDevice
      };
    } catch (error) {
      console.error('Failed to get login statistics:', error);
      return {
        totalSessions: 0,
        activeSessions: 0,
        averageSessionDuration: 0,
        onlineSessionsCount: 0,
        offlineSessionsCount: 0,
        uniqueUsers: 0,
        mostActiveUser: null,
        mostUsedDevice: null
      };
    }
  }

  /**
   * Remove user from quick access
   */
  static async removeFromQuickAccess(email: string): Promise<void> {
    try {
      let quickAccessUsers = await StorageService.getItem<QuickAccessUser[]>('quick_access_users') || [];
      quickAccessUsers = quickAccessUsers.filter(user => user.email !== email);
      await StorageService.setItem('quick_access_users', quickAccessUsers);
    } catch (error) {
      console.error('Failed to remove from quick access:', error);
      throw error;
    }
  }

  /**
   * Clear all login history
   */
  static async clearLoginHistory(): Promise<void> {
    try {
      // Clear database
      await executeQuery(`DELETE FROM login_sessions`);
      
      // Clear storage
      await StorageService.removeItem('quick_access_users');
      await StorageService.removeItem('current_session');
      
      // Clear individual history files (this is a simplified approach)
      console.log('Login history cleared');
    } catch (error) {
      console.error('Failed to clear login history:', error);
      throw error;
    }
  }

  /**
   * Generate unique session ID
   */
  private static generateSessionId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2);
    return `session_${timestamp}_${random}`;
  }

  /**
   * Get device information
   */
  static getDeviceInfo(): DeviceInfo {
    return {
      platform: 'react-native', // In real app, use Platform.OS
      version: '1.0.0', // In real app, use device version
      deviceId: 'device_' + Math.random().toString(36).substring(2), // In real app, use actual device ID
      appVersion: '1.0.0' // In real app, use app version
    };
  }

  /**
   * Export login data for debugging
   */
  static async exportLoginData(): Promise<{
    quickAccessUsers: QuickAccessUser[];
    currentSession: LoginSession | null;
    recentSessions: LoginSession[];
    statistics: any;
  }> {
    try {
      const quickAccessUsers = await this.getQuickAccessUsers();
      const currentSession = await this.getCurrentSession();
      const recentSessions = await this.getRecentSessions(20);
      const statistics = await this.getLoginStatistics();

      return {
        quickAccessUsers,
        currentSession,
        recentSessions,
        statistics
      };
    } catch (error) {
      console.error('Failed to export login data:', error);
      throw error;
    }
  }
}