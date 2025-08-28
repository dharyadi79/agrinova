import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { PanenUploadDto, PanenResponseDto } from '../../../dto/panen.dto';
import { Panen, PanenEmployee, Prisma } from '@prisma/client';

@Injectable()
export class PanenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(panenData: PanenUploadDto): Promise<PanenResponseDto> {
    const result = await this.prisma.$transaction(async (tx) => {
      // Generate unique panen number
      const panenNumber = await this.generatePanenNumber(tx);

      // Calculate totals
      const totalEmployees = panenData.employees.length;
      const totalTBS = panenData.employees.reduce((sum, emp) => sum + emp.jumlahTbs, 0);
      const totalWeight = panenData.employees.reduce((sum, emp) => sum + emp.weight, 0);
      const totalBrondolan = panenData.employees.reduce((sum, emp) => sum + (emp.brondolan || 0), 0);

      // Create main panen record
      const panen = await tx.panen.create({
        data: {
          id: panenData.panenId,
          panenNumber,
          blockId: panenData.blockId,
          harvestDate: new Date(panenData.harvestDate),
          mandorId: panenData.mandorId,
          status: 'PENDING',
          totalEmployees,
          totalTBS,
          totalWeight,
          totalBrondolan,
          notes: panenData.notes,
          syncStatus: 'SYNCED',
          syncedAt: new Date(),
        },
      });

      // Create employee records
      const employeePromises = panenData.employees.map((employee) =>
        tx.panenEmployee.create({
          data: {
            panenId: panen.id,
            employeeId: employee.employeeId,
            tbsCount: employee.jumlahTbs,
            weight: employee.weight,
            brondolan: employee.brondolan || 0,
            syncStatus: 'SYNCED',
            syncedAt: new Date(),
          },
        })
      );

      await Promise.all(employeePromises);

      // Create TBS records for detailed tracking
      const tbsPromises = panenData.employees.map((employee) =>
        tx.tBS.create({
          data: {
            panenId: panen.id,
            blockId: panenData.blockId,
            recordedById: panenData.mandorId,
            weight: employee.weight,
            ripeness: this.mapJenisTbsToRipeness(employee.jenisTbs),
            quality: 'GOOD',
            brondolan: employee.brondolan || 0,
            collectionTime: new Date(panenData.harvestDate),
            syncStatus: 'SYNCED',
            syncedAt: new Date(),
          },
        })
      );

      await Promise.all(tbsPromises);

      return panen;
    });

    return this.mapToResponseDto(result);
  }

  async findById(id: string): Promise<PanenResponseDto | null> {
    const panen = await this.prisma.panen.findUnique({
      where: { id },
      include: {
        employees: true,
        tbsRecords: true,
      },
    });

    return panen ? this.mapToResponseDto(panen) : null;
  }

  async findByMandor(mandorId: string, page = 1, limit = 20): Promise<PanenResponseDto[]> {
    const panen = await this.prisma.panen.findMany({
      where: { mandorId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return panen.map(p => this.mapToResponseDto(p));
  }

  async findPendingApprovals(page = 1, limit = 20): Promise<PanenResponseDto[]> {
    const panen = await this.prisma.panen.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return panen.map(p => this.mapToResponseDto(p));
  }

  async updateStatus(
    id: string, 
    status: 'APPROVED' | 'REJECTED', 
    approvedById: string,
    rejectionReason?: string
  ): Promise<PanenResponseDto> {
    const panen = await this.prisma.panen.update({
      where: { id },
      data: {
        status,
        approvedById,
        approvalDate: new Date(),
        rejectionReason,
        updatedAt: new Date(),
      },
    });

    return this.mapToResponseDto(panen);
  }

  async checkDuplicateByBlockAndDate(blockId: string, harvestDate: string, mandorId: string): Promise<boolean> {
    const existing = await this.prisma.panen.findFirst({
      where: {
        blockId,
        harvestDate: new Date(harvestDate),
        mandorId,
        status: { not: 'REJECTED' },
      },
    });

    return !!existing;
  }

  private async generatePanenNumber(tx: Prisma.TransactionClient): Promise<string> {
    const today = new Date();
    const datePrefix = today.toISOString().slice(0, 10).replace(/-/g, '');
    
    const count = await tx.panen.count({
      where: {
        createdAt: {
          gte: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
          lt: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1),
        },
      },
    });

    const sequence = (count + 1).toString().padStart(4, '0');
    return `PAN${datePrefix}${sequence}`;
  }

  private mapJenisTbsToRipeness(jenisTbs: string): 'MENTAH' | 'MATANG' | 'LEWAT_MATANG' {
    switch (jenisTbs) {
      case 'MENTAH':
        return 'MENTAH';
      case 'MATANG':
        return 'MATANG';
      case 'LEWAT_MATANG':
        return 'LEWAT_MATANG';
      default:
        return 'MATANG';
    }
  }

  private mapToResponseDto(panen: any): PanenResponseDto {
    return {
      id: panen.id,
      panenNumber: panen.panenNumber,
      blockId: panen.blockId,
      harvestDate: panen.harvestDate.toISOString(),
      mandorId: panen.mandorId,
      status: panen.status,
      totalEmployees: panen.totalEmployees,
      totalTBS: panen.totalTBS,
      totalWeight: Number(panen.totalWeight),
      totalBrondolan: Number(panen.totalBrondolan),
      createdAt: panen.createdAt.toISOString(),
      updatedAt: panen.updatedAt.toISOString(),
      syncStatus: panen.syncStatus,
    };
  }
}