import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Injectable, ForbiddenException } from '@nestjs/common';
import { GetPendingApprovalsQuery } from '../queries/get-pending-approvals.query';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { CacheCoreService } from '../../core/cache/cache-core.service';
import { PanenStatus } from '@prisma/client';

interface PendingApprovalDto {
  id: string;
  panenNumber: string;
  harvestDate: Date;
  totalTBS: number;
  totalWeight: number;
  notes?: string;
  createdAt: Date;
  mandor: {
    id: string;
    fullName: string;
    email: string;
  };
  block: {
    id: string;
    name: string;
    code: string;
    divisi: {
      id: string;
      name: string;
      estate: {
        id: string;
        name: string;
        code: string;
      };
    };
  };
  tbsDetails: Array<{
    recordedById: string;
    recordedByName: string;
    weight: number;
    ripeness: string;
  }>;
}

@Injectable()
@QueryHandler(GetPendingApprovalsQuery)
export class GetPendingApprovalsHandler implements IQueryHandler<GetPendingApprovalsQuery> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheCoreService
  ) {}

  async execute(query: GetPendingApprovalsQuery): Promise<{
    approvals: PendingApprovalDto[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  }> {
    const { asistenId, companyId, estateId, divisiId, pagination, filters } = query;
    const { page = 1, limit = 20 } = pagination || {};
    const skip = (page - 1) * limit;

    // Build cache key
    const cacheKey = `pending-approvals:${asistenId}:${JSON.stringify({
      companyId,
      estateId,
      divisiId,
      page,
      limit,
      filters
    })}`;

    return this.cacheService.getWithCache(
      cacheKey,
      async () => {
        // Verify asisten has access to the requested scope
        const asistenAssignments = await this.prisma.divisiAssignment.findMany({
          where: {
            userId: asistenId,
            isActive: true,
            ...(divisiId && { divisiId }),
            ...(estateId && { divisi: { estateId } }),
            ...(companyId && { divisi: { estate: { companyId } } })
          },
          include: {
            divisi: {
              include: {
                estate: {
                  include: {
                    company: true
                  }
                }
              }
            }
          }
        });

        if (asistenAssignments.length === 0) {
          throw new ForbiddenException('Asisten does not have access to the requested scope');
        }

        const accessibleDivisiIds = asistenAssignments.map(assignment => assignment.divisiId);

        // Build where clause
        const where: any = {
          status: PanenStatus.PENDING,
          block: {
            divisiId: { in: accessibleDivisiIds }
          }
        };

        // Apply filters
        if (filters?.startDate || filters?.endDate) {
          where.harvestDate = {};
          if (filters.startDate) where.harvestDate.gte = filters.startDate;
          if (filters.endDate) where.harvestDate.lte = filters.endDate;
        }

        if (filters?.blockId) {
          where.blockId = filters.blockId;
        }

        if (filters?.mandorId) {
          where.mandorId = filters.mandorId;
        }

        // Execute queries
        const [approvals, total] = await Promise.all([
          this.prisma.panen.findMany({
            where,
            skip,
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
              mandor: {
                select: {
                  id: true,
                  fullName: true,
                  email: true
                }
              },
              block: {
                include: {
                  divisi: {
                    include: {
                      estate: {
                        select: {
                          id: true,
                          name: true,
                          code: true
                        }
                      }
                    }
                  }
                }
              },
              tbsRecords: {
                include: {
                  recordedBy: {
                    select: {
                      id: true,
                      fullName: true
                    }
                  }
                }
              }
            }
          }),
          this.prisma.panen.count({ where })
        ]);

        // Transform to DTO
        const approvalDtos: PendingApprovalDto[] = approvals.map(approval => ({
          id: approval.id,
          panenNumber: approval.panenNumber,
          harvestDate: approval.harvestDate,
          totalTBS: approval.totalTBS,
          totalWeight: Number(approval.totalWeight),
          notes: approval.notes,
          createdAt: approval.createdAt,
          mandor: {
            id: approval.mandor.id,
            fullName: approval.mandor.fullName,
            email: approval.mandor.email
          },
          block: {
            id: approval.block.id,
            name: approval.block.name,
            code: approval.block.code,
            divisi: {
              id: approval.block.divisi.id,
              name: approval.block.divisi.name,
              estate: {
                id: approval.block.divisi.estate.id,
                name: approval.block.divisi.estate.name,
                code: approval.block.divisi.estate.code
              }
            }
          },
          tbsDetails: approval.tbsRecords.map(tbs => ({
            recordedById: tbs.recordedById,
            recordedByName: tbs.recordedBy.fullName,
            weight: Number(tbs.weight),
            ripeness: tbs.ripeness
          }))
        }));

        return {
          approvals: approvalDtos,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        };
      },
      { ttl: 300, tags: ['approvals', `asisten:${asistenId}`] } // Cache for 5 minutes
    );
  }
}