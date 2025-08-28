import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { InflightService, Inflight } from '../core/utils/utils.module';
import { Company } from '@prisma/client';
import { UserRole } from '../../types/user-roles.enum';

export interface CreateCompanyDto {
  code: string;
  name: string;
  description?: string;
}

export interface UpdateCompanyDto {
  code?: string;
  name?: string;
  description?: string;
  isActive?: boolean;
}

export interface CompanyWithStats extends Company {
  _count?: {
    estates: number;
    users: number;
  };
}

@Injectable()
export class CompanyService {
  private readonly logger = new Logger(CompanyService.name);

  constructor(
    private prisma: PrismaService,
    private readonly inflightService: InflightService,
  ) {}

  async create(createCompanyDto: CreateCompanyDto, createdBy?: string): Promise<Company> {
    try {
      // Check if company code already exists
      const existingCompany = await this.prisma.company.findUnique({
        where: { code: createCompanyDto.code },
      });

      if (existingCompany) {
        throw new ConflictException(`Company with code '${createCompanyDto.code}' already exists`);
      }

      const company = await this.prisma.company.create({
        data: {
          code: createCompanyDto.code,
          name: createCompanyDto.name,
          description: createCompanyDto.description,
          createdBy,
          createdAt: new Date(),
          version: 1,
        },
      });

      // Log company creation event (Redis pub/sub removed)
      this.logger.log(`Company creation event: ${company.code} - ${company.name}`);

      this.logger.log(`Company created: ${company.code} - ${company.name}`);
      return company;
    } catch (error) {
      this.logger.error(`Failed to create company: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Inflight((args) => `findAll:${JSON.stringify(args[0] || {})}`)
  async findAll(options?: {
    includeInactive?: boolean;
    search?: string;
    page?: number;
    limit?: number;
    includeStats?: boolean;
  }): Promise<{
    data: CompanyWithStats[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  }> {
    try {
      const {
        includeInactive = false,
        search,
        page = 1,
        limit = 50,
        includeStats = false,
      } = options || {};

      const skip = (page - 1) * limit;
      
      const whereCondition: any = {};
      
      if (!includeInactive) {
        whereCondition.isActive = true;
      }

      if (search) {
        whereCondition.OR = [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [companies, total] = await Promise.all([
        this.prisma.company.findMany({
          where: whereCondition,
          include: includeStats ? {
            _count: {
              select: {
                estates: true,
                users: true,
              },
            },
          } : undefined,
          orderBy: { name: 'asc' },
          skip,
          take: limit,
        }),
        this.prisma.company.count({ where: whereCondition }),
      ]);

      return {
        data: companies,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      this.logger.error(`Failed to fetch companies: ${error.message}`, error.stack);
      throw error;
    }
  }

  async findOne(id: string, includeStats = false): Promise<CompanyWithStats> {
    try {
      const company = await this.prisma.company.findUnique({
        where: { id },
        include: includeStats ? {
          _count: {
            select: {
              estates: true,
              users: true,
            },
          },
        } : undefined,
      });

      if (!company) {
        throw new NotFoundException(`Company with ID ${id} not found`);
      }

      return company;
    } catch (error) {
      this.logger.error(`Failed to fetch company ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async findByCode(code: string): Promise<Company | null> {
    try {
      return await this.prisma.company.findUnique({
        where: { code },
      });
    } catch (error) {
      this.logger.error(`Failed to fetch company by code ${code}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async update(id: string, updateCompanyDto: UpdateCompanyDto, updatedBy?: string): Promise<Company> {
    try {
      // Check if company exists
      const existingCompany = await this.prisma.company.findUnique({
        where: { id },
      });

      if (!existingCompany) {
        throw new NotFoundException(`Company with ID ${id} not found`);
      }

      // Check for code uniqueness if code is being updated
      if (updateCompanyDto.code && updateCompanyDto.code !== existingCompany.code) {
        const codeExists = await this.prisma.company.findFirst({
          where: {
            code: updateCompanyDto.code,
            id: { not: id },
          },
        });

        if (codeExists) {
          throw new ConflictException(`Company with code '${updateCompanyDto.code}' already exists`);
        }
      }

      const updatedCompany = await this.prisma.company.update({
        where: { id },
        data: {
          ...updateCompanyDto,
          updatedAt: new Date(),
          version: { increment: 1 },
        },
      });

      // Log company update event (Redis pub/sub removed)
      this.logger.log(`Company update event: ${updatedCompany.code} - ${updatedCompany.name}`);

      this.logger.log(`Company updated: ${updatedCompany.code} - ${updatedCompany.name}`);
      return updatedCompany;
    } catch (error) {
      this.logger.error(`Failed to update company ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async remove(id: string, deletedBy?: string): Promise<{ success: boolean; message: string }> {
    try {
      // Check if company exists
      const company = await this.prisma.company.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              estates: true,
              users: true,
            },
          },
        },
      });

      if (!company) {
        throw new NotFoundException(`Company with ID ${id} not found`);
      }

      // Check for dependencies
      if (company._count.estates > 0 || company._count.users > 0) {
        throw new BadRequestException(
          `Cannot delete company. It has ${company._count.estates} estates and ${company._count.users} users. Please remove dependencies first.`
        );
      }

      await this.prisma.company.delete({
        where: { id },
      });

      // Log company deletion event (Redis pub/sub removed)
      this.logger.log(`Company deletion event: ${company.code} - ${company.name}`);

      this.logger.log(`Company deleted: ${company.code} - ${company.name}`);
      
      return {
        success: true,
        message: `Company '${company.name}' deleted successfully`,
      };
    } catch (error) {
      this.logger.error(`Failed to delete company ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getCompanyHierarchy(companyId: string): Promise<{
    company: Company;
    estates: Array<{
      id: string;
      name: string;
      code: string;
      divisionCount: number;
      blockCount: number;
    }>;
    totalDivisions: number;
    totalBlocks: number;
    totalUsers: number;
  }> {
    try {
      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
        include: {
          estates: {
            include: {
              divisis: {
                include: {
                  blocks: true,
                },
              },
            },
          },
          users: {
            where: { isActive: true },
            select: { id: true },
          },
        },
      });

      if (!company) {
        throw new NotFoundException(`Company with ID ${companyId} not found`);
      }

      const estates = company.estates.map(estate => ({
        id: estate.id,
        name: estate.name,
        code: estate.code,
        divisionCount: estate.divisis.length,
        blockCount: estate.divisis.reduce((sum, division) => sum + division.blocks.length, 0),
      }));

      const totalDivisions = company.estates.reduce(
        (sum, estate) => sum + estate.divisis.length,
        0
      );

      const totalBlocks = company.estates.reduce(
        (sum, estate) => sum + estate.divisis.reduce(
          (divSum, division) => divSum + division.blocks.length,
          0
        ),
        0
      );

      return {
        company: {
          id: company.id,
          code: company.code,
          name: company.name,
          description: company.description,
          isActive: company.isActive,
          createdAt: company.createdAt,
          updatedAt: company.updatedAt,
          createdBy: company.createdBy,
          updatedBy: company.updatedBy,
          syncStatus: company.syncStatus,
          syncedAt: company.syncedAt,
          version: company.version,
        },
        estates,
        totalDivisions,
        totalBlocks,
        totalUsers: company.users.length,
      };
    } catch (error) {
      this.logger.error(`Failed to fetch company hierarchy for ${companyId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getUserAccessibleCompanies(userId: string, userRole: UserRole): Promise<Company[]> {
    try {
      if (userRole === UserRole.SUPER_ADMIN) {
        // Super admin can access all companies
        return await this.prisma.company.findMany({
          where: { isActive: true },
          orderBy: { name: 'asc' },
        });
      }

      if (userRole === UserRole.AREA_MANAGER) {
        // Area manager can access assigned companies
        const areaManagerCompanies = await this.prisma.areaManagerCompany.findMany({
          where: { userId },
          include: {
            company: true,
          },
        });

        return areaManagerCompanies.map(amc => amc.company);
      }

      // For other roles, return their own company
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          company: true,
        },
      });

      return user?.company ? [user.company] : [];
    } catch (error) {
      this.logger.error(`Failed to fetch accessible companies for user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async validateCompanyAccess(userId: string, companyId: string, userRole: UserRole): Promise<boolean> {
    try {
      if (userRole === UserRole.SUPER_ADMIN) {
        return true; // Super admin can access all companies
      }

      if (userRole === UserRole.AREA_MANAGER) {
        // Check if area manager is assigned to this company
        const assignment = await this.prisma.areaManagerCompany.findFirst({
          where: {
            userId,
            companyId,
          },
        });
        return !!assignment;
      }

      // For other roles, check if it's their own company
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { companyId: true },
      });

      return user?.companyId === companyId;
    } catch (error) {
      this.logger.error(`Failed to validate company access: ${error.message}`, error.stack);
      return false;
    }
  }
}