import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { LoggingCoreService } from '../../core/logging/logging-core.service';
import { UserRole, AccessScope } from '../../../types/user-roles.enum';
import { IS_PUBLIC_KEY } from '../../auth/decorators/public.decorator';

export interface TenantAccess {
  companyId?: string;
  estateId?: string;
  divisiId?: string;
  blockId?: string;
  requireOwnership?: boolean;
  allowSuperAdmin?: boolean;
}

export const TENANT_ACCESS_KEY = 'tenant_access';
export const TenantAccess = (access: TenantAccess) => 
  (target: any, propertyName: string, descriptor: PropertyDescriptor) => {
    Reflect.defineMetadata(TENANT_ACCESS_KEY, access, descriptor.value);
  };

@Injectable()
export class TenantGuard implements CanActivate {
  private readonly logger = new Logger(TenantGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly loggingService: LoggingCoreService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if endpoint is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Get tenant access requirements from decorator
    const tenantAccess = this.reflector.get<TenantAccess>(
      TENANT_ACCESS_KEY,
      context.getHandler()
    );

    if (!tenantAccess) {
      // No tenant restrictions, allow access
      return true;
    }

    // Super admins bypass all tenant checks (if allowed)
    if (tenantAccess.allowSuperAdmin !== false && user.role === UserRole.SUPER_ADMIN) {
      return true;
    }

    try {
      // Extract tenant identifiers from request
      const tenantIds = this.extractTenantIds(request, tenantAccess);
      
      // Validate tenant access based on user role and assignments
      const hasAccess = await this.validateTenantAccess(user, tenantIds, tenantAccess);

      if (!hasAccess) {
        // Log security violation
        await this.loggingService.logSecurityEvent(
          'SUSPICIOUS_ACTIVITY',
          'MEDIUM',
          'Tenant access denied - permission violation',
          user.id,
          {
            ipAddress: request.ip,
            userAgent: request.get('User-Agent'),
            metadata: {
              requestedTenants: tenantIds,
              userRole: user.role,
              endpoint: `${request.method} ${request.route?.path || request.url}`
            }
          }
        );

        throw new ForbiddenException('Access denied: insufficient tenant permissions');
      }

      // Store validated tenant context in request for use by controllers
      request.tenantContext = tenantIds;
      
      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }

      this.logger.error('Tenant guard error:', error);
      throw new ForbiddenException('Access validation failed');
    }
  }

  /**
   * Extract tenant identifiers from request parameters, body, and query
   */
  private extractTenantIds(request: any, tenantAccess: TenantAccess): TenantAccess {
    const tenantIds: TenantAccess = {};

    // Extract from URL parameters
    if (tenantAccess.companyId && request.params.companyId) {
      tenantIds.companyId = request.params.companyId;
    }
    if (tenantAccess.estateId && request.params.estateId) {
      tenantIds.estateId = request.params.estateId;
    }
    if (tenantAccess.divisiId && request.params.divisiId) {
      tenantIds.divisiId = request.params.divisiId;
    }
    if (tenantAccess.blockId && request.params.blockId) {
      tenantIds.blockId = request.params.blockId;
    }

    // Extract from request body
    if (tenantAccess.companyId && request.body?.companyId) {
      tenantIds.companyId = request.body.companyId;
    }
    if (tenantAccess.estateId && request.body?.estateId) {
      tenantIds.estateId = request.body.estateId;
    }
    if (tenantAccess.divisiId && request.body?.divisiId) {
      tenantIds.divisiId = request.body.divisiId;
    }
    if (tenantAccess.blockId && request.body?.blockId) {
      tenantIds.blockId = request.body.blockId;
    }

    // Extract from query parameters
    if (tenantAccess.companyId && request.query?.companyId) {
      tenantIds.companyId = request.query.companyId;
    }
    if (tenantAccess.estateId && request.query?.estateId) {
      tenantIds.estateId = request.query.estateId;
    }

    return tenantIds;
  }

  /**
   * Validate if user has access to the requested tenant scope
   */
  private async validateTenantAccess(
    user: any,
    tenantIds: TenantAccess,
    requirements: TenantAccess
  ): Promise<boolean> {
    switch (user.role) {
      case UserRole.SUPER_ADMIN:
        // Super admin has access to everything (already handled above)
        return true;

      case UserRole.COMPANY_ADMIN:
        return this.validateCompanyAdminAccess(user, tenantIds);

      case UserRole.AREA_MANAGER:
        return this.validateAreaManagerAccess(user, tenantIds);

      case UserRole.MANAGER:
        return this.validateManagerAccess(user, tenantIds);

      case UserRole.ASISTEN:
        return this.validateAsisstenAccess(user, tenantIds);

      case UserRole.MANDOR:
        return this.validateMandorAccess(user, tenantIds);

      case UserRole.SATPAM:
        return this.validateSatpamAccess(user, tenantIds);

      default:
        return false;
    }
  }

  /**
   * Validate Company Admin access (single company)
   */
  private async validateCompanyAdminAccess(user: any, tenantIds: TenantAccess): Promise<boolean> {
    if (tenantIds.companyId && tenantIds.companyId !== user.companyId) {
      return false;
    }

    // Company admin has access to everything within their company
    return true;
  }

  /**
   * Validate Area Manager access (multi-company)
   */
  private async validateAreaManagerAccess(user: any, tenantIds: TenantAccess): Promise<boolean> {
    if (!tenantIds.companyId) {
      // If no specific company requested, area manager has access
      return true;
    }

    // Check if area manager is assigned to this company
    const assignment = await this.prisma.areaManagerCompany.findFirst({
      where: {
        userId: user.id,
        companyId: tenantIds.companyId
      }
    });

    return !!assignment;
  }

  /**
   * Validate Manager access (multi-estate within company)
   */
  private async validateManagerAccess(user: any, tenantIds: TenantAccess): Promise<boolean> {
    // Managers are limited to their company
    if (tenantIds.companyId && tenantIds.companyId !== user.companyId) {
      return false;
    }

    if (!tenantIds.estateId) {
      // No specific estate requested, manager has company-wide access
      return true;
    }

    // Check if manager is assigned to this estate
    const assignment = await this.prisma.estateAssignment.findFirst({
      where: {
        userId: user.id,
        estateId: tenantIds.estateId,
        isActive: true
      }
    });

    return !!assignment;
  }

  /**
   * Validate Asisten access (multi-divisi within estates)
   */
  private async validateAsisstenAccess(user: any, tenantIds: TenantAccess): Promise<boolean> {
    // Asisten are limited to their company
    if (tenantIds.companyId && tenantIds.companyId !== user.companyId) {
      return false;
    }

    if (!tenantIds.divisiId && !tenantIds.estateId) {
      // No specific divisi/estate requested, check if asisten has any assignments
      const hasAssignments = await this.prisma.divisiAssignment.findFirst({
        where: {
          userId: user.id,
          isActive: true
        }
      });
      return !!hasAssignments;
    }

    // Check divisi assignment
    if (tenantIds.divisiId) {
      const assignment = await this.prisma.divisiAssignment.findFirst({
        where: {
          userId: user.id,
          divisiId: tenantIds.divisiId,
          isActive: true
        }
      });
      return !!assignment;
    }

    // Check if asisten has access to any divisi in the requested estate
    if (tenantIds.estateId) {
      const assignment = await this.prisma.divisiAssignment.findFirst({
        where: {
          userId: user.id,
          isActive: true,
          divisi: {
            estateId: tenantIds.estateId
          }
        }
      });
      return !!assignment;
    }

    return false;
  }

  /**
   * Validate Mandor access (specific blocks within divisi)
   */
  private async validateMandorAccess(user: any, tenantIds: TenantAccess): Promise<boolean> {
    // Mandor are limited to their company
    if (tenantIds.companyId && tenantIds.companyId !== user.companyId) {
      return false;
    }

    if (tenantIds.blockId) {
      // Check if mandor has access to this specific block
      const assignment = await this.prisma.divisiAssignment.findFirst({
        where: {
          userId: user.id,
          isActive: true,
          divisi: {
            blocks: {
              some: {
                id: tenantIds.blockId,
                isActive: true
              }
            }
          }
        }
      });
      return !!assignment;
    }

    if (tenantIds.divisiId) {
      // Check if mandor is assigned to this divisi
      const assignment = await this.prisma.divisiAssignment.findFirst({
        where: {
          userId: user.id,
          divisiId: tenantIds.divisiId,
          isActive: true
        }
      });
      return !!assignment;
    }

    // For general access, check if mandor has any assignments
    const hasAssignments = await this.prisma.divisiAssignment.findFirst({
      where: {
        userId: user.id,
        isActive: true
      }
    });
    return !!hasAssignments;
  }

  /**
   * Validate Satpam access (specific estates/gates)
   */
  private async validateSatpamAccess(user: any, tenantIds: TenantAccess): Promise<boolean> {
    // Satpam are limited to their company
    if (tenantIds.companyId && tenantIds.companyId !== user.companyId) {
      return false;
    }

    if (tenantIds.estateId) {
      // Check if satpam is assigned to this estate
      const assignment = await this.prisma.estateAssignment.findFirst({
        where: {
          userId: user.id,
          estateId: tenantIds.estateId,
          isActive: true
        }
      });
      return !!assignment;
    }

    // For general access, satpam can access their assigned estates
    return true;
  }

  /**
   * Get user's accessible tenant scopes (for filtering data)
   */
  async getUserTenantScopes(user: any): Promise<{
    companyIds: string[];
    estateIds: string[];
    divisiIds: string[];
    blockIds: string[];
  }> {
    const result = {
      companyIds: [],
      estateIds: [],
      divisiIds: [],
      blockIds: []
    };

    switch (user.role) {
      case UserRole.SUPER_ADMIN:
        // Super admin has access to all companies
        const allCompanies = await this.prisma.company.findMany({
          where: { isActive: true },
          select: { id: true }
        });
        result.companyIds = allCompanies.map(c => c.id);
        break;

      case UserRole.COMPANY_ADMIN:
        result.companyIds = [user.companyId];
        break;

      case UserRole.AREA_MANAGER:
        const areaManagerCompanies = await this.prisma.areaManagerCompany.findMany({
          where: { userId: user.id },
          select: { companyId: true }
        });
        result.companyIds = areaManagerCompanies.map(amc => amc.companyId);
        break;

      case UserRole.MANAGER:
        result.companyIds = [user.companyId];
        const managerEstates = await this.prisma.estateAssignment.findMany({
          where: { userId: user.id, isActive: true },
          select: { estateId: true }
        });
        result.estateIds = managerEstates.map(ea => ea.estateId);
        break;

      case UserRole.ASISTEN:
        result.companyIds = [user.companyId];
        const asistenDivisi = await this.prisma.divisiAssignment.findMany({
          where: { userId: user.id, isActive: true },
          select: { divisiId: true }
        });
        result.divisiIds = asistenDivisi.map(da => da.divisiId);
        break;

      case UserRole.MANDOR:
        result.companyIds = [user.companyId];
        const mandorDivisi = await this.prisma.divisiAssignment.findMany({
          where: { userId: user.id, isActive: true },
          include: {
            divisi: {
              include: {
                blocks: {
                  where: { isActive: true },
                  select: { id: true }
                }
              }
            }
          }
        });
        result.divisiIds = mandorDivisi.map(da => da.divisiId);
        result.blockIds = mandorDivisi.flatMap(da => da.divisi.blocks.map(b => b.id));
        break;

      case UserRole.SATPAM:
        result.companyIds = [user.companyId];
        const satpamEstates = await this.prisma.estateAssignment.findMany({
          where: { userId: user.id, isActive: true },
          select: { estateId: true }
        });
        result.estateIds = satpamEstates.map(ea => ea.estateId);
        break;
    }

    return result;
  }
}