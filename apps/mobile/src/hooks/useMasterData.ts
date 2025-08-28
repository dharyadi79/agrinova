import { useState, useEffect, useCallback } from 'react';
import { MasterDataRepository } from '../services/storage/repositories/masterDataRepository';
import { MasterDataSyncService } from '../services/sync/masterDataSyncService';
import { HierarchyService } from '../services/masterData/hierarchyService';
import {
  LocalCompany,
  LocalEstate,
  LocalDivisi,
  LocalBlok,
  LocalEmployee,
  CompanyHierarchy,
  FilteredHierarchy,
} from '../services/storage/models/masterDataModels';
import { HierarchyNode } from '../services/masterData/hierarchyService';
import { useAuthStore } from '../store/authStore';

interface UseMasterDataReturn {
  // Data
  hierarchy: CompanyHierarchy | null;
  hierarchyTree: HierarchyNode[];
  filteredData: FilteredHierarchy;
  availableBlok: LocalBlok[];
  availableEmployees: LocalEmployee[];
  
  // Loading states
  loading: boolean;
  syncing: boolean;
  initializing: boolean;
  
  // Statistics
  statistics: {
    isInProgress: boolean;
    lastSyncTime?: string;
    companies: number;
    estates: number;
    divisi: number;
    blok: number;
    employees: number;
  };
  
  hierarchyStats: {
    estates: number;
    divisi: number;
    blok: number;
    employees: number;
    totalArea: number;
    activePalms: number;
  };
  
  // Actions
  loadHierarchy: (forceRefresh?: boolean) => Promise<void>;
  loadHierarchyTree: () => Promise<void>;
  filterData: (filters: {
    search?: string;
    estateId?: string;
    divisiId?: string;
    includeInactive?: boolean;
  }) => Promise<void>;
  loadAvailableBlok: () => Promise<void>;
  searchEmployees: (searchTerm: string) => Promise<void>;
  
  // Sync actions
  syncMasterData: (forceFullSync?: boolean) => Promise<void>;
  forceSyncMasterData: (type: 'companies' | 'estates' | 'divisi' | 'blok' | 'employees') => Promise<void>;
  performInitialSync: () => Promise<void>;
  
  // Navigation helpers
  getBreadcrumb: (targetId: string, targetType: 'estate' | 'divisi' | 'blok') => Promise<Array<{ id: string; name: string; type: string }>>;
  getChildren: (parentId: string, parentType: 'company' | 'estate' | 'divisi') => Promise<HierarchyNode[]>;
  
  // Validation
  validateIntegrity: () => Promise<{ isValid: boolean; issues: string[] }>;
  isInitialSyncNeeded: () => Promise<boolean>;
  
  // Error handling
  error: string | null;
  clearError: () => void;
  
  // Cache management
  clearCache: () => void;
  refresh: () => Promise<void>;
}

export const useMasterData = (): UseMasterDataReturn => {
  const { user } = useAuthStore();
  
  const [hierarchy, setHierarchy] = useState<CompanyHierarchy | null>(null);
  const [hierarchyTree, setHierarchyTree] = useState<HierarchyNode[]>([]);
  const [filteredData, setFilteredData] = useState<FilteredHierarchy>({
    companies: [],
    estates: [],
    divisi: [],
    blok: [],
    totalItems: 0,
  });
  const [availableBlok, setAvailableBlok] = useState<LocalBlok[]>([]);
  const [availableEmployees, setAvailableEmployees] = useState<LocalEmployee[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [statistics, setStatistics] = useState({
    isInProgress: false,
    lastSyncTime: undefined as string | undefined,
    companies: 0,
    estates: 0,
    divisi: 0,
    blok: 0,
    employees: 0,
  });
  
  const [hierarchyStats, setHierarchyStats] = useState({
    estates: 0,
    divisi: 0,
    blok: 0,
    employees: 0,
    totalArea: 0,
    activePalms: 0,
  });

  const repository = MasterDataRepository.getInstance();
  const syncService = MasterDataSyncService.getInstance();
  const hierarchyService = HierarchyService.getInstance();

  // Load hierarchy data
  const loadHierarchy = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    
    try {
      const hierarchyData = await hierarchyService.getUserHierarchy(forceRefresh);
      setHierarchy(hierarchyData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load hierarchy');
      console.error('Failed to load hierarchy:', err);
    } finally {
      setLoading(false);
    }
  }, [hierarchyService]);

  // Load hierarchy as tree structure
  const loadHierarchyTree = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const tree = await hierarchyService.getHierarchyTree();
      setHierarchyTree(tree);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load hierarchy tree');
      console.error('Failed to load hierarchy tree:', err);
    } finally {
      setLoading(false);
    }
  }, [hierarchyService]);

  // Filter data based on criteria
  const filterData = useCallback(async (filters: {
    search?: string;
    estateId?: string;
    divisiId?: string;
    includeInactive?: boolean;
  }) => {
    setLoading(true);
    setError(null);
    
    try {
      const filtered = await hierarchyService.getFilteredHierarchy(filters);
      setFilteredData(filtered);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to filter data');
      console.error('Failed to filter data:', err);
    } finally {
      setLoading(false);
    }
  }, [hierarchyService]);

  // Load available blok for panen input
  const loadAvailableBlok = useCallback(async () => {
    try {
      const blok = await hierarchyService.getAvailableBlokForPanen();
      setAvailableBlok(blok);
    } catch (err) {
      console.error('Failed to load available blok:', err);
    }
  }, [hierarchyService]);

  // Search employees
  const searchEmployees = useCallback(async (searchTerm: string) => {
    try {
      const employees = await hierarchyService.getAvailableEmployees(searchTerm);
      setAvailableEmployees(employees);
    } catch (err) {
      console.error('Failed to search employees:', err);
    }
  }, [hierarchyService]);

  // Sync master data
  const syncMasterData = useCallback(async (forceFullSync = false) => {
    setSyncing(true);
    setError(null);
    
    try {
      await syncService.syncMasterData(forceFullSync);
      
      // Refresh data after sync
      hierarchyService.clearCache();
      await loadHierarchy(true);
      await loadStatistics();
      await loadHierarchyStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed');
      console.error('Sync failed:', err);
    } finally {
      setSyncing(false);
    }
  }, [syncService, hierarchyService, loadHierarchy]);

  // Force sync specific data type
  const forceSyncMasterData = useCallback(async (
    type: 'companies' | 'estates' | 'divisi' | 'blok' | 'employees'
  ) => {
    setSyncing(true);
    setError(null);
    
    try {
      await syncService.forceSyncMasterData(type);
      
      // Refresh data after sync
      hierarchyService.clearCache();
      await loadHierarchy(true);
      await loadStatistics();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to sync ${type}`);
      console.error(`Failed to sync ${type}:`, err);
    } finally {
      setSyncing(false);
    }
  }, [syncService, hierarchyService, loadHierarchy]);

  // Perform initial sync
  const performInitialSync = useCallback(async () => {
    setInitializing(true);
    setError(null);
    
    try {
      await syncService.performInitialSync();
      
      // Load data after initial sync
      await loadHierarchy(true);
      await loadStatistics();
      await loadHierarchyStats();
      await loadAvailableBlok();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Initial sync failed');
      console.error('Initial sync failed:', err);
    } finally {
      setInitializing(false);
    }
  }, [syncService, loadHierarchy, loadAvailableBlok]);

  // Load statistics
  const loadStatistics = useCallback(async () => {
    try {
      const stats = await syncService.getSyncStatistics();
      setStatistics(stats);
    } catch (err) {
      console.error('Failed to load statistics:', err);
    }
  }, [syncService]);

  // Load hierarchy statistics
  const loadHierarchyStats = useCallback(async () => {
    try {
      const stats = await hierarchyService.getHierarchyStatistics();
      setHierarchyStats(stats);
    } catch (err) {
      console.error('Failed to load hierarchy statistics:', err);
    }
  }, [hierarchyService]);

  // Get breadcrumb for navigation
  const getBreadcrumb = useCallback(async (
    targetId: string,
    targetType: 'estate' | 'divisi' | 'blok'
  ) => {
    return hierarchyService.getBreadcrumb(targetId, targetType);
  }, [hierarchyService]);

  // Get children of a node
  const getChildren = useCallback(async (
    parentId: string,
    parentType: 'company' | 'estate' | 'divisi'
  ) => {
    return hierarchyService.getChildren(parentId, parentType);
  }, [hierarchyService]);

  // Validate data integrity
  const validateIntegrity = useCallback(async () => {
    return hierarchyService.validateHierarchy();
  }, [hierarchyService]);

  // Check if initial sync is needed
  const isInitialSyncNeeded = useCallback(async () => {
    return syncService.isInitialSyncNeeded();
  }, [syncService]);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Clear cache
  const clearCache = useCallback(() => {
    hierarchyService.clearCache();
  }, [hierarchyService]);

  // Refresh all data
  const refresh = useCallback(async () => {
    setError(null);
    
    try {
      hierarchyService.clearCache();
      await Promise.all([
        loadHierarchy(true),
        loadStatistics(),
        loadHierarchyStats(),
        loadAvailableBlok(),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh data');
      console.error('Failed to refresh data:', err);
    }
  }, [hierarchyService, loadHierarchy, loadStatistics, loadHierarchyStats, loadAvailableBlok]);

  // Auto-load data when user changes
  useEffect(() => {
    if (user?.id) {
      loadHierarchy();
      loadStatistics();
      loadHierarchyStats();
      loadAvailableBlok();
    }
  }, [user?.id, loadHierarchy, loadStatistics, loadHierarchyStats, loadAvailableBlok]);

  // Check for initial sync on mount
  useEffect(() => {
    const checkInitialSync = async () => {
      if (user?.id) {
        const syncNeeded = await isInitialSyncNeeded();
        if (syncNeeded) {
          await performInitialSync();
        }
      }
    };

    checkInitialSync();
  }, [user?.id, isInitialSyncNeeded, performInitialSync]);

  // Periodic statistics refresh
  useEffect(() => {
    if (!user?.id) return;

    const interval = setInterval(() => {
      loadStatistics();
    }, 60000); // Refresh every minute

    return () => clearInterval(interval);
  }, [user?.id, loadStatistics]);

  return {
    // Data
    hierarchy,
    hierarchyTree,
    filteredData,
    availableBlok,
    availableEmployees,
    
    // Loading states
    loading,
    syncing,
    initializing,
    
    // Statistics
    statistics,
    hierarchyStats,
    
    // Actions
    loadHierarchy,
    loadHierarchyTree,
    filterData,
    loadAvailableBlok,
    searchEmployees,
    
    // Sync actions
    syncMasterData,
    forceSyncMasterData,
    performInitialSync,
    
    // Navigation helpers
    getBreadcrumb,
    getChildren,
    
    // Validation
    validateIntegrity,
    isInitialSyncNeeded,
    
    // Error handling
    error,
    clearError,
    
    // Cache management
    clearCache,
    refresh,
  };
};