import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { PasswordService } from '../auth/services/password.service';
import { UserRole } from '../../types/user-roles.enum';
import { CreateUserDto, UpdateUserDto, UserQueryDto, BulkUserActionDto } from './dto';
import { BulkUserAction } from './dto/bulk-user-action.dto';
import { User } from '@prisma/client';

export interface UserWithRelations extends User {
  company?: any;
  estates?: any[];
  divisis?: any[];
  companyAdmins?: any[];
  areaManagerCompanies?: any[];
  assignedEstateNames?: string[];
  assignedDivisionNames?: string[];
  assignedCompanyNames?: string[];
  // Legacy fields for backward compatibility
  estate?: string | null;
  divisi?: string | null;
}

@Injectable()
export class UserManagementService {
  private readonly logger = new Logger(UserManagementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async getUsers(currentUser: any, query: UserQueryDto) {
    try {
      const { page = 1, limit = 20, search, role, estate, division, status, assignmentType, includeInactive } = query;
      const skip = (page - 1) * limit;

      // Build where condition based on user permissions
      let whereCondition: any = {};

      // Hierarchical access control
      if (currentUser.role === UserRole.SUPER_ADMIN) {
        // Super admin can see all users
        whereCondition = includeInactive ? {} : { isActive: true };
      } else if (currentUser.role === UserRole.AREA_MANAGER) {
        // Area manager can see users in assigned companies
        const assignedCompanies = await this.prisma.areaManagerCompany.findMany({
          where: { userId: currentUser.id },
          select: { companyId: true },
        });
        
        whereCondition = {
          companyId: { in: assignedCompanies.map(ac => ac.companyId) },
          ...(includeInactive ? {} : { isActive: true }),
        };
      } else if (currentUser.role === UserRole.COMPANY_ADMIN) {
        // Company admin can see users in their company
        whereCondition = {
          companyId: currentUser.companyId,
          ...(includeInactive ? {} : { isActive: true }),
        };
      } else if (currentUser.role === UserRole.MANAGER) {
        // Manager can see users in their assigned estates
        const assignedEstates = await this.prisma.userEstate.findMany({
          where: { userId: currentUser.id },
          select: { estateId: true },
        });

        whereCondition = {
          OR: [
            { companyId: currentUser.companyId, role: { in: [UserRole.MANDOR, UserRole.ASISTEN] } },
            {
              estates: {
                some: {
                  estateId: { in: assignedEstates.map(ue => ue.estateId) }
                }
              }
            }
          ],
          ...(includeInactive ? {} : { isActive: true }),
        };
      } else {
        throw new ForbiddenException('Insufficient permissions to view users');
      }

      // Apply filters
      if (search) {
        whereCondition.OR = [
          { fullName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { username: { contains: search, mode: 'insensitive' } },
          { employeeId: { contains: search, mode: 'insensitive' } },
        ];
      }

      if (role) {
        whereCondition.role = role;
      }

      if (status && status !== 'all') {
        const statusMap = {
          active: true,
          inactive: false,
        };
        whereCondition.isActive = statusMap[status as keyof typeof statusMap];
      }

      // Execute query with relations
      const [users, total] = await Promise.all([
        this.prisma.user.findMany({
          where: whereCondition,
          include: {
            company: { select: { id: true, name: true, code: true } },
            estates: {
              include: {
                estate: { select: { id: true, name: true, code: true } }
              }
            },
            divisis: {
              include: {
                divisi: { 
                  select: { 
                    id: true, 
                    name: true, 
                    code: true,
                    estate: { select: { id: true, name: true, code: true } }
                  } 
                }
              }
            },
            companyAdmins: {
              include: {
                company: { select: { id: true, name: true, code: true } }
              }
            },
            areaManagerCompanies: {
              include: {
                company: { select: { id: true, name: true, code: true } }
              }
            }
          },
          orderBy: { fullName: 'asc' },
          skip,
          take: limit,
        }),
        this.prisma.user.count({ where: whereCondition }),
      ]);

      // Transform users to include assignment names
      const transformedUsers = users.map(user => this.transformUser(user));

      // Apply additional filters that require transformed data
      let filteredUsers = transformedUsers;

      if (estate && estate !== 'all') {
        filteredUsers = filteredUsers.filter(user => 
          user.estate === estate || 
          user.assignedEstateNames?.includes(estate)
        );
      }

      if (division && division !== 'all') {
        filteredUsers = filteredUsers.filter(user =>
          user.divisi === division ||
          user.assignedDivisionNames?.includes(division)
        );
      }

      if (assignmentType && assignmentType !== 'all') {
        filteredUsers = filteredUsers.filter(user => {
          const hasMultiAssignments = (user.assignedEstateNames && user.assignedEstateNames.length > 1) ||
                                     (user.assignedDivisionNames && user.assignedDivisionNames.length > 1) ||
                                     (user.assignedCompanyNames && user.assignedCompanyNames.length > 1);
          return assignmentType === 'multi' ? hasMultiAssignments : !hasMultiAssignments;
        });
      }

      return {
        data: filteredUsers,
        pagination: {
          page,
          limit,
          total: filteredUsers.length, // Use filtered count
          pages: Math.ceil(filteredUsers.length / limit),
        },
      };
    } catch (error) {
      this.logger.error(`Failed to get users: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getUserStatistics(currentUser: any) {
    try {
      // Build where condition based on user permissions
      let whereCondition: any = { isActive: true };

      if (currentUser.role === UserRole.COMPANY_ADMIN) {
        whereCondition.companyId = currentUser.companyId;
      } else if (currentUser.role === UserRole.AREA_MANAGER) {
        const assignedCompanies = await this.prisma.areaManagerCompany.findMany({
          where: { userId: currentUser.id },
          select: { companyId: true },
        });
        whereCondition.companyId = { in: assignedCompanies.map(ac => ac.companyId) };
      } else if (currentUser.role !== UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Insufficient permissions to view statistics');
      }

      const [total, active, inactive, suspended] = await Promise.all([
        this.prisma.user.count({ where: whereCondition }),
        this.prisma.user.count({ where: { ...whereCondition, isActive: true } }),
        this.prisma.user.count({ where: { ...whereCondition, isActive: false } }),
        this.prisma.user.count({ where: { ...whereCondition, accountLockedUntil: { gte: new Date() } } }),
      ]);

      // Get role distribution
      const roleStats = await this.prisma.user.groupBy({
        by: ['role'],
        where: whereCondition,
        _count: { role: true },
      });

      const byRole: Record<string, number> = {};
      roleStats.forEach(stat => {
        byRole[stat.role] = stat._count.role;
      });

      // Get estate distribution
      const estateStats = await this.prisma.userEstate.groupBy({
        by: ['estateId'],
        _count: { estateId: true },
      });

      const estates = await this.prisma.estate.findMany({
        where: { id: { in: estateStats.map(s => s.estateId) } },
        select: { id: true, name: true },
      });

      const byEstate: Record<string, number> = {};
      estateStats.forEach(stat => {
        const estate = estates.find(e => e.id === stat.estateId);
        if (estate) {
          byEstate[estate.name] = stat._count.estateId;
        }
      });

      // Get division distribution
      const divisionStats = await this.prisma.userDivisi.groupBy({
        by: ['divisiId'],
        _count: { divisiId: true },
      });

      const divisions = await this.prisma.divisi.findMany({
        where: { id: { in: divisionStats.map(s => s.divisiId) } },
        select: { id: true, name: true },
      });

      const byDivision: Record<string, number> = {};
      divisionStats.forEach(stat => {
        const division = divisions.find(d => d.id === stat.divisiId);
        if (division) {
          byDivision[division.name] = stat._count.divisiId;
        }
      });

      return {
        total,
        active,
        inactive,
        suspended,
        byRole,
        byEstate,
        byDivision,
      };
    } catch (error) {
      this.logger.error(`Failed to get user statistics: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getUser(currentUser: any, userId: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          company: { select: { id: true, name: true, code: true } },
          estates: {
            include: {
              estate: { select: { id: true, name: true, code: true } }
            }
          },
          divisis: {
            include: {
              divisi: { 
                select: { 
                  id: true, 
                  name: true, 
                  code: true,
                  estate: { select: { id: true, name: true, code: true } }
                } 
              }
            }
          },
          companyAdmins: {
            include: {
              company: { select: { id: true, name: true, code: true } }
            }
          },
          areaManagerCompanies: {
            include: {
              company: { select: { id: true, name: true, code: true } }
            }
          }
        },
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${userId} not found`);
      }

      // Check access permissions
      if (!this.canAccessUser(currentUser, user)) {
        throw new ForbiddenException('Insufficient permissions to access this user');
      }

      return this.transformUser(user);
    } catch (error) {
      this.logger.error(`Failed to get user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async createUser(currentUser: any, createUserDto: CreateUserDto) {
    try {
      // Validate permissions
      if (!this.canManageRole(currentUser, createUserDto.role)) {
        throw new ForbiddenException(`Insufficient permissions to create ${createUserDto.role} users`);
      }

      // Check if user already exists
      const existingUser = await this.prisma.user.findFirst({
        where: {
          OR: [
            { username: createUserDto.username },
            { email: createUserDto.email },
            ...(createUserDto.employeeId ? [{ employeeId: createUserDto.employeeId }] : []),
          ],
        },
      });

      if (existingUser) {
        throw new ConflictException('User with this username, email, or employee ID already exists');
      }

      // Verify company access
      if (!await this.canAccessCompany(currentUser, createUserDto.companyId)) {
        throw new ForbiddenException('Cannot create user in this company');
      }

      // Hash password
      const passwordHash = await this.passwordService.hashPassword(createUserDto.password);

      // Create user
      const user = await this.prisma.user.create({
        data: {
          username: createUserDto.username,
          email: createUserDto.email,
          fullName: createUserDto.fullName,
          passwordHash,
          role: createUserDto.role,
          companyId: createUserDto.companyId,
          phone: createUserDto.phone,
          employeeId: createUserDto.employeeId,
          mustChangePassword: createUserDto.mustChangePassword ?? true,
          emailVerified: createUserDto.emailVerified ?? false,
          isActive: createUserDto.isActive ?? true,
        },
      });

      // Handle assignments
      await this.handleUserAssignments(user.id, createUserDto);

      // Fetch complete user data
      const completeUser = await this.getUser(currentUser, user.id);
      
      this.logger.log(`User created: ${user.fullName} (${user.username})`);
      return completeUser;
    } catch (error) {
      this.logger.error(`Failed to create user: ${error.message}`, error.stack);
      throw error;
    }
  }

  async updateUser(currentUser: any, userId: string, updateUserDto: UpdateUserDto) {
    try {
      const existingUser = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          company: true,
          estates: true,
          divisis: true,
          companyAdmins: true,
          areaManagerCompanies: true,
        },
      });

      if (!existingUser) {
        throw new NotFoundException(`User with ID ${userId} not found`);
      }

      // Check permissions
      if (!this.canAccessUser(currentUser, existingUser)) {
        throw new ForbiddenException('Insufficient permissions to update this user');
      }

      if (updateUserDto.role && !this.canManageRole(currentUser, updateUserDto.role)) {
        throw new ForbiddenException(`Insufficient permissions to assign ${updateUserDto.role} role`);
      }

      // Update user
      const updatedUser = await this.prisma.user.update({
        where: { id: userId },
        data: {
          fullName: updateUserDto.fullName,
          email: updateUserDto.email,
          phone: updateUserDto.phone,
          employeeId: updateUserDto.employeeId,
          role: updateUserDto.role,
          isActive: updateUserDto.isActive,
          emailVerified: updateUserDto.emailVerified,
          mustChangePassword: updateUserDto.mustChangePassword,
        },
      });

      // Handle assignment updates
      if (updateUserDto.assignedEstateIds !== undefined ||
          updateUserDto.assignedDivisionIds !== undefined ||
          updateUserDto.assignedCompanyIds !== undefined ||
          updateUserDto.estateId !== undefined ||
          updateUserDto.divisionId !== undefined) {
        await this.handleUserAssignments(userId, updateUserDto);
      }

      // Fetch complete updated user data
      const completeUser = await this.getUser(currentUser, userId);
      
      this.logger.log(`User updated: ${updatedUser.fullName} (${updatedUser.username})`);
      return completeUser;
    } catch (error) {
      this.logger.error(`Failed to update user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async deleteUser(currentUser: any, userId: string) {
    try {
      const existingUser = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { company: true },
      });

      if (!existingUser) {
        throw new NotFoundException(`User with ID ${userId} not found`);
      }

      // Check permissions
      if (!this.canAccessUser(currentUser, existingUser)) {
        throw new ForbiddenException('Insufficient permissions to delete this user');
      }

      // Cannot delete yourself
      if (currentUser.id === userId) {
        throw new BadRequestException('Cannot delete your own account');
      }

      // Soft delete by deactivating
      await this.prisma.user.update({
        where: { id: userId },
        data: { isActive: false },
      });

      this.logger.log(`User deleted: ${existingUser.fullName} (${existingUser.username})`);
      return { success: true, message: 'User deleted successfully' };
    } catch (error) {
      this.logger.error(`Failed to delete user ${userId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async bulkAction(currentUser: any, bulkActionDto: BulkUserActionDto) {
    try {
      const { userIds, action } = bulkActionDto;

      // Validate all users exist and are accessible
      const users = await this.prisma.user.findMany({
        where: { id: { in: userIds } },
        include: { company: true },
      });

      if (users.length !== userIds.length) {
        throw new BadRequestException('Some users not found');
      }

      // Check permissions for all users
      for (const user of users) {
        if (!this.canAccessUser(currentUser, user)) {
          throw new ForbiddenException(`Insufficient permissions for user ${user.fullName}`);
        }
        // Cannot perform actions on yourself
        if (currentUser.id === user.id) {
          throw new BadRequestException('Cannot perform bulk actions on your own account');
        }
      }

      let updateData: any = {};
      
      switch (action) {
        case BulkUserAction.ACTIVATE:
          updateData = { isActive: true };
          break;
        case BulkUserAction.DEACTIVATE:
          updateData = { isActive: false };
          break;
        case BulkUserAction.SUSPEND:
          updateData = { 
            accountLockedAt: new Date(),
            accountLockedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
          };
          break;
        case BulkUserAction.DELETE:
          updateData = { isActive: false }; // Soft delete
          break;
        default:
          throw new BadRequestException(`Invalid action: ${action}`);
      }

      // Perform bulk update
      await this.prisma.user.updateMany({
        where: { id: { in: userIds } },
        data: updateData,
      });

      this.logger.log(`Bulk ${action} performed on ${userIds.length} users`);
      return { 
        success: true, 
        message: `${action} action completed for ${userIds.length} users`,
        affectedUsers: userIds.length,
      };
    } catch (error) {
      this.logger.error(`Failed to perform bulk action: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getCompanyEstates(currentUser: any, companyId: string) {
    try {
      if (!await this.canAccessCompany(currentUser, companyId)) {
        throw new ForbiddenException('Cannot access estates for this company');
      }

      const estates = await this.prisma.estate.findMany({
        where: { companyId, isActive: true },
        select: { id: true, name: true, code: true },
        orderBy: { name: 'asc' },
      });

      return estates;
    } catch (error) {
      this.logger.error(`Failed to get company estates: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getEstateDivisions(currentUser: any, estateId: string) {
    try {
      const estate = await this.prisma.estate.findUnique({
        where: { id: estateId },
        select: { companyId: true },
      });

      if (!estate) {
        throw new NotFoundException('Estate not found');
      }

      if (!await this.canAccessCompany(currentUser, estate.companyId)) {
        throw new ForbiddenException('Cannot access divisions for this estate');
      }

      const divisions = await this.prisma.divisi.findMany({
        where: { estateId, isActive: true },
        select: { id: true, name: true, code: true },
        orderBy: { name: 'asc' },
      });

      return divisions;
    } catch (error) {
      this.logger.error(`Failed to get estate divisions: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getManageableRoles(currentUser: any) {
    try {
      let manageableRoles: UserRole[] = [];

      switch (currentUser.role) {
        case UserRole.SUPER_ADMIN:
          manageableRoles = Object.values(UserRole);
          break;
        case UserRole.AREA_MANAGER:
          manageableRoles = [UserRole.COMPANY_ADMIN, UserRole.MANAGER, UserRole.ASISTEN, UserRole.MANDOR, UserRole.SATPAM];
          break;
        case UserRole.COMPANY_ADMIN:
          manageableRoles = [UserRole.MANAGER, UserRole.ASISTEN, UserRole.MANDOR, UserRole.SATPAM];
          break;
        case UserRole.MANAGER:
          manageableRoles = [UserRole.ASISTEN, UserRole.MANDOR, UserRole.SATPAM];
          break;
        default:
          manageableRoles = [];
      }

      return { roles: manageableRoles };
    } catch (error) {
      this.logger.error(`Failed to get manageable roles: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getAccessibleCompanies(currentUser: any) {
    try {
      let companies: any[] = [];

      if (currentUser.role === UserRole.SUPER_ADMIN) {
        companies = await this.prisma.company.findMany({
          where: { isActive: true },
          select: { id: true, name: true, code: true },
          orderBy: { name: 'asc' },
        });
      } else if (currentUser.role === UserRole.AREA_MANAGER) {
        const areaManagerCompanies = await this.prisma.areaManagerCompany.findMany({
          where: { userId: currentUser.id },
          include: {
            company: {
              select: { id: true, name: true, code: true }
            }
          },
        });
        companies = areaManagerCompanies.map(amc => amc.company);
      } else if (currentUser.role === UserRole.COMPANY_ADMIN) {
        const company = await this.prisma.company.findUnique({
          where: { id: currentUser.companyId },
          select: { id: true, name: true, code: true },
        });
        companies = company ? [company] : [];
      }

      return companies;
    } catch (error) {
      this.logger.error(`Failed to get accessible companies: ${error.message}`, error.stack);
      throw error;
    }
  }

  // Helper methods
  private transformUser(user: any): UserWithRelations {
    const { passwordHash, ...userWithoutPassword } = user;

    return {
      ...userWithoutPassword,
      assignedEstateNames: user.estates?.map((ue: any) => ue.estate.name) || [],
      assignedDivisionNames: user.divisis?.map((ud: any) => ud.divisi.name) || [],
      assignedCompanyNames: user.areaManagerCompanies?.map((amc: any) => amc.company.name) || [],
      // Keep legacy fields for backward compatibility
      estate: user.estates?.[0]?.estate.name || null,
      divisi: user.divisis?.[0]?.divisi.name || null,
    };
  }

  private canAccessUser(currentUser: any, targetUser: any): boolean {
    if (currentUser.role === UserRole.SUPER_ADMIN) return true;
    
    if (currentUser.role === UserRole.AREA_MANAGER) {
      // Area manager can access users in assigned companies
      return targetUser.companyId === currentUser.companyId || 
             targetUser.areaManagerCompanies?.some((amc: any) => amc.userId === currentUser.id);
    }
    
    if (currentUser.role === UserRole.COMPANY_ADMIN) {
      return targetUser.companyId === currentUser.companyId;
    }
    
    if (currentUser.role === UserRole.MANAGER) {
      return targetUser.companyId === currentUser.companyId && 
             [UserRole.MANDOR, UserRole.ASISTEN, UserRole.SATPAM].includes(targetUser.role);
    }
    
    return false;
  }

  private canManageRole(currentUser: any, targetRole: UserRole): boolean {
    const hierarchyMap = {
      [UserRole.SUPER_ADMIN]: Object.values(UserRole),
      [UserRole.AREA_MANAGER]: [UserRole.COMPANY_ADMIN, UserRole.MANAGER, UserRole.ASISTEN, UserRole.MANDOR, UserRole.SATPAM],
      [UserRole.COMPANY_ADMIN]: [UserRole.MANAGER, UserRole.ASISTEN, UserRole.MANDOR, UserRole.SATPAM],
      [UserRole.MANAGER]: [UserRole.ASISTEN, UserRole.MANDOR, UserRole.SATPAM],
    };

    return hierarchyMap[currentUser.role as keyof typeof hierarchyMap]?.includes(targetRole) || false;
  }

  private async canAccessCompany(currentUser: any, companyId: string): Promise<boolean> {
    if (currentUser.role === UserRole.SUPER_ADMIN) return true;
    
    if (currentUser.role === UserRole.AREA_MANAGER) {
      const assignment = await this.prisma.areaManagerCompany.findFirst({
        where: { userId: currentUser.id, companyId },
      });
      return !!assignment;
    }
    
    if (currentUser.role === UserRole.COMPANY_ADMIN) {
      return currentUser.companyId === companyId;
    }
    
    return currentUser.companyId === companyId;
  }

  private async handleUserAssignments(userId: string, dto: any) {
    // Clear existing assignments
    await Promise.all([
      this.prisma.userEstate.deleteMany({ where: { userId } }),
      this.prisma.userDivisi.deleteMany({ where: { userId } }),
      this.prisma.companyAdmin.deleteMany({ where: { userId } }),
      this.prisma.areaManagerCompany.deleteMany({ where: { userId } }),
    ]);

    // Handle estate assignments
    if (dto.assignedEstateIds && dto.assignedEstateIds.length > 0) {
      await this.prisma.userEstate.createMany({
        data: dto.assignedEstateIds.map((estateId: string) => ({
          userId,
          estateId,
        })),
      });
    } else if (dto.estateId) {
      await this.prisma.userEstate.create({
        data: { userId, estateId: dto.estateId },
      });
    }

    // Handle division assignments
    if (dto.assignedDivisionIds && dto.assignedDivisionIds.length > 0) {
      await this.prisma.userDivisi.createMany({
        data: dto.assignedDivisionIds.map((divisionId: string) => ({
          userId,
          divisiId: divisionId,
        })),
      });
    } else if (dto.divisionId) {
      await this.prisma.userDivisi.create({
        data: { userId, divisiId: dto.divisionId },
      });
    }

    // Handle company assignments for Area Managers
    if (dto.assignedCompanyIds && dto.assignedCompanyIds.length > 0) {
      await this.prisma.areaManagerCompany.createMany({
        data: dto.assignedCompanyIds.map((companyId: string) => ({
          userId,
          companyId,
        })),
      });
    }
  }
}