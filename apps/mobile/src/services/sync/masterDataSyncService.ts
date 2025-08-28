import { ApiService } from '../api/apiService';
import { MasterDataRepository } from '../storage/repositories/masterDataRepository';
import { StorageService } from '../storage/storageService';
import {
  LocalCompany,
  LocalEstate,
  LocalDivisi,
  LocalBlok,
  LocalEmployee,
  MasterDataSyncQueue,
  transformToLocalCompany,
  transformToLocalEstate,
  transformToLocalDivisi,
  transformToLocalBlok,
  transformToLocalEmployee,
} from '../storage/models/masterDataModels';
import NetInfo from '@react-native-community/netinfo';

export class MasterDataSyncService {
  private static instance: MasterDataSyncService;
  private repository: MasterDataRepository;
  private syncInProgress = false;
  private syncInterval?: NodeJS.Timeout;

  private constructor() {
    this.repository = MasterDataRepository.getInstance();
  }

  static getInstance(): MasterDataSyncService {
    if (!MasterDataSyncService.instance) {
      MasterDataSyncService.instance = new MasterDataSyncService();
    }
    return MasterDataSyncService.instance;
  }

  async initialize(): Promise<void> {
    await this.repository.initializeTables();
    this.startPeriodicSync();
  }

  private startPeriodicSync(): void {
    // Sync master data every 30 minutes when online
    this.syncInterval = setInterval(async () => {
      const networkState = await NetInfo.fetch();
      if (networkState.isConnected && networkState.isInternetReachable) {
        await this.syncMasterData();
      }
    }, 30 * 60 * 1000);
  }

  stopPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = undefined;
    }
  }

  async syncMasterData(forceFullSync = false): Promise<void> {
    if (this.syncInProgress) {
      console.log('Master data sync already in progress');
      return;
    }

    this.syncInProgress = true;
    console.log('Starting master data sync...');

    try {
      const userData = await StorageService.getUserData();
      if (!userData?.companyId) {
        console.log('No user company data found, skipping master data sync');
        return;
      }

      // Sync in hierarchy order: companies -> estates -> divisi -> blok -> employees
      await this.syncCompanies(userData.companyId, forceFullSync);
      await this.syncEstates(userData.companyId, forceFullSync);
      await this.syncDivisi(userData.companyId, forceFullSync);
      await this.syncBlok(userData.companyId, forceFullSync);
      await this.syncEmployees(userData.companyId, forceFullSync);

      // Set user access based on their role and company
      await this.setupUserAccess(userData);

      console.log('Master data sync completed successfully');
    } catch (error) {
      console.error('Master data sync failed:', error);
      throw error;
    } finally {
      this.syncInProgress = false;
    }
  }

  private async syncCompanies(companyId: string, forceFullSync: boolean): Promise<void> {
    try {
      console.log('Syncing companies...');

      let lastSyncTime: string | undefined;
      if (!forceFullSync) {
        const metadata = await this.repository.getSyncMetadata('companies');
        lastSyncTime = metadata?.lastSyncTime;
      }

      const params: any = { companyId };
      if (lastSyncTime) {
        params.since = lastSyncTime;
      }

      const serverCompanies = await ApiService.get('/companies', { params });
      
      if (serverCompanies.length > 0) {
        const localCompanies = serverCompanies.map((company: any) =>
          transformToLocalCompany({
            ...company,
            syncStatus: 'SYNCED',
            syncedAt: new Date().toISOString(),
          })
        );

        await this.repository.bulkInsertCompanies(localCompanies);
        
        await this.repository.updateSyncMetadata({
          tableName: 'companies',
          lastSyncTime: new Date().toISOString(),
          totalRecords: localCompanies.length,
          syncedRecords: localCompanies.length,
          failedRecords: 0,
          version: 1,
        });

        console.log(`Synced ${localCompanies.length} companies`);
      }
    } catch (error) {
      console.error('Failed to sync companies:', error);
      throw error;
    }
  }

  private async syncEstates(companyId: string, forceFullSync: boolean): Promise<void> {
    try {
      console.log('Syncing estates...');

      let lastSyncTime: string | undefined;
      if (!forceFullSync) {
        const metadata = await this.repository.getSyncMetadata('estates');
        lastSyncTime = metadata?.lastSyncTime;
      }

      const params: any = { companyId };
      if (lastSyncTime) {
        params.since = lastSyncTime;
      }

      const serverEstates = await ApiService.get('/estates', { params });
      
      if (serverEstates.length > 0) {
        const localEstates = serverEstates.map((estate: any) =>
          transformToLocalEstate({
            ...estate,
            syncStatus: 'SYNCED',
            syncedAt: new Date().toISOString(),
          })
        );

        await this.repository.bulkInsertEstates(localEstates);
        
        await this.repository.updateSyncMetadata({
          tableName: 'estates',
          lastSyncTime: new Date().toISOString(),
          totalRecords: localEstates.length,
          syncedRecords: localEstates.length,
          failedRecords: 0,
          version: 1,
        });

        console.log(`Synced ${localEstates.length} estates`);
      }
    } catch (error) {
      console.error('Failed to sync estates:', error);
      throw error;
    }
  }

  private async syncDivisi(companyId: string, forceFullSync: boolean): Promise<void> {
    try {
      console.log('Syncing divisi...');

      let lastSyncTime: string | undefined;
      if (!forceFullSync) {
        const metadata = await this.repository.getSyncMetadata('divisi');
        lastSyncTime = metadata?.lastSyncTime;
      }

      const params: any = { companyId };
      if (lastSyncTime) {
        params.since = lastSyncTime;
      }

      const serverDivisi = await ApiService.get('/divisi', { params });
      
      if (serverDivisi.length > 0) {
        const localDivisi = serverDivisi.map((divisi: any) =>
          transformToLocalDivisi({
            ...divisi,
            syncStatus: 'SYNCED',
            syncedAt: new Date().toISOString(),
          })
        );

        await this.repository.bulkInsertDivisi(localDivisi);
        
        await this.repository.updateSyncMetadata({
          tableName: 'divisi',
          lastSyncTime: new Date().toISOString(),
          totalRecords: localDivisi.length,
          syncedRecords: localDivisi.length,
          failedRecords: 0,
          version: 1,
        });

        console.log(`Synced ${localDivisi.length} divisi`);
      }
    } catch (error) {
      console.error('Failed to sync divisi:', error);
      throw error;
    }
  }

  private async syncBlok(companyId: string, forceFullSync: boolean): Promise<void> {
    try {
      console.log('Syncing blok...');

      let lastSyncTime: string | undefined;
      if (!forceFullSync) {
        const metadata = await this.repository.getSyncMetadata('blok');
        lastSyncTime = metadata?.lastSyncTime;
      }

      const params: any = { companyId };
      if (lastSyncTime) {
        params.since = lastSyncTime;
      }

      const serverBlok = await ApiService.get('/blok', { params });
      
      if (serverBlok.length > 0) {
        const localBlok = serverBlok.map((blok: any) =>
          transformToLocalBlok({
            ...blok,
            syncStatus: 'SYNCED',
            syncedAt: new Date().toISOString(),
          })
        );

        await this.repository.bulkInsertBlok(localBlok);
        
        await this.repository.updateSyncMetadata({
          tableName: 'blok',
          lastSyncTime: new Date().toISOString(),
          totalRecords: localBlok.length,
          syncedRecords: localBlok.length,
          failedRecords: 0,
          version: 1,
        });

        console.log(`Synced ${localBlok.length} blok`);
      }
    } catch (error) {
      console.error('Failed to sync blok:', error);
      throw error;
    }
  }

  private async syncEmployees(companyId: string, forceFullSync: boolean): Promise<void> {
    try {
      console.log('Syncing employees...');

      let lastSyncTime: string | undefined;
      if (!forceFullSync) {
        const metadata = await this.repository.getSyncMetadata('employees');
        lastSyncTime = metadata?.lastSyncTime;
      }

      const params: any = { companyId };
      if (lastSyncTime) {
        params.since = lastSyncTime;
      }

      const serverEmployees = await ApiService.get('/employees', { params });
      
      if (serverEmployees.length > 0) {
        const localEmployees = serverEmployees.map((employee: any) =>
          transformToLocalEmployee({
            ...employee,
            syncStatus: 'SYNCED',
            syncedAt: new Date().toISOString(),
          })
        );

        await this.repository.bulkInsertEmployees(localEmployees);
        
        await this.repository.updateSyncMetadata({
          tableName: 'employees',
          lastSyncTime: new Date().toISOString(),
          totalRecords: localEmployees.length,
          syncedRecords: localEmployees.length,
          failedRecords: 0,
          version: 1,
        });

        console.log(`Synced ${localEmployees.length} employees`);
      }
    } catch (error) {
      console.error('Failed to sync employees:', error);
      throw error;
    }
  }

  private async setupUserAccess(userData: any): Promise<void> {
    try {
      console.log('Setting up user access...');

      // Get user access from server based on role
      const userAccess = await ApiService.get(`/users/${userData.id}/access`);
      
      await this.repository.setUserAccess({
        userId: userData.id,
        companyId: userData.companyId,
        estateIds: userAccess.estateIds || [],
        divisiIds: userAccess.divisiIds || [],
        hasFullAccess: userAccess.hasFullAccess || false,
      });

      console.log('User access setup completed');
    } catch (error) {
      console.error('Failed to setup user access:', error);
      
      // Fallback: give access to all data for current company
      await this.repository.setUserAccess({
        userId: userData.id,
        companyId: userData.companyId,
        estateIds: [],
        divisiIds: [],
        hasFullAccess: true,
      });
    }
  }

  // Force sync specific master data type
  async forceSyncMasterData(
    type: 'companies' | 'estates' | 'divisi' | 'blok' | 'employees'
  ): Promise<void> {
    const userData = await StorageService.getUserData();
    if (!userData?.companyId) {
      throw new Error('No user company data found');
    }

    switch (type) {
      case 'companies':
        await this.syncCompanies(userData.companyId, true);
        break;
      case 'estates':
        await this.syncEstates(userData.companyId, true);
        break;
      case 'divisi':
        await this.syncDivisi(userData.companyId, true);
        break;
      case 'blok':
        await this.syncBlok(userData.companyId, true);
        break;
      case 'employees':
        await this.syncEmployees(userData.companyId, true);
        break;
    }
  }

  // Initial sync for new users
  async performInitialSync(): Promise<void> {
    console.log('Performing initial master data sync...');
    
    const userData = await StorageService.getUserData();
    if (!userData?.companyId) {
      throw new Error('No user company data found');
    }

    // Clear existing data for clean start
    await this.repository.clearMasterDataForCompany(userData.companyId);
    
    // Perform full sync
    await this.syncMasterData(true);
    
    // Mark as initial sync completed
    await StorageService.setItem('initial_master_data_sync_completed', true);
    
    console.log('Initial master data sync completed');
  }

  // Check if initial sync is needed
  async isInitialSyncNeeded(): Promise<boolean> {
    const completed = await StorageService.getItem('initial_master_data_sync_completed');
    return !completed;
  }

  // Get sync statistics
  async getSyncStatistics(): Promise<{
    isInProgress: boolean;
    lastSyncTime?: string;
    companies: number;
    estates: number;
    divisi: number;
    blok: number;
    employees: number;
  }> {
    const stats = await this.repository.getMasterDataStatistics();
    
    return {
      isInProgress: this.syncInProgress,
      lastSyncTime: stats.lastSyncTime,
      companies: stats.companies,
      estates: stats.estates,
      divisi: stats.divisi,
      blok: stats.blok,
      employees: stats.employees,
    };
  }

  // Refresh master data for specific user context
  async refreshUserMasterData(userId: string): Promise<void> {
    try {
      // Re-setup user access
      const userData = await StorageService.getUserData();
      if (userData) {
        await this.setupUserAccess(userData);
      }
      
      console.log(`Refreshed master data for user ${userId}`);
    } catch (error) {
      console.error('Failed to refresh user master data:', error);
      throw error;
    }
  }

  // Search across master data
  async searchMasterData(query: string, type?: 'estates' | 'divisi' | 'blok'): Promise<{
    estates: LocalEstate[];
    divisi: LocalDivisi[];
    blok: LocalBlok[];
  }> {
    const userData = await StorageService.getUserData();
    if (!userData?.id) {
      return { estates: [], divisi: [], blok: [] };
    }

    const results = {
      estates: [] as LocalEstate[],
      divisi: [] as LocalDivisi[],
      blok: [] as LocalBlok[],
    };

    if (!type || type === 'estates') {
      const estates = await this.repository.getEstatesByUser(userData.id);
      results.estates = estates.filter(estate =>
        estate.name.toLowerCase().includes(query.toLowerCase()) ||
        estate.code.toLowerCase().includes(query.toLowerCase())
      );
    }

    if (!type || type === 'divisi') {
      const divisi = await this.repository.getDivisiByUser(userData.id);
      results.divisi = divisi.filter(d =>
        d.name.toLowerCase().includes(query.toLowerCase()) ||
        d.code.toLowerCase().includes(query.toLowerCase())
      );
    }

    if (!type || type === 'blok') {
      const blok = await this.repository.getBlokByUser(userData.id);
      results.blok = blok.filter(b =>
        b.name.toLowerCase().includes(query.toLowerCase()) ||
        b.code.toLowerCase().includes(query.toLowerCase())
      );
    }

    return results;
  }

  // Validate master data integrity
  async validateMasterDataIntegrity(): Promise<{
    isValid: boolean;
    issues: string[];
  }> {
    const issues: string[] = [];

    try {
      // Check if we have basic required data
      const stats = await this.repository.getMasterDataStatistics();
      
      if (stats.companies === 0) {
        issues.push('No companies found');
      }
      
      if (stats.estates === 0) {
        issues.push('No estates found');
      }
      
      if (stats.blok === 0) {
        issues.push('No blok found');
      }

      // Check user access
      const userData = await StorageService.getUserData();
      if (userData?.id) {
        const userAccess = await this.repository.getUserAccess(userData.id);
        if (!userAccess) {
          issues.push('User access not configured');
        }
      }

      return {
        isValid: issues.length === 0,
        issues,
      };
    } catch (error) {
      issues.push(`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return {
        isValid: false,
        issues,
      };
    }
  }

  // Reset master data for re-sync
  async resetMasterData(): Promise<void> {
    await this.repository.clearAllMasterData();
    await StorageService.removeItem('initial_master_data_sync_completed');
    console.log('Master data reset completed');
  }
}