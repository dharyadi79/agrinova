import { useState, useEffect, useCallback } from 'react';
import { UploadQueue } from '../services/sync/uploadQueue';
import { PanenSyncService } from '../services/sync/panenSyncService';
import { ConflictResolver } from '../services/sync/conflictResolver';
import { useSyncStore } from '../store/syncStore';
import NetInfo from '@react-native-community/netinfo';

interface UsePanenSyncReturn {
  // Sync status
  isSyncing: boolean;
  isOnline: boolean;
  hasQueuedItems: boolean;
  
  // Queue statistics
  queueStats: {
    pending: number;
    processing: number;
    completed: number;
    failed: number;
    totalSize: number;
  };
  
  // Sync statistics
  syncStats: {
    pendingSync: number;
    failedSync: number;
    unresolvedConflicts: number;
    totalSynced: number;
  };
  
  // Actions
  startSync: () => Promise<void>;
  stopSync: () => void;
  retryFailedItems: () => Promise<void>;
  clearQueue: () => Promise<void>;
  autoResolveConflicts: () => Promise<void>;
  
  // Manual sync
  forceSyncPanen: (panenId: string) => Promise<void>;
  cancelSync: (panenId: string) => Promise<void>;
  
  // Queue management
  refreshQueueStats: () => Promise<void>;
  
  // Error handling
  lastError: string | null;
  clearError: () => void;
}

export const usePanenSync = (): UsePanenSyncReturn => {
  const { networkStatus, updateNetworkStatus } = useSyncStore();
  
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasQueuedItems, setHasQueuedItems] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  
  const [queueStats, setQueueStats] = useState({
    pending: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    totalSize: 0,
  });
  
  const [syncStats, setSyncStats] = useState({
    pendingSync: 0,
    failedSync: 0,
    unresolvedConflicts: 0,
    totalSynced: 0,
  });

  const uploadQueue = UploadQueue.getInstance();
  const syncService = PanenSyncService.getInstance();
  const conflictResolver = ConflictResolver.getInstance();

  // Monitor network status
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      updateNetworkStatus({
        isConnected: state.isConnected || false,
        isInternetReachable: state.isInternetReachable || false,
        type: state.type,
      });
    });

    return unsubscribe;
  }, [updateNetworkStatus]);

  // Load queue statistics
  const refreshQueueStats = useCallback(async () => {
    try {
      const stats = await uploadQueue.getUploadStatistics();
      setQueueStats(stats);
      setHasQueuedItems(stats.pending > 0 || stats.processing > 0);
    } catch (error) {
      console.error('Failed to load queue stats:', error);
    }
  }, [uploadQueue]);

  // Load sync statistics
  const refreshSyncStats = useCallback(async () => {
    try {
      const stats = await syncService.getSyncStatistics();
      setSyncStats(stats);
    } catch (error) {
      console.error('Failed to load sync stats:', error);
    }
  }, [syncService]);

  // Start sync process
  const startSync = useCallback(async () => {
    if (isSyncing || !networkStatus.isConnected) {
      return;
    }

    setIsSyncing(true);
    setLastError(null);

    try {
      await uploadQueue.processQueue();
      await syncService.syncPendingPanen();
      
      // Refresh statistics after sync
      await refreshQueueStats();
      await refreshSyncStats();
      
      console.log('Panen sync completed successfully');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Sync failed';
      setLastError(errorMessage);
      console.error('Panen sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, networkStatus.isConnected, uploadQueue, syncService, refreshQueueStats, refreshSyncStats]);

  // Stop sync process
  const stopSync = useCallback(() => {
    setIsSyncing(false);
    // Note: Individual upload items will continue but no new processing will start
  }, []);

  // Retry failed items
  const retryFailedItems = useCallback(async () => {
    setLastError(null);

    try {
      // Get failed queue items and retry them
      await uploadQueue.processQueue();
      
      // Retry failed sync items
      const stats = await syncService.getSyncStatistics();
      if (stats.failedSync > 0) {
        await syncService.syncPendingPanen();
      }
      
      await refreshQueueStats();
      await refreshSyncStats();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Retry failed';
      setLastError(errorMessage);
      console.error('Retry failed items error:', error);
    }
  }, [uploadQueue, syncService, refreshQueueStats, refreshSyncStats]);

  // Clear completed items from queue
  const clearQueue = useCallback(async () => {
    try {
      await uploadQueue.clearCompletedItems();
      await refreshQueueStats();
    } catch (error) {
      console.error('Failed to clear queue:', error);
    }
  }, [uploadQueue, refreshQueueStats]);

  // Auto-resolve conflicts
  const autoResolveConflicts = useCallback(async () => {
    setLastError(null);

    try {
      const results = await conflictResolver.autoResolveConflicts();
      const successCount = results.filter(r => r.success).length;
      const totalCount = results.length;
      
      console.log(`Auto-resolved ${successCount}/${totalCount} conflicts`);
      
      await refreshSyncStats();
      
      if (successCount < totalCount) {
        setLastError(`Some conflicts could not be auto-resolved (${successCount}/${totalCount})`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Auto-resolve failed';
      setLastError(errorMessage);
      console.error('Auto-resolve conflicts error:', error);
    }
  }, [conflictResolver, refreshSyncStats]);

  // Force sync specific panen
  const forceSyncPanen = useCallback(async (panenId: string) => {
    setLastError(null);

    try {
      const success = await syncService.forceSyncPanen(panenId);
      if (!success) {
        setLastError(`Failed to sync panen ${panenId}`);
      }
      
      await refreshQueueStats();
      await refreshSyncStats();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Force sync failed';
      setLastError(errorMessage);
      console.error('Force sync error:', error);
    }
  }, [syncService, refreshQueueStats, refreshSyncStats]);

  // Cancel sync for specific panen
  const cancelSync = useCallback(async (panenId: string) => {
    try {
      await uploadQueue.cancelUpload(panenId);
      await refreshQueueStats();
    } catch (error) {
      console.error('Cancel sync error:', error);
    }
  }, [uploadQueue, refreshQueueStats]);

  // Clear error
  const clearError = useCallback(() => {
    setLastError(null);
  }, []);

  // Auto-sync when coming online
  useEffect(() => {
    if (networkStatus.isConnected && networkStatus.isInternetReachable && hasQueuedItems) {
      startSync();
    }
  }, [networkStatus.isConnected, networkStatus.isInternetReachable, hasQueuedItems, startSync]);

  // Periodic stats refresh
  useEffect(() => {
    const interval = setInterval(() => {
      refreshQueueStats();
      refreshSyncStats();
    }, 10000); // Refresh every 10 seconds

    return () => clearInterval(interval);
  }, [refreshQueueStats, refreshSyncStats]);

  // Initial stats load
  useEffect(() => {
    refreshQueueStats();
    refreshSyncStats();
  }, [refreshQueueStats, refreshSyncStats]);

  return {
    // Sync status
    isSyncing,
    isOnline: networkStatus.isConnected && networkStatus.isInternetReachable,
    hasQueuedItems,
    
    // Statistics
    queueStats,
    syncStats,
    
    // Actions
    startSync,
    stopSync,
    retryFailedItems,
    clearQueue,
    autoResolveConflicts,
    
    // Manual sync
    forceSyncPanen,
    cancelSync,
    
    // Queue management
    refreshQueueStats,
    
    // Error handling
    lastError,
    clearError,
  };
};