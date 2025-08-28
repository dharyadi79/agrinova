import { MasterDataRepository } from '../storage/repositories/masterDataRepository';
import {
  LocalCompany,
  LocalEstate,
  LocalDivisi,
  LocalBlok,
  LocalEmployee,
  CompanyHierarchy,
  UserAccess,
} from '../storage/models/masterDataModels';
import { StorageService } from '../storage/storageService';

export interface HierarchyNode {
  id: string;
  code: string;
  name: string;
  type: 'company' | 'estate' | 'divisi' | 'blok';
  parentId?: string;
  level: number;
  hasChildren: boolean;
  children?: HierarchyNode[];
  metadata?: any;
}

export interface FilteredHierarchy {
  companies: LocalCompany[];
  estates: LocalEstate[];
  divisi: LocalDivisi[];
  blok: LocalBlok[];
  totalItems: number;
}

export class HierarchyService {
  private static instance: HierarchyService;
  private repository: MasterDataRepository;
  private cachedHierarchy?: CompanyHierarchy;
  private cachedUserAccess?: UserAccess;

  private constructor() {
    this.repository = MasterDataRepository.getInstance();
  }

  static getInstance(): HierarchyService {
    if (!HierarchyService.instance) {
      HierarchyService.instance = new HierarchyService();
    }
    return HierarchyService.instance;
  }

  // Get complete hierarchy for current user
  async getUserHierarchy(forceRefresh = false): Promise<CompanyHierarchy | null> {
    if (this.cachedHierarchy && !forceRefresh) {
      return this.cachedHierarchy;
    }

    const userData = await StorageService.getUserData();
    if (!userData?.companyId) {
      return null;
    }

    this.cachedHierarchy = await this.repository.getCompanyHierarchy(
      userData.companyId,
      userData.id
    );

    return this.cachedHierarchy;
  }

  // Get filtered data based on user access and search criteria
  async getFilteredHierarchy(filters: {
    search?: string;
    estateId?: string;
    divisiId?: string;
    includeInactive?: boolean;
  } = {}): Promise<FilteredHierarchy> {
    const userData = await StorageService.getUserData();
    if (!userData?.id) {
      return { companies: [], estates: [], divisi: [], blok: [], totalItems: 0 };
    }

    const userAccess = await this.getUserAccess();
    if (!userAccess) {
      return { companies: [], estates: [], divisi: [], blok: [], totalItems: 0 };
    }

    let companies: LocalCompany[] = [];
    let estates: LocalEstate[] = [];
    let divisi: LocalDivisi[] = [];
    let blok: LocalBlok[] = [];

    // Get company (always the user's company)
    const company = await this.repository.getCompanyById(userAccess.companyId);
    if (company && (filters.includeInactive || company.isActive)) {
      companies = [company];
    }

    // Get estates based on user access
    if (userAccess.hasFullAccess) {
      estates = await this.repository.getEstatesByCompany(userAccess.companyId);
    } else {
      estates = await this.repository.getEstatesByUser(userData.id);
    }

    // Filter estates by search term
    if (filters.search) {
      estates = estates.filter(estate =>
        estate.name.toLowerCase().includes(filters.search!.toLowerCase()) ||
        estate.code.toLowerCase().includes(filters.search!.toLowerCase())
      );
    }

    // Get divisi based on estate filter
    if (filters.estateId) {
      divisi = await this.repository.getDivisiByEstate(filters.estateId);
    } else {
      if (userAccess.hasFullAccess) {
        // Get all divisi for accessible estates
        const allDivisi = await Promise.all(
          estates.map(estate => this.repository.getDivisiByEstate(estate.id))
        );
        divisi = allDivisi.flat();
      } else {
        divisi = await this.repository.getDivisiByUser(userData.id);
      }
    }

    // Filter divisi by search term
    if (filters.search) {
      divisi = divisi.filter(d =>
        d.name.toLowerCase().includes(filters.search!.toLowerCase()) ||
        d.code.toLowerCase().includes(filters.search!.toLowerCase())
      );
    }

    // Get blok based on divisi filter
    if (filters.divisiId) {
      blok = await this.repository.getBlokByDivisi(filters.divisiId);
    } else {
      if (userAccess.hasFullAccess) {
        // Get all blok for accessible divisi
        const allBlok = await Promise.all(
          divisi.map(d => this.repository.getBlokByDivisi(d.id))
        );
        blok = allBlok.flat();
      } else {
        blok = await this.repository.getBlokByUser(userData.id);
      }
    }

    // Filter blok by search term
    if (filters.search) {
      blok = blok.filter(b =>
        b.name.toLowerCase().includes(filters.search!.toLowerCase()) ||
        b.code.toLowerCase().includes(filters.search!.toLowerCase())
      );
    }

    // Filter inactive items if not requested
    if (!filters.includeInactive) {
      estates = estates.filter(e => e.isActive);
      divisi = divisi.filter(d => d.isActive);
      blok = blok.filter(b => b.isActive);
    }

    return {
      companies,
      estates,
      divisi,
      blok,
      totalItems: companies.length + estates.length + divisi.length + blok.length,
    };
  }

  // Get hierarchy as tree structure for UI components
  async getHierarchyTree(): Promise<HierarchyNode[]> {
    const hierarchy = await this.getUserHierarchy();
    if (!hierarchy) {
      return [];
    }

    const tree: HierarchyNode[] = [];

    // Company level
    const companyNode: HierarchyNode = {
      id: hierarchy.company.id,
      code: hierarchy.company.code,
      name: hierarchy.company.name,
      type: 'company',
      level: 0,
      hasChildren: hierarchy.estates.length > 0,
      children: [],
      metadata: {
        isActive: hierarchy.company.isActive,
        description: hierarchy.company.description,
      },
    };

    // Estate level
    for (const estateData of hierarchy.estates) {
      const estateNode: HierarchyNode = {
        id: estateData.estate.id,
        code: estateData.estate.code,
        name: estateData.estate.name,
        type: 'estate',
        parentId: hierarchy.company.id,
        level: 1,
        hasChildren: estateData.divisi.length > 0,
        children: [],
        metadata: {
          isActive: estateData.estate.isActive,
          location: estateData.estate.location,
          area: estateData.estate.area,
        },
      };

      // Divisi level
      for (const divisiData of estateData.divisi) {
        const divisiNode: HierarchyNode = {
          id: divisiData.divisi.id,
          code: divisiData.divisi.code,
          name: divisiData.divisi.name,
          type: 'divisi',
          parentId: estateData.estate.id,
          level: 2,
          hasChildren: divisiData.blok.length > 0,
          children: [],
          metadata: {
            isActive: divisiData.divisi.isActive,
            area: divisiData.divisi.area,
          },
        };

        // Blok level
        for (const blok of divisiData.blok) {
          const blokNode: HierarchyNode = {
            id: blok.id,
            code: blok.code,
            name: blok.name,
            type: 'blok',
            parentId: divisiData.divisi.id,
            level: 3,
            hasChildren: false,
            metadata: {
              isActive: blok.isActive,
              area: blok.area,
              plantingYear: blok.plantingYear,
              palmCount: blok.palmCount,
              varietyType: blok.varietyType,
              location: blok.latitude && blok.longitude ? {
                latitude: blok.latitude,
                longitude: blok.longitude,
                elevation: blok.elevation,
              } : undefined,
            },
          };

          divisiNode.children!.push(blokNode);
        }

        estateNode.children!.push(divisiNode);
      }

      companyNode.children!.push(estateNode);
    }

    tree.push(companyNode);
    return tree;
  }

  // Get available blok for panen input (user-specific)
  async getAvailableBlokForPanen(): Promise<LocalBlok[]> {
    const userData = await StorageService.getUserData();
    if (!userData?.id) {
      return [];
    }

    const blokList = await this.repository.getBlokByUser(userData.id);
    return blokList.filter(blok => blok.isActive);
  }

  // Get available employees for panen input
  async getAvailableEmployees(searchTerm?: string): Promise<LocalEmployee[]> {
    const userData = await StorageService.getUserData();
    if (!userData?.companyId) {
      return [];
    }

    if (searchTerm) {
      return this.repository.searchEmployees(userData.companyId, searchTerm);
    } else {
      return this.repository.getEmployeesByCompany(userData.companyId);
    }
  }

  // Get breadcrumb for navigation
  async getBreadcrumb(
    targetId: string,
    targetType: 'estate' | 'divisi' | 'blok'
  ): Promise<Array<{ id: string; name: string; type: string }>> {
    const breadcrumb: Array<{ id: string; name: string; type: string }> = [];

    try {
      let current: any = null;
      
      switch (targetType) {
        case 'blok':
          current = await this.repository.getBlokById(targetId);
          if (current) {
            breadcrumb.unshift({ id: current.id, name: current.name, type: 'blok' });
            
            // Add divisi
            const divisi = await this.repository.getDivisiById(current.divisiId);
            if (divisi) {
              breadcrumb.unshift({ id: divisi.id, name: divisi.name, type: 'divisi' });
              
              // Add estate
              const estate = await this.repository.getEstateById(divisi.estateId);
              if (estate) {
                breadcrumb.unshift({ id: estate.id, name: estate.name, type: 'estate' });
                
                // Add company
                const company = await this.repository.getCompanyById(estate.companyId);
                if (company) {
                  breadcrumb.unshift({ id: company.id, name: company.name, type: 'company' });
                }
              }
            }
          }
          break;

        case 'divisi':
          current = await this.repository.getDivisiById(targetId);
          if (current) {
            breadcrumb.unshift({ id: current.id, name: current.name, type: 'divisi' });
            
            // Add estate
            const estate = await this.repository.getEstateById(current.estateId);
            if (estate) {
              breadcrumb.unshift({ id: estate.id, name: estate.name, type: 'estate' });
              
              // Add company
              const company = await this.repository.getCompanyById(estate.companyId);
              if (company) {
                breadcrumb.unshift({ id: company.id, name: company.name, type: 'company' });
              }
            }
          }
          break;

        case 'estate':
          current = await this.repository.getEstateById(targetId);
          if (current) {
            breadcrumb.unshift({ id: current.id, name: current.name, type: 'estate' });
            
            // Add company
            const company = await this.repository.getCompanyById(current.companyId);
            if (company) {
              breadcrumb.unshift({ id: company.id, name: company.name, type: 'company' });
            }
          }
          break;
      }
    } catch (error) {
      console.error('Failed to build breadcrumb:', error);
    }

    return breadcrumb;
  }

  // Get children of a specific node
  async getChildren(
    parentId: string,
    parentType: 'company' | 'estate' | 'divisi'
  ): Promise<HierarchyNode[]> {
    const children: HierarchyNode[] = [];

    try {
      switch (parentType) {
        case 'company':
          const estates = await this.repository.getEstatesByCompany(parentId);
          for (const estate of estates.filter(e => e.isActive)) {
            const divisiCount = (await this.repository.getDivisiByEstate(estate.id)).length;
            children.push({
              id: estate.id,
              code: estate.code,
              name: estate.name,
              type: 'estate',
              parentId,
              level: 1,
              hasChildren: divisiCount > 0,
              metadata: {
                isActive: estate.isActive,
                location: estate.location,
                area: estate.area,
              },
            });
          }
          break;

        case 'estate':
          const divisiList = await this.repository.getDivisiByEstate(parentId);
          for (const divisi of divisiList.filter(d => d.isActive)) {
            const blokCount = (await this.repository.getBlokByDivisi(divisi.id)).length;
            children.push({
              id: divisi.id,
              code: divisi.code,
              name: divisi.name,
              type: 'divisi',
              parentId,
              level: 2,
              hasChildren: blokCount > 0,
              metadata: {
                isActive: divisi.isActive,
                area: divisi.area,
              },
            });
          }
          break;

        case 'divisi':
          const blokList = await this.repository.getBlokByDivisi(parentId);
          for (const blok of blokList.filter(b => b.isActive)) {
            children.push({
              id: blok.id,
              code: blok.code,
              name: blok.name,
              type: 'blok',
              parentId,
              level: 3,
              hasChildren: false,
              metadata: {
                isActive: blok.isActive,
                area: blok.area,
                plantingYear: blok.plantingYear,
                palmCount: blok.palmCount,
                varietyType: blok.varietyType,
              },
            });
          }
          break;
      }
    } catch (error) {
      console.error('Failed to get children:', error);
    }

    return children;
  }

  // Get user access information
  private async getUserAccess(): Promise<UserAccess | null> {
    if (this.cachedUserAccess) {
      return this.cachedUserAccess;
    }

    const userData = await StorageService.getUserData();
    if (!userData?.id) {
      return null;
    }

    this.cachedUserAccess = await this.repository.getUserAccess(userData.id);
    return this.cachedUserAccess;
  }

  // Clear cache (call when data changes)
  clearCache(): void {
    this.cachedHierarchy = undefined;
    this.cachedUserAccess = undefined;
  }

  // Get statistics for hierarchy levels
  async getHierarchyStatistics(): Promise<{
    estates: number;
    divisi: number;
    blok: number;
    employees: number;
    totalArea: number;
    activePalms: number;
  }> {
    const userData = await StorageService.getUserData();
    if (!userData?.id) {
      return {
        estates: 0,
        divisi: 0,
        blok: 0,
        employees: 0,
        totalArea: 0,
        activePalms: 0,
      };
    }

    const [estates, divisi, blok, employees] = await Promise.all([
      this.repository.getEstatesByUser(userData.id),
      this.repository.getDivisiByUser(userData.id),
      this.repository.getBlokByUser(userData.id),
      this.repository.getEmployeesByCompany(userData.companyId!),
    ]);

    const totalArea = blok.reduce((sum, b) => sum + (b.area || 0), 0);
    const activePalms = blok.reduce((sum, b) => sum + (b.palmCount || 0), 0);

    return {
      estates: estates.length,
      divisi: divisi.length,
      blok: blok.length,
      employees: employees.length,
      totalArea,
      activePalms,
    };
  }

  // Validate hierarchy integrity
  async validateHierarchy(): Promise<{
    isValid: boolean;
    issues: string[];
  }> {
    const issues: string[] = [];

    try {
      const hierarchy = await this.getUserHierarchy(true);
      if (!hierarchy) {
        issues.push('No hierarchy data available');
        return { isValid: false, issues };
      }

      // Check for orphaned estates
      for (const estateData of hierarchy.estates) {
        const estate = estateData.estate;
        const company = await this.repository.getCompanyById(estate.companyId);
        if (!company) {
          issues.push(`Estate ${estate.name} has invalid company reference`);
        }

        // Check for orphaned divisi
        for (const divisiData of estateData.divisi) {
          const divisi = divisiData.divisi;
          const estateCheck = await this.repository.getEstateById(divisi.estateId);
          if (!estateCheck) {
            issues.push(`Divisi ${divisi.name} has invalid estate reference`);
          }

          // Check for orphaned blok
          for (const blok of divisiData.blok) {
            const divisiCheck = await this.repository.getDivisiById(blok.divisiId);
            if (!divisiCheck) {
              issues.push(`Blok ${blok.name} has invalid divisi reference`);
            }
          }
        }
      }

      return {
        isValid: issues.length === 0,
        issues,
      };
    } catch (error) {
      issues.push(`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return { isValid: false, issues };
    }
  }
}