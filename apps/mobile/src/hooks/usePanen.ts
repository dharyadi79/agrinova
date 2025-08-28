import { useState, useEffect, useCallback } from 'react';
import { PanenRepository } from '../services/storage/repositories/panenRepository';
import { PanenSyncService } from '../services/sync/panenSyncService';
import { UploadQueue } from '../services/sync/uploadQueue';
import { ConflictResolver } from '../services/sync/conflictResolver';
import { 
  LocalPanen, 
  LocalPanenDetail, 
  PanenConflict 
} from '../services/storage/models/panenModels';
import { CreatePanenRequest } from '../../../domains/panen/entities/Panen';
import { useAuthStore } from '../store/authStore';
import { useSyncStore } from '../store/syncStore';

interface UsePanenReturn {
  // Data
  panenList: LocalPanen[];
  draftPanen: LocalPanen[];
  currentPanen: LocalPanen | null;
  panenDetails: LocalPanenDetail[];
  conflicts: PanenConflict[];
  
  // Loading states
  loading: boolean;
  saving: boolean;
  syncing: boolean;
  
  // Statistics
  statistics: {
    totalPanen: number;
    totalTbs: number;
    totalWeight: number;
    pendingSync: number;
    approved: number;
    rejected: number;
  };
  
  // Actions
  createPanen: (panenData: CreatePanenRequest) => Promise<LocalPanen>;
  updatePanen: (id: string, updates: Partial<LocalPanen>) => Promise<void>;
  deletePanen: (id: string) => Promise<void>;
  submitPanen: (id: string) => Promise<void>;
  
  // Sync actions
  syncPanen: (id?: string) => Promise<void>;
  retrySync: (id: string) => Promise<void>;
  
  // Conflict resolution
  resolveConflict: (conflictId: string, strategy: 'KEEP_LOCAL' | 'KEEP_SERVER' | 'MERGE') => Promise<void>;
  
  // Data loading
  loadPanen: (id: string) => Promise<void>;
  loadPanenList: (page?: number, limit?: number) => Promise<void>;
  loadDraftPanen: () => Promise<void>;
  refresh: () => Promise<void>;
  
  // Error handling
  error: string | null;
  clearError: () => void;
}

export const usePanen = (): UsePanenReturn => {
  const { user } = useAuthStore();
  const { startSync } = useSyncStore();
  
  const [panenList, setPanenList] = useState<LocalPanen[]>([]);
  const [draftPanen, setDraftPanen] = useState<LocalPanen[]>([]);
  const [currentPanen, setCurrentPanen] = useState<LocalPanen | null>(null);
  const [panenDetails, setPanenDetails] = useState<LocalPanenDetail[]>([]);
  const [conflicts, setConflicts] = useState<PanenConflict[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [statistics, setStatistics] = useState({
    totalPanen: 0,
    totalTbs: 0,
    totalWeight: 0,
    pendingSync: 0,
    approved: 0,
    rejected: 0,
  });

  const panenRepository = PanenRepository.getInstance();
  const syncService = PanenSyncService.getInstance();
  const uploadQueue = UploadQueue.getInstance();
  const conflictResolver = ConflictResolver.getInstance();

  // Load panen list
  const loadPanenList = useCallback(async (page = 1, limit = 20) => {
    if (!user?.id) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const list = await panenRepository.getPanenByMandor(user.id, limit, (page - 1) * limit);
      
      if (page === 1) {
        setPanenList(list);
      } else {
        setPanenList(prev => [...prev, ...list]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load panen list');
      console.error('Failed to load panen list:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id, panenRepository]);

  // Load draft panen
  const loadDraftPanen = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      const drafts = await panenRepository.getDraftPanen(user.id);
      setDraftPanen(drafts);
    } catch (err) {
      console.error('Failed to load draft panen:', err);
    }
  }, [user?.id, panenRepository]);

  // Load specific panen with details
  const loadPanen = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    
    try {
      const result = await panenRepository.getPanenWithDetails(id);
      
      if (result) {
        setCurrentPanen(result.panen);
        setPanenDetails(result.details);
      } else {
        setError('Panen not found');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load panen');
      console.error('Failed to load panen:', err);
    } finally {
      setLoading(false);
    }
  }, [panenRepository]);

  // Load statistics
  const loadStatistics = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      const stats = await panenRepository.getPanenStatistics(user.id);
      setStatistics(stats);
    } catch (err) {
      console.error('Failed to load statistics:', err);
    }
  }, [user?.id, panenRepository]);

  // Load conflicts
  const loadConflicts = useCallback(async () => {
    try {
      const unresolvedConflicts = await conflictResolver.getConflictsWithAnalysis();
      setConflicts(unresolvedConflicts);
    } catch (err) {
      console.error('Failed to load conflicts:', err);
    }
  }, [conflictResolver]);

  // Create new panen
  const createPanen = useCallback(async (panenData: CreatePanenRequest): Promise<LocalPanen> => {
    if (!user?.id) {
      throw new Error('User not authenticated');
    }

    setSaving(true);
    setError(null);

    try {
      const deviceId = 'device-id'; // Get from device info
      const newPanen = await panenRepository.createPanen(panenData, user.id, deviceId);
      
      // Refresh lists
      await loadDraftPanen();
      await loadStatistics();
      
      return newPanen;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create panen';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setSaving(false);
    }
  }, [user?.id, panenRepository, loadDraftPanen, loadStatistics]);

  // Update panen
  const updatePanen = useCallback(async (id: string, updates: Partial<LocalPanen>) => {
    setSaving(true);
    setError(null);

    try {
      await panenRepository.updatePanen(id, updates);
      
      // Update current panen if it's the one being updated
      if (currentPanen?.id === id) {
        setCurrentPanen(prev => prev ? { ...prev, ...updates } : null);
      }
      
      // Refresh lists
      await loadPanenList();
      await loadDraftPanen();
      await loadStatistics();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update panen';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setSaving(false);
    }
  }, [currentPanen?.id, panenRepository, loadPanenList, loadDraftPanen, loadStatistics]);

  // Delete panen
  const deletePanen = useCallback(async (id: string) => {
    setSaving(true);
    setError(null);

    try {
      await panenRepository.deletePanen(id);
      
      // Clear current panen if it's the one being deleted
      if (currentPanen?.id === id) {
        setCurrentPanen(null);
        setPanenDetails([]);
      }
      
      // Refresh lists
      await loadPanenList();
      await loadDraftPanen();
      await loadStatistics();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete panen';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setSaving(false);
    }
  }, [currentPanen?.id, panenRepository, loadPanenList, loadDraftPanen, loadStatistics]);

  // Submit panen (change status to PENDING and add to sync queue)
  const submitPanen = useCallback(async (id: string) => {
    setSaving(true);
    setError(null);

    try {
      await panenRepository.updatePanen(id, { 
        status: 'PENDING',
        syncStatus: 'PENDING',
      });
      
      // Add to upload queue with high priority
      await uploadQueue.addPanenToQueue(id, 'CREATE', 3);
      
      // Trigger sync if online
      await startSync();
      
      // Refresh data
      await loadPanenList();
      await loadDraftPanen();
      await loadStatistics();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to submit panen';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setSaving(false);
    }
  }, [panenRepository, uploadQueue, startSync, loadPanenList, loadDraftPanen, loadStatistics]);

  // Sync panen
  const syncPanen = useCallback(async (id?: string) => {
    setSyncing(true);
    setError(null);

    try {
      if (id) {
        await syncService.forceSyncPanen(id);
      } else {
        await syncService.syncPendingPanen();
      }
      
      // Refresh data after sync
      await loadPanenList();
      await loadStatistics();
      await loadConflicts();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Sync failed';
      setError(errorMessage);
      console.error('Sync failed:', err);
    } finally {
      setSyncing(false);
    }
  }, [syncService, loadPanenList, loadStatistics, loadConflicts]);

  // Retry sync for failed panen
  const retrySync = useCallback(async (id: string) => {
    setSyncing(true);
    setError(null);

    try {
      await syncService.retryFailedSync(id);
      
      // Refresh data
      await loadPanenList();
      await loadStatistics();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Retry sync failed';
      setError(errorMessage);
      console.error('Retry sync failed:', err);
    } finally {
      setSyncing(false);
    }
  }, [syncService, loadPanenList, loadStatistics]);

  // Resolve conflict
  const resolveConflict = useCallback(async (
    conflictId: string, 
    strategy: 'KEEP_LOCAL' | 'KEEP_SERVER' | 'MERGE'
  ) => {
    if (!user?.id) return;

    setSaving(true);
    setError(null);

    try {
      await conflictResolver.resolveConflict(conflictId, strategy, user.id);
      
      // Refresh data
      await loadConflicts();
      await loadPanenList();
      await loadStatistics();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to resolve conflict';
      setError(errorMessage);
      console.error('Failed to resolve conflict:', err);
    } finally {
      setSaving(false);
    }
  }, [user?.id, conflictResolver, loadConflicts, loadPanenList, loadStatistics]);

  // Refresh all data
  const refresh = useCallback(async () => {
    setError(null);
    
    try {
      await Promise.all([
        loadPanenList(),
        loadDraftPanen(),
        loadStatistics(),
        loadConflicts(),
      ]);
    } catch (err) {
      console.error('Failed to refresh data:', err);
    }
  }, [loadPanenList, loadDraftPanen, loadStatistics, loadConflicts]);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Initialize data on mount
  useEffect(() => {
    if (user?.id) {
      refresh();
    }
  }, [user?.id, refresh]);

  // Auto-refresh data periodically
  useEffect(() => {
    if (!user?.id) return;

    const interval = setInterval(() => {
      loadStatistics();
      loadConflicts();
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, [user?.id, loadStatistics, loadConflicts]);

  return {
    // Data
    panenList,
    draftPanen,
    currentPanen,
    panenDetails,
    conflicts,
    
    // Loading states
    loading,
    saving,
    syncing,
    
    // Statistics
    statistics,
    
    // Actions
    createPanen,
    updatePanen,
    deletePanen,
    submitPanen,
    
    // Sync actions
    syncPanen,
    retrySync,
    
    // Conflict resolution
    resolveConflict,
    
    // Data loading
    loadPanen,
    loadPanenList,
    loadDraftPanen,
    refresh,
    
    // Error handling
    error,
    clearError,
  };
};