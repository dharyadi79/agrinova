import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PanenRepository } from '../repositories/panen.repository';
import { PanenUploadDto, PanenResponseDto } from '../../../dto/panen.dto';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class PanenService {
  constructor(
    private readonly panenRepository: PanenRepository,
    private readonly prisma: PrismaService,
  ) {}

  async uploadPanen(panenData: PanenUploadDto, userId: string): Promise<PanenResponseDto> {
    // Validate business rules
    await this.validatePanenUpload(panenData, userId);

    try {
      // Create panen record
      const result = await this.panenRepository.create(panenData);

      // Log successful upload for audit
      await this.logAuditEvent('PANEN_UPLOAD', result.id, userId, {
        blockId: panenData.blockId,
        harvestDate: panenData.harvestDate,
        totalEmployees: panenData.employees.length,
        deviceId: panenData.deviceId,
      });

      return result;
    } catch (error) {
      // Log failed upload for audit
      await this.logAuditEvent('PANEN_UPLOAD_FAILED', panenData.panenId, userId, {
        error: error.message,
        blockId: panenData.blockId,
        deviceId: panenData.deviceId,
      });

      throw error;
    }
  }

  async getPanenById(id: string): Promise<PanenResponseDto> {
    const panen = await this.panenRepository.findById(id);
    if (!panen) {
      throw new NotFoundException(`Panen with ID ${id} not found`);
    }
    return panen;
  }

  async getPanenByMandor(mandorId: string, page = 1, limit = 20): Promise<PanenResponseDto[]> {
    return this.panenRepository.findByMandor(mandorId, page, limit);
  }

  async getPendingApprovals(page = 1, limit = 20): Promise<PanenResponseDto[]> {
    return this.panenRepository.findPendingApprovals(page, limit);
  }

  async approvePanen(id: string, approvedById: string): Promise<PanenResponseDto> {
    const panen = await this.panenRepository.findById(id);
    if (!panen) {
      throw new NotFoundException(`Panen with ID ${id} not found`);
    }

    if (panen.status !== 'PENDING') {
      throw new BadRequestException(`Panen status is ${panen.status}, cannot approve`);
    }

    const result = await this.panenRepository.updateStatus(id, 'APPROVED', approvedById);

    // Log approval for audit
    await this.logAuditEvent('PANEN_APPROVED', id, approvedById, {
      previousStatus: panen.status,
      newStatus: 'APPROVED',
    });

    return result;
  }

  async rejectPanen(id: string, approvedById: string, rejectionReason: string): Promise<PanenResponseDto> {
    const panen = await this.panenRepository.findById(id);
    if (!panen) {
      throw new NotFoundException(`Panen with ID ${id} not found`);
    }

    if (panen.status !== 'PENDING') {
      throw new BadRequestException(`Panen status is ${panen.status}, cannot reject`);
    }

    const result = await this.panenRepository.updateStatus(id, 'REJECTED', approvedById, rejectionReason);

    // Log rejection for audit
    await this.logAuditEvent('PANEN_REJECTED', id, approvedById, {
      previousStatus: panen.status,
      newStatus: 'REJECTED',
      rejectionReason,
    });

    return result;
  }

  private async validatePanenUpload(panenData: PanenUploadDto, userId: string): Promise<void> {
    // Check if user exists and is a MANDOR
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role !== 'mandor') {
      throw new BadRequestException('Only mandor can upload panen data');
    }

    // Check if mandorId matches current user
    if (panenData.mandorId !== userId) {
      throw new BadRequestException('Mandor ID must match authenticated user');
    }

    // Check if block exists and user has access
    const block = await this.prisma.block.findUnique({
      where: { id: panenData.blockId },
      include: {
        divisi: {
          include: {
            estate: true,
          },
        },
      },
    });

    if (!block) {
      throw new NotFoundException(`Block with ID ${panenData.blockId} not found`);
    }

    if (!block.isActive) {
      throw new BadRequestException('Block is not active');
    }

    // Check for duplicate panen on same date and block
    const isDuplicate = await this.panenRepository.checkDuplicateByBlockAndDate(
      panenData.blockId,
      panenData.harvestDate,
      panenData.mandorId,
    );

    if (isDuplicate) {
      throw new ConflictException('Panen already exists for this block and date');
    }

    // Validate harvest date (not future date)
    const harvestDate = new Date(panenData.harvestDate);
    const today = new Date();
    today.setHours(23, 59, 59, 999); // End of today

    if (harvestDate > today) {
      throw new BadRequestException('Harvest date cannot be in the future');
    }

    // Validate harvest date (not older than 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0); // Start of 7 days ago

    if (harvestDate < sevenDaysAgo) {
      throw new BadRequestException('Harvest date cannot be older than 7 days');
    }

    // Validate employees data
    if (!panenData.employees || panenData.employees.length === 0) {
      throw new BadRequestException('At least one employee must be included');
    }

    // Validate employee IDs exist
    const employeeIds = panenData.employees.map(emp => emp.employeeId);
    const existingEmployees = await this.prisma.employee.findMany({
      where: {
        id: { in: employeeIds },
        isActive: true,
      },
    });

    if (existingEmployees.length !== employeeIds.length) {
      const foundIds = existingEmployees.map(emp => emp.id);
      const missingIds = employeeIds.filter(id => !foundIds.includes(id));
      throw new BadRequestException(`Employees not found: ${missingIds.join(', ')}`);
    }

    // Validate weight and TBS counts are positive
    for (const employee of panenData.employees) {
      if (employee.weight <= 0) {
        throw new BadRequestException(`Weight must be positive for employee ${employee.employeeName}`);
      }
      if (employee.jumlahTbs <= 0) {
        throw new BadRequestException(`TBS count must be positive for employee ${employee.employeeName}`);
      }
    }
  }

  private async logAuditEvent(
    operation: string,
    recordId: string,
    userId: string,
    metadata: any,
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          tableName: 'panen',
          recordId,
          operation,
          newValues: metadata,
          userId,
          timestamp: new Date(),
        },
      });
    } catch (error) {
      // Log audit errors but don't fail the main operation
      console.error('Failed to log audit event:', error);
    }
  }
}