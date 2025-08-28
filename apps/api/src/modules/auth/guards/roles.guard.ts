import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { SecurityEventService } from '../services/security-event.service';
import { SecurityEventType, SecuritySeverity } from '@prisma/client';
import { UserRole } from '../../../types/user-roles.enum';

export interface RoleHierarchy {
  [key: string]: string[];
}

@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  // Role hierarchy: higher roles inherit permissions from lower roles
  private readonly roleHierarchy: RoleHierarchy = {
    [UserRole.SUPER_ADMIN]: [
      UserRole.COMPANY_ADMIN,
      UserRole.AREA_MANAGER,
      UserRole.MANAGER,
      UserRole.ASISTEN,
      UserRole.MANDOR,
      UserRole.SATPAM,
      UserRole.ADMIN,
    ],
    [UserRole.COMPANY_ADMIN]: [
      UserRole.AREA_MANAGER,
      UserRole.MANAGER,
      UserRole.ASISTEN,
      UserRole.MANDOR,
      UserRole.SATPAM,
    ],
    [UserRole.AREA_MANAGER]: [
      UserRole.MANAGER,
      UserRole.ASISTEN,
      UserRole.MANDOR,
      UserRole.SATPAM,
    ],
    [UserRole.MANAGER]: [
      UserRole.ASISTEN,
      UserRole.MANDOR,
      UserRole.SATPAM,
    ],
    [UserRole.ASISTEN]: [
      UserRole.MANDOR,
    ],
    [UserRole.ADMIN]: [], // Admin role is separate from operational hierarchy
    [UserRole.MANDOR]: [],
    [UserRole.SATPAM]: [],
  };

  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
    private securityEventService: SecurityEventService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>('roles', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true; // No roles required
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    if (!user.role) {
      throw new ForbiddenException('User role not found');
    }

    // Check if user has any of the required roles (including hierarchy)
    const hasRequiredRole = this.checkRoleAccess(user.role, requiredRoles);

    if (!hasRequiredRole) {
      await this.logAccessDenied(user.id, {
        userRole: user.role,
        requiredRoles,
        path: request.url,
        method: request.method,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      });

      throw new ForbiddenException(
        `Access denied. User role '${user.role}' does not have permission. Required roles: ${requiredRoles.join(', ')}`
      );
    }

    // Additional context-specific validations
    await this.validateContextualAccess(context, user);

    return true;
  }

  private checkRoleAccess(userRole: UserRole, requiredRoles: UserRole[]): boolean {
    // Direct role match
    if (requiredRoles.includes(userRole)) {
      return true;
    }

    // Check role hierarchy - if user's role can access any of the required roles
    const allowedRoles = this.roleHierarchy[userRole] || [];
    return requiredRoles.some(requiredRole => allowedRoles.includes(requiredRole));
  }

  private async validateContextualAccess(context: ExecutionContext, user: any): Promise<void> {
    const request = context.switchToHttp().getRequest();
    
    // Company-level access validation
    const targetCompanyId = request.params?.companyId || request.body?.companyId;
    if (targetCompanyId && user.role !== UserRole.SUPER_ADMIN) {
      await this.validateCompanyAccess(user, targetCompanyId);
    }

    // Estate-level access validation
    const targetEstateId = request.params?.estateId || request.body?.estateId;
    if (targetEstateId) {
      await this.validateEstateAccess(user, targetEstateId);
    }

    // Division-level access validation
    const targetDivisionId = request.params?.divisionId || request.body?.divisionId;
    if (targetDivisionId) {
      await this.validateDivisionAccess(user, targetDivisionId);
    }
  }

  private async validateCompanyAccess(user: any, companyId: string): Promise<void> {
    // Super Admin can access all companies
    if (user.role === UserRole.SUPER_ADMIN) {
      return;
    }

    // Company Admin can only access their own company
    if (user.role === UserRole.COMPANY_ADMIN) {
      if (user.companyId !== companyId) {
        throw new ForbiddenException('Access denied. Cannot access other companies');
      }
      return;
    }

    // Area Manager can access assigned companies
    if (user.role === UserRole.AREA_MANAGER) {
      const hasAccess = await this.prisma.areaManagerCompany.findFirst({
        where: {
          userId: user.id,
          companyId,
        },
      });

      if (!hasAccess) {
        throw new ForbiddenException('Access denied. Not assigned to this company');
      }
      return;
    }

    // Others can only access their own company
    if (user.companyId !== companyId) {
      throw new ForbiddenException('Access denied. Cannot access other companies');
    }
  }

  private async validateEstateAccess(user: any, estateId: string): Promise<void> {
    // Super Admin and Company Admin can access all estates in their scope
    if ([UserRole.SUPER_ADMIN, UserRole.COMPANY_ADMIN].includes(user.role)) {
      return;
    }

    // Area Manager can access estates in assigned companies
    if (user.role === UserRole.AREA_MANAGER) {
      const estate = await this.prisma.estate.findUnique({
        where: { id: estateId },
        select: { companyId: true },
      });

      if (!estate) {
        throw new ForbiddenException('Estate not found');
      }

      const hasAccess = await this.prisma.areaManagerCompany.findFirst({
        where: {
          userId: user.id,
          companyId: estate.companyId,
        },
      });

      if (!hasAccess) {
        throw new ForbiddenException('Access denied. Estate not in assigned companies');
      }
      return;
    }

    // Manager can access assigned estates
    if (user.role === UserRole.MANAGER) {
      const hasAccess = await this.prisma.userEstate.findFirst({
        where: {
          userId: user.id,
          estateId,
        },
      });

      if (!hasAccess) {
        throw new ForbiddenException('Access denied. Not assigned to this estate');
      }
      return;
    }

    // Others inherit estate access from their assignments
    // This would be validated through division access for Asisten, etc.
  }

  private async validateDivisionAccess(user: any, divisionId: string): Promise<void> {
    // Super Admin and Company Admin can access all divisions
    if ([UserRole.SUPER_ADMIN, UserRole.COMPANY_ADMIN].includes(user.role)) {
      return;
    }

    // Get division with estate and company info
    const division = await this.prisma.divisi.findUnique({
      where: { id: divisionId },
      include: {
        estate: {
          select: {
            id: true,
            companyId: true,
          },
        },
      },
    });

    if (!division) {
      throw new ForbiddenException('Division not found');
    }

    // Area Manager can access divisions in assigned companies
    if (user.role === UserRole.AREA_MANAGER) {
      const hasAccess = await this.prisma.areaManagerCompany.findFirst({
        where: {
          userId: user.id,
          companyId: division.estate.companyId,
        },
      });

      if (!hasAccess) {
        throw new ForbiddenException('Access denied. Division not in assigned companies');
      }
      return;
    }

    // Manager can access divisions in assigned estates
    if (user.role === UserRole.MANAGER) {
      const hasAccess = await this.prisma.userEstate.findFirst({
        where: {
          userId: user.id,
          estateId: division.estateId,
        },
      });

      if (!hasAccess) {
        throw new ForbiddenException('Access denied. Division not in assigned estates');
      }
      return;
    }

    // Asisten can access assigned divisions
    if (user.role === UserRole.ASISTEN) {
      const hasAccess = await this.prisma.userDivisi.findFirst({
        where: {
          userId: user.id,
          divisiId: divisionId,
        },
      });

      if (!hasAccess) {
        throw new ForbiddenException('Access denied. Not assigned to this division');
      }
      return;
    }
  }

  private async logAccessDenied(
    userId: string,
    context: {
      userRole: string;
      requiredRoles: UserRole[];
      path: string;
      method: string;
      ipAddress?: string;
      userAgent?: string;
    },
  ): Promise<void> {
    try {
      await this.securityEventService.logEvent({
        userId,
        eventType: SecurityEventType.UNAUTHORIZED_ACCESS,
        severity: SecuritySeverity.MEDIUM,
        description: `Access denied due to insufficient role permissions`,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          userRole: context.userRole,
          requiredRoles: context.requiredRoles,
          path: context.path,
          method: context.method,
          reason: 'INSUFFICIENT_ROLE_PERMISSIONS',
        },
      });
    } catch (logError) {
      this.logger.error(`Failed to log access denied event: ${logError.message}`);
    }
  }
}