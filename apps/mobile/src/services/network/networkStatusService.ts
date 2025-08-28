import NetInfo, { NetInfoState, NetInfoSubscription } from '@react-native-community/netinfo';
import { StorageService } from '../storage/storageService';

export interface NetworkStatus {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  type: string;
  details: any;
  timestamp: string;
}

export interface NetworkStatusHistory {
  timestamp: string;
  status: NetworkStatus;
  duration?: number;
}

export interface ConnectivityStats {
  totalOnlineTime: number;
  totalOfflineTime: number;
  connectionSwitches: number;
  lastOnlineAt: string | null;
  lastOfflineAt: string | null;
  averageOfflineDuration: number;
  longestOfflinePeriod: number;
}

export type NetworkStatusListener = (status: NetworkStatus) => void;

export class NetworkStatusService {
  private static instance: NetworkStatusService;
  private listeners: Set<NetworkStatusListener> = new Set();
  private subscription: NetInfoSubscription | null = null;
  private currentStatus: NetworkStatus | null = null;
  private statusHistory: NetworkStatusHistory[] = [];
  private lastStatusChange: string | null = null;
  private isInitialized = false;

  private constructor() {}

  static getInstance(): NetworkStatusService {
    if (!NetworkStatusService.instance) {
      NetworkStatusService.instance = new NetworkStatusService();
    }
    return NetworkStatusService.instance;
  }

  /**
   * Initialize the network status service
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('NetworkStatusService already initialized');
      return;
    }

    try {
      // Get initial network state
      const initialState = await NetInfo.fetch();
      await this.handleNetworkStateChange(initialState);

      // Subscribe to network state changes
      this.subscription = NetInfo.addEventListener((state) => {
        this.handleNetworkStateChange(state);
      });

      // Load historical data
      await this.loadStatusHistory();

      this.isInitialized = true;
      console.log('NetworkStatusService initialized successfully');
    } catch (error) {
      console.error('Failed to initialize NetworkStatusService:', error);
      throw error;
    }
  }

  /**
   * Cleanup the service
   */
  cleanup(): void {
    if (this.subscription) {
      this.subscription();
      this.subscription = null;
    }
    this.listeners.clear();
    this.isInitialized = false;
  }

  /**
   * Add a network status listener
   */
  addListener(listener: NetworkStatusListener): () => void {
    this.listeners.add(listener);
    
    // Immediately notify with current status if available
    if (this.currentStatus) {
      listener(this.currentStatus);
    }

    // Return unsubscribe function
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Remove a network status listener
   */
  removeListener(listener: NetworkStatusListener): void {
    this.listeners.delete(listener);
  }

  /**
   * Get current network status
   */
  getCurrentStatus(): NetworkStatus | null {
    return this.currentStatus;
  }

  /**
   * Check if currently online
   */
  isOnline(): boolean {
    return this.currentStatus?.isConnected === true && 
           this.currentStatus?.isInternetReachable === true;
  }

  /**
   * Check if currently offline
   */
  isOffline(): boolean {
    return !this.isOnline();
  }

  /**
   * Force refresh network status
   */
  async refresh(): Promise<NetworkStatus> {
    try {
      const state = await NetInfo.fetch();
      await this.handleNetworkStateChange(state);
      return this.currentStatus!;
    } catch (error) {
      console.error('Failed to refresh network status:', error);
      throw error;
    }
  }

  /**
   * Handle network state changes
   */
  private async handleNetworkStateChange(state: NetInfoState): Promise<void> {
    const timestamp = new Date().toISOString();
    
    const newStatus: NetworkStatus = {
      isConnected: state.isConnected ?? false,
      isInternetReachable: state.isInternetReachable,
      type: state.type,
      details: state.details,
      timestamp
    };

    // Calculate duration if this is a status change
    let duration: number | undefined;
    if (this.lastStatusChange && this.currentStatus) {
      const lastChangeTime = new Date(this.lastStatusChange).getTime();
      const currentTime = new Date(timestamp).getTime();
      duration = currentTime - lastChangeTime;
    }

    // Check if status actually changed
    const statusChanged = !this.currentStatus || 
                         this.currentStatus.isConnected !== newStatus.isConnected ||
                         this.currentStatus.isInternetReachable !== newStatus.isInternetReachable;

    if (statusChanged) {
      // Add previous status to history with duration
      if (this.currentStatus && duration) {
        this.statusHistory.push({
          timestamp: this.currentStatus.timestamp,
          status: this.currentStatus,
          duration
        });
      }

      this.lastStatusChange = timestamp;
      
      // Save connectivity stats
      await this.updateConnectivityStats(newStatus);
      
      console.log('Network status changed:', {
        from: this.currentStatus,
        to: newStatus,
        duration
      });
    }

    this.currentStatus = newStatus;

    // Notify all listeners
    this.listeners.forEach(listener => {
      try {
        listener(newStatus);
      } catch (error) {
        console.error('Error in network status listener:', error);
      }
    });

    // Save status to storage
    await this.saveCurrentStatus();
    
    // Trim history if too long
    if (this.statusHistory.length > 100) {
      this.statusHistory = this.statusHistory.slice(-50);
      await this.saveStatusHistory();
    }
  }

  /**
   * Update connectivity statistics
   */
  private async updateConnectivityStats(status: NetworkStatus): Promise<void> {
    try {
      let stats = await StorageService.getItem<ConnectivityStats>('connectivity_stats') || {
        totalOnlineTime: 0,
        totalOfflineTime: 0,
        connectionSwitches: 0,
        lastOnlineAt: null,
        lastOfflineAt: null,
        averageOfflineDuration: 0,
        longestOfflinePeriod: 0
      };

      const isOnline = status.isConnected && status.isInternetReachable;
      const wasOnline = this.currentStatus?.isConnected && this.currentStatus?.isInternetReachable;

      // Count connection switches
      if (this.currentStatus && wasOnline !== isOnline) {
        stats.connectionSwitches++;
      }

      // Update timestamps
      if (isOnline) {
        stats.lastOnlineAt = status.timestamp;
      } else {
        stats.lastOfflineAt = status.timestamp;
      }

      // Calculate duration and update totals
      if (this.lastStatusChange && this.currentStatus) {
        const duration = new Date(status.timestamp).getTime() - new Date(this.lastStatusChange).getTime();
        
        if (wasOnline) {
          stats.totalOnlineTime += duration;
        } else {
          stats.totalOfflineTime += duration;
          
          // Update offline statistics
          if (duration > stats.longestOfflinePeriod) {
            stats.longestOfflinePeriod = duration;
          }
          
          // Calculate average offline duration
          const offlineCount = this.statusHistory.filter(h => 
            !h.status.isConnected || !h.status.isInternetReachable
          ).length;
          
          if (offlineCount > 0) {
            stats.averageOfflineDuration = stats.totalOfflineTime / offlineCount;
          }
        }
      }

      await StorageService.setItem('connectivity_stats', stats);
    } catch (error) {
      console.error('Failed to update connectivity stats:', error);
    }
  }

  /**
   * Get connectivity statistics
   */
  async getConnectivityStats(): Promise<ConnectivityStats> {
    try {
      return await StorageService.getItem<ConnectivityStats>('connectivity_stats') || {
        totalOnlineTime: 0,
        totalOfflineTime: 0,
        connectionSwitches: 0,
        lastOnlineAt: null,
        lastOfflineAt: null,
        averageOfflineDuration: 0,
        longestOfflinePeriod: 0
      };
    } catch (error) {
      console.error('Failed to get connectivity stats:', error);
      throw error;
    }
  }

  /**
   * Get network status history
   */
  getStatusHistory(): NetworkStatusHistory[] {
    return [...this.statusHistory];
  }

  /**
   * Get recent network status (last N entries)
   */
  getRecentStatus(count: number = 10): NetworkStatusHistory[] {
    return this.statusHistory.slice(-count);
  }

  /**
   * Check if network has been stable for a duration
   */
  isNetworkStable(durationMs: number = 30000): boolean {
    if (!this.lastStatusChange) return false;
    
    const timeSinceLastChange = new Date().getTime() - new Date(this.lastStatusChange).getTime();
    return timeSinceLastChange >= durationMs;
  }

  /**
   * Get network reliability score (0-100)
   */
  getNetworkReliabilityScore(): number {
    if (this.statusHistory.length < 5) return 100; // Not enough data

    const recentHistory = this.getRecentStatus(20);
    const onlineCount = recentHistory.filter(h => 
      h.status.isConnected && h.status.isInternetReachable
    ).length;

    return Math.round((onlineCount / recentHistory.length) * 100);
  }

  /**
   * Wait for network connection
   */
  async waitForConnection(timeoutMs: number = 30000): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.isOnline()) {
        resolve(true);
        return;
      }

      const timeout = setTimeout(() => {
        unsubscribe();
        resolve(false);
      }, timeoutMs);

      const unsubscribe = this.addListener((status) => {
        if (status.isConnected && status.isInternetReachable) {
          clearTimeout(timeout);
          unsubscribe();
          resolve(true);
        }
      });
    });
  }

  /**
   * Save current status to storage
   */
  private async saveCurrentStatus(): Promise<void> {
    try {
      if (this.currentStatus) {
        await StorageService.setItem('last_network_status', this.currentStatus);
      }
    } catch (error) {
      console.error('Failed to save current network status:', error);
    }
  }

  /**
   * Load status history from storage
   */
  private async loadStatusHistory(): Promise<void> {
    try {
      const savedHistory = await StorageService.getItem<NetworkStatusHistory[]>('network_status_history');
      if (savedHistory) {
        this.statusHistory = savedHistory;
      }

      const lastStatus = await StorageService.getItem<NetworkStatus>('last_network_status');
      if (lastStatus) {
        this.currentStatus = lastStatus;
      }
    } catch (error) {
      console.error('Failed to load network status history:', error);
    }
  }

  /**
   * Save status history to storage
   */
  private async saveStatusHistory(): Promise<void> {
    try {
      await StorageService.setItem('network_status_history', this.statusHistory);
    } catch (error) {
      console.error('Failed to save network status history:', error);
    }
  }

  /**
   * Clear all network status data
   */
  async clearHistory(): Promise<void> {
    try {
      this.statusHistory = [];
      await StorageService.removeItem('network_status_history');
      await StorageService.removeItem('last_network_status');
      await StorageService.removeItem('connectivity_stats');
      console.log('Network status history cleared');
    } catch (error) {
      console.error('Failed to clear network status history:', error);
      throw error;
    }
  }

  /**
   * Export network status data for debugging
   */
  exportNetworkData(): {
    currentStatus: NetworkStatus | null;
    statusHistory: NetworkStatusHistory[];
    isInitialized: boolean;
    listenerCount: number;
  } {
    return {
      currentStatus: this.currentStatus,
      statusHistory: this.statusHistory,
      isInitialized: this.isInitialized,
      listenerCount: this.listeners.size
    };
  }
}