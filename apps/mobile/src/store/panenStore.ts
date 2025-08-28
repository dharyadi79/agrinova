import { create } from 'zustand';
import { LocalPanen, PanenConflict } from '../services/storage/models/panenModels';
import { PanenRepository } from '../services/storage/repositories/panenRepository';
import { PanenSyncService } from '../services/sync/panenSyncService';
import { ConflictResolver } from '../services/sync/conflictResolver';

interface PanenState {
  // Data
  panenList: LocalPanen[];
  draftPanen: LocalPanen[];
  pendingSyncPanen: LocalPanen[];
  conflicts: PanenConflict[];
  
  // Loading states
  loading: boolean;
  syncing: boolean;
  error: string | null;
  
  // Statistics
  totalPanen: number;
  totalTbs: number;
  totalWeight: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  
  // Actions
  loadPanenList: (mandorId: string, page?: number, limit?: number) => Promise<void>;
  loadDraftPanen: (mandorId: string) => Promise<void>;
  loadPendingSyncPanen: () => Promise<void>;
  loadConflicts: () => Promise<void>;
  loadStatistics: (mandorId: string) => Promise<void>;
  
  // CRUD operations
  createPanen: (panen: LocalPanen) => void;
  updatePanen: (id: string, updates: Partial<LocalPanen>) => void;
  deletePanen: (id: string) => void;
  
  // Sync operations
  markPanenAsSyncing: (id: string) => void;
  markPanenAsSynced: (id: string) => void;
  markPanenAsFailed: (id: string, error: string) => void;
  
  // Conflict management
  addConflict: (conflict: PanenConflict) => void;
  removeConflict: (id: string) => void;
  
  // Utilities
  clearError: () => void;
  reset: () => void;
}

const panenRepository = PanenRepository.getInstance();
const syncService = PanenSyncService.getInstance();
const conflictResolver = ConflictResolver.getInstance();

export const usePanenStore = create<PanenState>((set, get) => ({
  // Initial state
  panenList: [],
  draftPanen: [],
  pendingSyncPanen: [],
  conflicts: [],
  
  loading: false,
  syncing: false,
  error: null,
  
  totalPanen: 0,
  totalTbs: 0,
  totalWeight: 0,
  pendingCount: 0,
  approvedCount: 0,
  rejectedCount: 0,

  // Load panen list
  loadPanenList: async (mandorId: string, page = 1, limit = 20) => {
    set({ loading: true, error: null });
    
    try {
      const panenList = await panenRepository.getPanenByMandor(
        mandorId, 
        limit, 
        (page - 1) * limit
      );
      
      if (page === 1) {
        set({ panenList, loading: false });
      } else {
        set(state => ({ 
          panenList: [...state.panenList, ...panenList],
          loading: false 
        }));
      }
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to load panen list',
        loading: false 
      });
    }
  },

  // Load draft panen
  loadDraftPanen: async (mandorId: string) => {
    try {
      const draftPanen = await panenRepository.getDraftPanen(mandorId);
      set({ draftPanen });
    } catch (error) {
      console.error('Failed to load draft panen:', error);
    }
  },

  // Load pending sync panen
  loadPendingSyncPanen: async () => {
    try {
      const pendingSyncPanen = await panenRepository.getPendingSyncPanen();
      set({ pendingSyncPanen });
    } catch (error) {
      console.error('Failed to load pending sync panen:', error);
    }
  },

  // Load conflicts
  loadConflicts: async () => {
    try {
      const conflicts = await conflictResolver.getConflictsWithAnalysis();
      set({ conflicts });
    } catch (error) {
      console.error('Failed to load conflicts:', error);
    }
  },

  // Load statistics
  loadStatistics: async (mandorId: string) => {
    try {
      const stats = await panenRepository.getPanenStatistics(mandorId);
      set({
        totalPanen: stats.totalPanen,
        totalTbs: stats.totalTbs,
        totalWeight: stats.totalWeight,
        pendingCount: stats.pendingSync,
        approvedCount: stats.approved,
        rejectedCount: stats.rejected,
      });
    } catch (error) {
      console.error('Failed to load statistics:', error);
    }
  },

  // Create panen
  createPanen: (panen: LocalPanen) => {
    set(state => ({
      draftPanen: [panen, ...state.draftPanen],
      totalPanen: state.totalPanen + 1,
    }));
  },

  // Update panen
  updatePanen: (id: string, updates: Partial<LocalPanen>) => {
    set(state => {
      const updatePanenInList = (list: LocalPanen[]) =>
        list.map(panen => 
          panen.id === id ? { ...panen, ...updates } : panen
        );

      return {
        panenList: updatePanenInList(state.panenList),
        draftPanen: updatePanenInList(state.draftPanen),
        pendingSyncPanen: updatePanenInList(state.pendingSyncPanen),
      };
    });
  },

  // Delete panen
  deletePanen: (id: string) => {
    set(state => ({
      panenList: state.panenList.filter(panen => panen.id !== id),
      draftPanen: state.draftPanen.filter(panen => panen.id !== id),
      pendingSyncPanen: state.pendingSyncPanen.filter(panen => panen.id !== id),
      totalPanen: Math.max(0, state.totalPanen - 1),
    }));
  },

  // Mark panen as syncing
  markPanenAsSyncing: (id: string) => {
    get().updatePanen(id, { syncStatus: 'SYNCING' });
    set({ syncing: true });
  },

  // Mark panen as synced
  markPanenAsSynced: (id: string) => {
    get().updatePanen(id, { 
      syncStatus: 'SYNCED', 
      syncedAt: new Date().toISOString() 
    });
    
    // Move from pending sync to regular list
    set(state => {
      const panenItem = state.pendingSyncPanen.find(p => p.id === id);
      if (panenItem) {
        return {
          pendingSyncPanen: state.pendingSyncPanen.filter(p => p.id !== id),
          panenList: [{ ...panenItem, syncStatus: 'SYNCED' }, ...state.panenList],
          syncing: state.pendingSyncPanen.length <= 1, // Stop syncing if this was the last item
        };
      }
      return { syncing: false };
    });
  },

  // Mark panen as failed
  markPanenAsFailed: (id: string, error: string) => {
    get().updatePanen(id, { 
      syncStatus: 'FAILED',
      lastSyncAttempt: new Date().toISOString(),
    });
    set({ syncing: false, error });
  },

  // Add conflict
  addConflict: (conflict: PanenConflict) => {
    set(state => ({
      conflicts: [conflict, ...state.conflicts.filter(c => c.id !== conflict.id)],
    }));
  },

  // Remove conflict
  removeConflict: (id: string) => {
    set(state => ({
      conflicts: state.conflicts.filter(c => c.id !== id),
    }));
  },

  // Clear error
  clearError: () => {
    set({ error: null });
  },

  // Reset store
  reset: () => {
    set({
      panenList: [],
      draftPanen: [],
      pendingSyncPanen: [],
      conflicts: [],
      loading: false,
      syncing: false,
      error: null,
      totalPanen: 0,
      totalTbs: 0,
      totalWeight: 0,
      pendingCount: 0,
      approvedCount: 0,
      rejectedCount: 0,
    });
  },
}));