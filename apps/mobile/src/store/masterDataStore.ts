import { create } from 'zustand';
import {
  LocalCompany,
  LocalEstate,
  LocalDivisi,
  LocalBlok,
  LocalEmployee,
  CompanyHierarchy,
} from '../services/storage/models/masterDataModels';
import { HierarchyNode } from '../services/masterData/hierarchyService';

interface MasterDataState {
  // Core data
  hierarchy: CompanyHierarchy | null;
  hierarchyTree: HierarchyNode[];
  
  // Filtered lists
  companies: LocalCompany[];
  estates: LocalEstate[];
  divisi: LocalDivisi[];
  blok: LocalBlok[];
  employees: LocalEmployee[];
  
  // Available data for forms
  availableBlok: LocalBlok[];
  availableEmployees: LocalEmployee[];
  
  // UI state
  selectedCompany: LocalCompany | null;
  selectedEstate: LocalEstate | null;
  selectedDivisi: LocalDivisi | null;
  selectedBlok: LocalBlok | null;
  
  // Loading states
  loading: boolean;
  syncing: boolean;
  error: string | null;
  
  // Statistics
  syncStats: {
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
  
  // Filters
  filters: {
    search: string;
    estateId?: string;
    divisiId?: string;
    includeInactive: boolean;
  };
  
  // Actions - Data loading
  setHierarchy: (hierarchy: CompanyHierarchy | null) => void;
  setHierarchyTree: (tree: HierarchyNode[]) => void;
  setFilteredData: (data: {
    companies: LocalCompany[];
    estates: LocalEstate[];
    divisi: LocalDivisi[];
    blok: LocalBlok[];
  }) => void;
  setAvailableBlok: (blok: LocalBlok[]) => void;
  setAvailableEmployees: (employees: LocalEmployee[]) => void;
  
  // Actions - Selection
  selectCompany: (company: LocalCompany | null) => void;
  selectEstate: (estate: LocalEstate | null) => void;
  selectDivisi: (divisi: LocalDivisi | null) => void;
  selectBlok: (blok: LocalBlok | null) => void;
  clearSelection: () => void;
  
  // Actions - UI state
  setLoading: (loading: boolean) => void;
  setSyncing: (syncing: boolean) => void;
  setError: (error: string | null) => void;
  
  // Actions - Statistics
  setSyncStats: (stats: any) => void;
  setHierarchyStats: (stats: any) => void;
  
  // Actions - Filters
  setFilters: (filters: Partial<typeof defaultFilters>) => void;
  clearFilters: () => void;
  
  // Actions - Utilities
  reset: () => void;
  clearCache: () => void;
  
  // Getters
  getEstatesByCompany: (companyId: string) => LocalEstate[];
  getDivisiByEstate: (estateId: string) => LocalDivisi[];
  getBlokByDivisi: (divisiId: string) => LocalBlok[];
  getEmployeesByCompany: (companyId: string) => LocalEmployee[];
  
  // Search functions
  searchBlok: (searchTerm: string) => LocalBlok[];
  searchEmployees: (searchTerm: string) => LocalEmployee[];
}

const defaultFilters = {
  search: '',
  estateId: undefined as string | undefined,
  divisiId: undefined as string | undefined,
  includeInactive: false,
};

export const useMasterDataStore = create<MasterDataState>((set, get) => ({
  // Initial state
  hierarchy: null,
  hierarchyTree: [],
  companies: [],
  estates: [],
  divisi: [],
  blok: [],
  employees: [],
  availableBlok: [],
  availableEmployees: [],
  
  selectedCompany: null,
  selectedEstate: null,
  selectedDivisi: null,
  selectedBlok: null,
  
  loading: false,
  syncing: false,
  error: null,
  
  syncStats: {
    isInProgress: false,
    lastSyncTime: undefined,
    companies: 0,
    estates: 0,
    divisi: 0,
    blok: 0,
    employees: 0,
  },
  
  hierarchyStats: {
    estates: 0,
    divisi: 0,
    blok: 0,
    employees: 0,
    totalArea: 0,
    activePalms: 0,
  },
  
  filters: defaultFilters,

  // Data loading actions
  setHierarchy: (hierarchy) => {
    set({ hierarchy });
    
    // Auto-populate filtered data from hierarchy
    if (hierarchy) {
      const companies = [hierarchy.company];
      const estates = hierarchy.estates.map(e => e.estate);
      const divisi = hierarchy.estates.flatMap(e => e.divisi.map(d => d.divisi));
      const blok = hierarchy.estates.flatMap(e => 
        e.divisi.flatMap(d => d.blok)
      );
      
      set({ companies, estates, divisi, blok });
    }
  },

  setHierarchyTree: (hierarchyTree) => set({ hierarchyTree }),

  setFilteredData: (data) => {
    set({
      companies: data.companies,
      estates: data.estates,
      divisi: data.divisi,
      blok: data.blok,
    });
  },

  setAvailableBlok: (availableBlok) => set({ availableBlok }),

  setAvailableEmployees: (availableEmployees) => set({ availableEmployees }),

  // Selection actions
  selectCompany: (company) => {
    set({
      selectedCompany: company,
      selectedEstate: null,
      selectedDivisi: null,
      selectedBlok: null,
    });
  },

  selectEstate: (estate) => {
    set({
      selectedEstate: estate,
      selectedDivisi: null,
      selectedBlok: null,
    });
  },

  selectDivisi: (divisi) => {
    set({
      selectedDivisi: divisi,
      selectedBlok: null,
    });
  },

  selectBlok: (blok) => set({ selectedBlok: blok }),

  clearSelection: () => {
    set({
      selectedCompany: null,
      selectedEstate: null,
      selectedDivisi: null,
      selectedBlok: null,
    });
  },

  // UI state actions
  setLoading: (loading) => set({ loading }),
  setSyncing: (syncing) => set({ syncing }),
  setError: (error) => set({ error }),

  // Statistics actions
  setSyncStats: (syncStats) => set({ syncStats }),
  setHierarchyStats: (hierarchyStats) => set({ hierarchyStats }),

  // Filter actions
  setFilters: (newFilters) => {
    set(state => ({
      filters: { ...state.filters, ...newFilters }
    }));
  },

  clearFilters: () => set({ filters: defaultFilters }),

  // Utility actions
  reset: () => {
    set({
      hierarchy: null,
      hierarchyTree: [],
      companies: [],
      estates: [],
      divisi: [],
      blok: [],
      employees: [],
      availableBlok: [],
      availableEmployees: [],
      selectedCompany: null,
      selectedEstate: null,
      selectedDivisi: null,
      selectedBlok: null,
      loading: false,
      syncing: false,
      error: null,
      filters: defaultFilters,
    });
  },

  clearCache: () => {
    // This would trigger a re-fetch of data
    set({ hierarchy: null });
  },

  // Getter functions
  getEstatesByCompany: (companyId) => {
    const { estates } = get();
    return estates.filter(estate => estate.companyId === companyId);
  },

  getDivisiByEstate: (estateId) => {
    const { divisi } = get();
    return divisi.filter(d => d.estateId === estateId);
  },

  getBlokByDivisi: (divisiId) => {
    const { blok } = get();
    return blok.filter(b => b.divisiId === divisiId);
  },

  getEmployeesByCompany: (companyId) => {
    const { employees } = get();
    return employees.filter(emp => emp.companyId === companyId);
  },

  // Search functions
  searchBlok: (searchTerm) => {
    const { availableBlok } = get();
    const term = searchTerm.toLowerCase();
    
    return availableBlok.filter(blok =>
      blok.name.toLowerCase().includes(term) ||
      blok.code.toLowerCase().includes(term)
    );
  },

  searchEmployees: (searchTerm) => {
    const { availableEmployees } = get();
    const term = searchTerm.toLowerCase();
    
    return availableEmployees.filter(emp =>
      emp.fullName.toLowerCase().includes(term) ||
      emp.employeeId.toLowerCase().includes(term)
    );
  },
}));