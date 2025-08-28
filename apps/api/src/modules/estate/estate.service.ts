import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { InflightService, Inflight } from '../core/utils/utils.module';
import { Estate } from '@prisma/client';
import { CreateEstateDto } from './dto/create-estate.dto';
import { UpdateEstateDto } from './dto/update-estate.dto';
import { EstateQueryDto } from './dto/estate-query.dto';
import { UserRole } from '../../types/user-roles.enum';

export interface EstateWithStats extends Estate {
  _count?: {
    divisis: number;
    users: number;
  };
}

@Injectable()
export class EstateService {
  private readonly logger = new Logger(EstateService.name);

  constructor(
    private prisma: PrismaService,
    private readonly inflightService: InflightService,
  ) {}

  async create(createEstateDto: CreateEstateDto, createdBy?: string): Promise<Estate> {
    try {
      // Check if estate code already exists in the company
      const existingEstate = await this.prisma.estate.findFirst({
        where: {
          code: createEstateDto.code,
          companyId: createEstateDto.companyId,
        },
      });

      if (existingEstate) {
        throw new ConflictException(`Estate with code '${createEstateDto.code}' already exists in this company`);
      }

      // Verify company exists
      const company = await this.prisma.company.findUnique({
        where: { id: createEstateDto.companyId },
      });

      if (!company) {
        throw new NotFoundException(`Company with ID ${createEstateDto.companyId} not found`);
      }

      const estate = await this.prisma.estate.create({
        data: {
          code: createEstateDto.code,
          name: createEstateDto.name,
          description: createEstateDto.description,
          location: createEstateDto.location,
          area: createEstateDto.area,
          companyId: createEstateDto.companyId,
          isActive: createEstateDto.isActive ?? true,
          createdAt: new Date(),
          version: 1,
        },
      });

      this.logger.log(`Estate created: ${estate.code} - ${estate.name} for company ${createEstateDto.companyId}`);
      return estate;
    } catch (error) {
      this.logger.error(`Failed to create estate: ${error.message}`, error.stack);
      throw error;
    }
  }

  @Inflight((args) => `findAll:${JSON.stringify(args[0] || {})}`)
  async findAll(query: EstateQueryDto): Promise<{
    data: EstateWithStats[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  }> {
    try {
      const {
        companyId,
        search,
        isActive,
        page = 1,
        limit = 50,
      } = query;

      const skip = (page - 1) * limit;
      
      const whereCondition: any = {};
      
      if (companyId) {
        whereCondition.companyId = companyId;
      }

      if (isActive !== undefined) {
        whereCondition.isActive = isActive;
      }

      if (search) {
        whereCondition.OR = [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { location: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [estates, total] = await Promise.all([
        this.prisma.estate.findMany({
          where: whereCondition,
          include: {
            _count: {
              select: {
                divisis: true,
                users: true,
              },
            },
          },
          orderBy: { name: 'asc' },
          skip,
          take: limit,
        }),
        this.prisma.estate.count({ where: whereCondition }),
      ]);

      return {
        data: estates,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      this.logger.error(`Failed to fetch estates: ${error.message}`, error.stack);
      throw error;
    }
  }

  async findOne(id: string, includeStats = false): Promise<EstateWithStats> {
    try {
      const estate = await this.prisma.estate.findUnique({
        where: { id },
        include: includeStats ? {
          _count: {
            select: {
              divisis: true,
              users: true,
            },
          },
        } : undefined,
      });

      if (!estate) {
        throw new NotFoundException(`Estate with ID ${id} not found`);
      }

      return estate;
    } catch (error) {
      this.logger.error(`Failed to fetch estate ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async findByCompany(companyId: string): Promise<Estate[]> {
    try {
      return await this.prisma.estate.findMany({
        where: {
          companyId,
          isActive: true,
        },
        orderBy: { name: 'asc' },
      });
    } catch (error) {
      this.logger.error(`Failed to fetch estates for company ${companyId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async update(id: string, updateEstateDto: UpdateEstateDto, updatedBy?: string): Promise<Estate> {
    try {
      // Check if estate exists
      const existingEstate = await this.prisma.estate.findUnique({
        where: { id },
      });

      if (!existingEstate) {
        throw new NotFoundException(`Estate with ID ${id} not found`);
      }

      // Check for code uniqueness if code is being updated
      if (updateEstateDto.code && updateEstateDto.code !== existingEstate.code) {
        const codeExists = await this.prisma.estate.findFirst({
          where: {
            code: updateEstateDto.code,
            companyId: existingEstate.companyId,
            id: { not: id },
          },
        });

        if (codeExists) {
          throw new ConflictException(`Estate with code '${updateEstateDto.code}' already exists in this company`);
        }
      }

      const updatedEstate = await this.prisma.estate.update({
        where: { id },
        data: {
          ...updateEstateDto,
          updatedAt: new Date(),
          version: { increment: 1 },
        },
      });

      this.logger.log(`Estate updated: ${updatedEstate.code} - ${updatedEstate.name}`);
      return updatedEstate;
    } catch (error) {
      this.logger.error(`Failed to update estate ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async remove(id: string, deletedBy?: string): Promise<{ success: boolean; message: string }> {
    try {
      // Check if estate exists
      const estate = await this.prisma.estate.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              divisis: true,
              users: true,
            },
          },
        },
      });

      if (!estate) {
        throw new NotFoundException(`Estate with ID ${id} not found`);
      }

      // Check for dependencies
      if (estate._count.divisis > 0 || estate._count.users > 0) {
        throw new BadRequestException(
          `Cannot delete estate. It has ${estate._count.divisis} divisions and ${estate._count.users} users. Please remove dependencies first.`
        );
      }

      await this.prisma.estate.delete({
        where: { id },
      });

      this.logger.log(`Estate deleted: ${estate.code} - ${estate.name}`);
      
      return {
        success: true,
        message: `Estate '${estate.name}' deleted successfully`,
      };
    } catch (error) {
      this.logger.error(`Failed to delete estate ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getEstateStats(id: string): Promise<{
    divisionCount: number;
    blockCount: number;
    userCount: number;
  }> {
    try {
      const estate = await this.prisma.estate.findUnique({
        where: { id },
        include: {
          divisis: {
            include: {
              blocks: true,
            },
          },
          users: {
            select: { id: true },
          },
        },
      });

      if (!estate) {
        throw new NotFoundException(`Estate with ID ${id} not found`);
      }

      const blockCount = estate.divisis.reduce(
        (sum, division) => sum + division.blocks.length,
        0
      );

      return {
        divisionCount: estate.divisis.length,
        blockCount,
        userCount: estate.users.length,
      };
    } catch (error) {
      this.logger.error(`Failed to fetch estate stats for ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async validateEstateAccess(userId: string, estateId: string, userRole: UserRole): Promise<boolean> {
    try {
      if (userRole === UserRole.SUPER_ADMIN) {
        return true; // Super admin can access all estates
      }

      // Get user's company information
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          companyId: true,
          role: true,
        },
      });

      if (!user) {
        return false;
      }

      // Get estate information
      const estate = await this.prisma.estate.findUnique({
        where: { id: estateId },
        select: { companyId: true },
      });

      if (!estate) {
        return false;
      }

      if (userRole === UserRole.AREA_MANAGER) {
        // Check if area manager has access to this company
        const hasAccess = await this.prisma.areaManagerCompany.findFirst({
          where: {
            userId,
            companyId: estate.companyId,
          },
        });
        return !!hasAccess;
      }

      if (userRole === UserRole.COMPANY_ADMIN) {
        // Company admin can access estates in their company
        return user.companyId === estate.companyId;
      }

      if (userRole === UserRole.MANAGER) {
        // Manager can access assigned estates - check through UserEstate table
        const userEstate = await this.prisma.userEstate.findFirst({
          where: {
            userId,
            estateId,
          },
        });
        return !!userEstate;
      }

      // For other roles, check if it's in their company
      return user.companyId === estate.companyId;
    } catch (error) {
      this.logger.error(`Failed to validate estate access: ${error.message}`, error.stack);
      return false;
    }
  }
}