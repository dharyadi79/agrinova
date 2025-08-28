import { MasterDataRepository } from '../storage/repositories/masterDataRepository';
import { StorageService } from '../storage/storageService';
import {
  LocalCompany,
  LocalEstate,
  LocalDivisi,
  LocalBlok,
  LocalEmployee,
} from '../storage/models/masterDataModels';

export interface SeedData {
  companies: LocalCompany[];
  estates: LocalEstate[];
  divisi: LocalDivisi[];
  blok: LocalBlok[];
  employees: LocalEmployee[];
}

export class SeedService {
  private static instance: SeedService;
  private repository: MasterDataRepository;

  private constructor() {
    this.repository = MasterDataRepository.getInstance();
  }

  static getInstance(): SeedService {
    if (!SeedService.instance) {
      SeedService.instance = new SeedService();
    }
    return SeedService.instance;
  }

  // Generate sample master data for development/demo
  async generateSampleData(companyCode = 'DEMO'): Promise<SeedData> {
    const now = new Date().toISOString();
    
    // Company
    const companies: LocalCompany[] = [
      {
        id: 'company-demo-001',
        code: companyCode,
        name: `PT ${companyCode} Agrinova`,
        description: 'Demo company for Agrinova system',
        isActive: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
    ];

    // Estates
    const estates: LocalEstate[] = [
      {
        id: 'estate-demo-001',
        companyId: companies[0].id,
        code: 'EST001',
        name: 'Estate Utama',
        description: 'Estate utama untuk operasional',
        location: 'Kalimantan Tengah',
        area: 2500.5,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
      {
        id: 'estate-demo-002',
        companyId: companies[0].id,
        code: 'EST002',
        name: 'Estate Ekspansi',
        description: 'Estate hasil ekspansi',
        location: 'Kalimantan Selatan',
        area: 1800.75,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
    ];

    // Divisi
    const divisi: LocalDivisi[] = [
      // Estate 1 - Divisi
      {
        id: 'divisi-demo-001',
        estateId: estates[0].id,
        companyId: companies[0].id,
        code: 'DIV001',
        name: 'Divisi 1',
        description: 'Divisi utama estate 1',
        area: 1200.0,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
      {
        id: 'divisi-demo-002',
        estateId: estates[0].id,
        companyId: companies[0].id,
        code: 'DIV002',
        name: 'Divisi 2',
        description: 'Divisi kedua estate 1',
        area: 1300.5,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
      // Estate 2 - Divisi
      {
        id: 'divisi-demo-003',
        estateId: estates[1].id,
        companyId: companies[0].id,
        code: 'DIV003',
        name: 'Divisi A',
        description: 'Divisi A estate 2',
        area: 900.25,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
      {
        id: 'divisi-demo-004',
        estateId: estates[1].id,
        companyId: companies[0].id,
        code: 'DIV004',
        name: 'Divisi B',
        description: 'Divisi B estate 2',
        area: 900.5,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
    ];

    // Blok
    const blok: LocalBlok[] = [];
    
    // Generate blok for each divisi
    divisi.forEach((div, divIndex) => {
      for (let i = 1; i <= 8; i++) {
        const blokCode = `${div.code}B${i.toString().padStart(2, '0')}`;
        const area = Math.random() * 100 + 50; // 50-150 hectares
        const palmCount = Math.floor(area * 140); // ~140 palms per hectare
        
        blok.push({
          id: `blok-demo-${divIndex + 1}-${i}`,
          divisiId: div.id,
          estateId: div.estateId,
          companyId: div.companyId,
          code: blokCode,
          name: `Blok ${blokCode}`,
          description: `Blok ${blokCode} dalam ${div.name}`,
          area: Math.round(area * 100) / 100,
          plantingYear: 2015 + Math.floor(Math.random() * 8),
          palmCount,
          varietyType: ['Tenera', 'DxP', 'Marihat'][Math.floor(Math.random() * 3)],
          latitude: -2.5 + Math.random() * 0.1,
          longitude: 113.0 + Math.random() * 0.1,
          elevation: 50 + Math.random() * 100,
          isActive: true,
          createdAt: now,
          updatedAt: now,
          syncStatus: 'SYNCED',
          syncedAt: now,
          version: 1,
        });
      }
    });

    // Employees
    const employees: LocalEmployee[] = [
      // Mandor
      {
        id: 'emp-demo-001',
        companyId: companies[0].id,
        employeeId: 'MND001',
        fullName: 'Ahmad Suharto',
        position: 'Mandor',
        department: 'Operasional',
        phone: '081234567890',
        address: 'Jl. Sawit No. 1',
        birthDate: '1985-03-15',
        hireDate: '2010-06-01',
        isActive: true,
        employeeType: 'PERMANENT',
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
      {
        id: 'emp-demo-002',
        companyId: companies[0].id,
        employeeId: 'MND002',
        fullName: 'Budi Santoso',
        position: 'Mandor',
        department: 'Operasional',
        phone: '081234567891',
        address: 'Jl. Sawit No. 2',
        birthDate: '1982-07-20',
        hireDate: '2008-03-15',
        isActive: true,
        employeeType: 'PERMANENT',
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
      // Asisten
      {
        id: 'emp-demo-003',
        companyId: companies[0].id,
        employeeId: 'AST001',
        fullName: 'Siti Nurhaliza',
        position: 'Asisten',
        department: 'Supervisi',
        phone: '081234567892',
        address: 'Jl. Sawit No. 3',
        birthDate: '1988-11-10',
        hireDate: '2012-09-01',
        isActive: true,
        employeeType: 'PERMANENT',
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
      // Satpam
      {
        id: 'emp-demo-004',
        companyId: companies[0].id,
        employeeId: 'SAT001',
        fullName: 'Joko Widodo',
        position: 'Satpam',
        department: 'Security',
        phone: '081234567893',
        address: 'Jl. Sawit No. 4',
        birthDate: '1980-12-05',
        hireDate: '2015-01-10',
        isActive: true,
        employeeType: 'PERMANENT',
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
        syncedAt: now,
        version: 1,
      },
      // Workers
      ...this.generateWorkers(companies[0].id, 50, now),
    ];

    return {
      companies,
      estates,
      divisi,
      blok,
      employees,
    };
  }

  private generateWorkers(companyId: string, count: number, timestamp: string): LocalEmployee[] {
    const workers: LocalEmployee[] = [];
    const firstNames = ['Agus', 'Bambang', 'Candra', 'Dedi', 'Eko', 'Fajar', 'Gunawan', 'Hendra', 'Indra', 'Jaya'];
    const lastNames = ['Pratama', 'Wijaya', 'Sari', 'Putra', 'Dewi', 'Kusuma', 'Handoko', 'Lestari', 'Rahman', 'Fitri'];

    for (let i = 1; i <= count; i++) {
      const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
      const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
      const employeeId = `PK${i.toString().padStart(3, '0')}`;
      
      workers.push({
        id: `emp-demo-worker-${i}`,
        companyId,
        employeeId,
        fullName: `${firstName} ${lastName}`,
        position: 'Pekerja Kebun',
        department: 'Operasional',
        phone: `0812345${(67890 + i).toString().slice(-5)}`,
        address: `Perumahan Kebun Blok ${Math.ceil(i / 10)} No. ${i}`,
        birthDate: `${1970 + Math.floor(Math.random() * 30)}-${Math.floor(Math.random() * 12) + 1}-${Math.floor(Math.random() * 28) + 1}`,
        hireDate: `${2010 + Math.floor(Math.random() * 13)}-${Math.floor(Math.random() * 12) + 1}-${Math.floor(Math.random() * 28) + 1}`,
        isActive: Math.random() > 0.1, // 90% active
        employeeType: Math.random() > 0.7 ? 'CONTRACT' : 'PERMANENT', // 30% contract
        createdAt: timestamp,
        updatedAt: timestamp,
        syncStatus: 'SYNCED',
        syncedAt: timestamp,
        version: 1,
      });
    }

    return workers;
  }

  // Seed database with sample data
  async seedDatabase(companyCode = 'DEMO'): Promise<void> {
    console.log('Generating sample master data...');
    
    const sampleData = await this.generateSampleData(companyCode);
    
    console.log('Seeding database with sample data...');
    
    // Insert data in proper order (respecting foreign keys)
    await this.repository.bulkInsertCompanies(sampleData.companies);
    await this.repository.bulkInsertEstates(sampleData.estates);
    await this.repository.bulkInsertDivisi(sampleData.divisi);
    await this.repository.bulkInsertBlok(sampleData.blok);
    await this.repository.bulkInsertEmployees(sampleData.employees);
    
    // Update sync metadata
    const now = new Date().toISOString();
    await this.repository.updateSyncMetadata({
      tableName: 'companies',
      lastSyncTime: now,
      totalRecords: sampleData.companies.length,
      syncedRecords: sampleData.companies.length,
      failedRecords: 0,
      version: 1,
    });
    
    await this.repository.updateSyncMetadata({
      tableName: 'estates',
      lastSyncTime: now,
      totalRecords: sampleData.estates.length,
      syncedRecords: sampleData.estates.length,
      failedRecords: 0,
      version: 1,
    });
    
    await this.repository.updateSyncMetadata({
      tableName: 'divisi',
      lastSyncTime: now,
      totalRecords: sampleData.divisi.length,
      syncedRecords: sampleData.divisi.length,
      failedRecords: 0,
      version: 1,
    });
    
    await this.repository.updateSyncMetadata({
      tableName: 'blok',
      lastSyncTime: now,
      totalRecords: sampleData.blok.length,
      syncedRecords: sampleData.blok.length,
      failedRecords: 0,
      version: 1,
    });
    
    await this.repository.updateSyncMetadata({
      tableName: 'employees',
      lastSyncTime: now,
      totalRecords: sampleData.employees.length,
      syncedRecords: sampleData.employees.length,
      failedRecords: 0,
      version: 1,
    });
    
    // Mark as seeded
    await StorageService.setItem('database_seeded', true);
    await StorageService.setItem('seed_company_code', companyCode);
    
    console.log(`Database seeded successfully with ${sampleData.companies.length} companies, ${sampleData.estates.length} estates, ${sampleData.divisi.length} divisi, ${sampleData.blok.length} blok, and ${sampleData.employees.length} employees`);
  }

  // Check if database has been seeded
  async isDatabaseSeeded(): Promise<boolean> {
    const seeded = await StorageService.getItem('database_seeded');
    return Boolean(seeded);
  }

  // Get seed company code
  async getSeedCompanyCode(): Promise<string | null> {
    return StorageService.getItem('seed_company_code');
  }

  // Reset seed data
  async resetSeedData(): Promise<void> {
    await this.repository.clearAllMasterData();
    await StorageService.removeItem('database_seeded');
    await StorageService.removeItem('seed_company_code');
    console.log('Seed data reset completed');
  }

  // Seed minimal data for production
  async seedMinimalData(userData: {
    companyId: string;
    companyCode: string;
    companyName: string;
  }): Promise<void> {
    const now = new Date().toISOString();
    
    const company: LocalCompany = {
      id: userData.companyId,
      code: userData.companyCode,
      name: userData.companyName,
      description: 'Production company',
      isActive: true,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'SYNCED',
      syncedAt: now,
      version: 1,
    };
    
    await this.repository.createCompany(company);
    
    await this.repository.updateSyncMetadata({
      tableName: 'companies',
      lastSyncTime: now,
      totalRecords: 1,
      syncedRecords: 1,
      failedRecords: 0,
      version: 1,
    });
    
    console.log('Minimal company data seeded');
  }

  // Create demo user access
  async setupDemoUserAccess(userId: string, companyId: string): Promise<void> {
    const estates = await this.repository.getEstatesByCompany(companyId);
    const divisi = await Promise.all(
      estates.map(estate => this.repository.getDivisiByEstate(estate.id))
    );
    const allDivisi = divisi.flat();
    
    await this.repository.setUserAccess({
      userId,
      companyId,
      estateIds: estates.map(e => e.id),
      divisiIds: allDivisi.map(d => d.id),
      hasFullAccess: true, // Demo user has full access
    });
    
    console.log('Demo user access setup completed');
  }

  // Export data for backup
  async exportSeedData(): Promise<SeedData> {
    const companies = await this.repository.getAllCompanies();
    const estates: LocalEstate[] = [];
    const divisi: LocalDivisi[] = [];
    const blok: LocalBlok[] = [];
    const employees: LocalEmployee[] = [];
    
    for (const company of companies) {
      const companyEstates = await this.repository.getEstatesByCompany(company.id);
      estates.push(...companyEstates);
      
      for (const estate of companyEstates) {
        const estateDivisi = await this.repository.getDivisiByEstate(estate.id);
        divisi.push(...estateDivisi);
        
        for (const div of estateDivisi) {
          const divisiBlok = await this.repository.getBlokByDivisi(div.id);
          blok.push(...divisiBlok);
        }
      }
      
      const companyEmployees = await this.repository.getEmployeesByCompany(company.id);
      employees.push(...companyEmployees);
    }
    
    return {
      companies,
      estates,
      divisi,
      blok,
      employees,
    };
  }

  // Import data from backup
  async importSeedData(seedData: SeedData): Promise<void> {
    console.log('Importing seed data...');
    
    // Clear existing data
    await this.repository.clearAllMasterData();
    
    // Import in proper order
    await this.repository.bulkInsertCompanies(seedData.companies);
    await this.repository.bulkInsertEstates(seedData.estates);
    await this.repository.bulkInsertDivisi(seedData.divisi);
    await this.repository.bulkInsertBlok(seedData.blok);
    await this.repository.bulkInsertEmployees(seedData.employees);
    
    // Update metadata
    const now = new Date().toISOString();
    const tables = ['companies', 'estates', 'divisi', 'blok', 'employees'];
    const counts = [
      seedData.companies.length,
      seedData.estates.length,
      seedData.divisi.length,
      seedData.blok.length,
      seedData.employees.length,
    ];
    
    for (let i = 0; i < tables.length; i++) {
      await this.repository.updateSyncMetadata({
        tableName: tables[i],
        lastSyncTime: now,
        totalRecords: counts[i],
        syncedRecords: counts[i],
        failedRecords: 0,
        version: 1,
      });
    }
    
    await StorageService.setItem('database_seeded', true);
    
    console.log('Seed data imported successfully');
  }

  // Validate seed data integrity
  async validateSeedData(): Promise<{
    isValid: boolean;
    issues: string[];
    statistics: {
      companies: number;
      estates: number;
      divisi: number;
      blok: number;
      employees: number;
    };
  }> {
    const issues: string[] = [];
    
    try {
      const stats = await this.repository.getMasterDataStatistics();
      
      if (stats.companies === 0) {
        issues.push('No companies found');
      }
      
      if (stats.estates === 0) {
        issues.push('No estates found');
      }
      
      if (stats.blok === 0) {
        issues.push('No blok found for panen operations');
      }
      
      if (stats.employees === 0) {
        issues.push('No employees found');
      }
      
      // Check foreign key relationships
      const companies = await this.repository.getAllCompanies();
      for (const company of companies) {
        const estates = await this.repository.getEstatesByCompany(company.id);
        if (estates.length === 0) {
          issues.push(`Company ${company.name} has no estates`);
        }
      }
      
      return {
        isValid: issues.length === 0,
        issues,
        statistics: stats,
      };
    } catch (error) {
      issues.push(`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return {
        isValid: false,
        issues,
        statistics: {
          companies: 0,
          estates: 0,
          divisi: 0,
          blok: 0,
          employees: 0,
          lastSyncTime: undefined,
        },
      };
    }
  }
}