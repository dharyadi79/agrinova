import { create } from 'zustand';
import { SyncEngine } from '../services/sync/syncEngine';
import { NetworkStatus } from '../../../core/dto/SyncDto';

interface SyncState {
  isSyncing: boolean;
  lastSyncTime: string | null;
  networkStatus: NetworkStatus;
  pendingItemsCount: number;
  error: string | null;
  
  startSync: () => Promise<void>;
  startAutoSync: () => void;
  forceSync: () => Promise<void>;
  updateNetworkStatus: (status: NetworkStatus) => void;
  updatePendingCount: (count: number) => void;
  clearError: () => void;
}

export const useSyncStore = create<SyncState>((set, get) => ({
  isSyncing: false,
  lastSyncTime: null,
  networkStatus: {
    isConnected: false,
    isInternetReachable: false,
    type: 'none'
  },
  pendingItemsCount: 0,
  error: null,

  startSync: async () => {
    const syncEngine = SyncEngine.getInstance();
    
    if (syncEngine.isSyncInProgress()) {
      return;
    }
    
    set({ isSyncing: true, error: null });
    
    try {
      await syncEngine.startSync();
      set({ 
        lastSyncTime: new Date().toISOString(),
        isSyncing: false 
      });
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Sync failed',
        isSyncing: false 
      });
    }
  },

  startAutoSync: () => {
    const syncEngine = SyncEngine.getInstance();
    
    // Start periodic sync every 5 minutes when online
    const syncInterval = setInterval(async () => {
      const networkStatus = syncEngine.getNetworkStatus();
      
      if (networkStatus.isConnected && networkStatus.isInternetReachable) {
        try {
          await get().startSync();
        } catch (error) {
          console.error('Auto sync failed:', error);
        }
      }
    }, 5 * 60 * 1000); // 5 minutes

    // Update network status
    const statusInterval = setInterval(() => {
      const networkStatus = syncEngine.getNetworkStatus();
      set({ networkStatus });
    }, 1000);

    // Cleanup intervals when component unmounts (optional cleanup registration)
    return () => {
      clearInterval(syncInterval);
      clearInterval(statusInterval);
    };
  },

  forceSync: async () => {
    const syncEngine = SyncEngine.getInstance();
    set({ isSyncing: true, error: null });
    
    try {
      await syncEngine.forcSync();
      set({ 
        lastSyncTime: new Date().toISOString(),
        isSyncing: false 
      });
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Force sync failed',
        isSyncing: false 
      });
      throw error;
    }
  },

  updateNetworkStatus: (status: NetworkStatus) => {
    set({ networkStatus: status });
  },

  updatePendingCount: (count: number) => {
    set({ pendingItemsCount: count });
  },

  clearError: () => set({ error: null }),
}));