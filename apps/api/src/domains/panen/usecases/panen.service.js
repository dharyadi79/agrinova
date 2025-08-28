"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PanenService = void 0;
const common_1 = require("@nestjs/common");
const panen_repository_1 = require("../repositories/panen.repository");
const prisma_service_1 = require("../../../apps/api/src/infrastructure/database/prisma.service");
let PanenService = class PanenService {
    constructor(panenRepository, prisma) {
        this.panenRepository = panenRepository;
        this.prisma = prisma;
    }
    async uploadPanen(panenData, userId) {
        await this.validatePanenUpload(panenData, userId);
        try {
            const result = await this.panenRepository.create(panenData);
            await this.logAuditEvent('PANEN_UPLOAD', result.id, userId, {
                blockId: panenData.blockId,
                harvestDate: panenData.harvestDate,
                totalEmployees: panenData.employees.length,
                deviceId: panenData.deviceId,
            });
            return result;
        }
        catch (error) {
            await this.logAuditEvent('PANEN_UPLOAD_FAILED', panenData.panenId, userId, {
                error: error.message,
                blockId: panenData.blockId,
                deviceId: panenData.deviceId,
            });
            throw error;
        }
    }
    async getPanenById(id) {
        const panen = await this.panenRepository.findById(id);
        if (!panen) {
            throw new common_1.NotFoundException(`Panen with ID ${id} not found`);
        }
        return panen;
    }
    async getPanenByMandor(mandorId, page = 1, limit = 20) {
        return this.panenRepository.findByMandor(mandorId, page, limit);
    }
    async getPendingApprovals(page = 1, limit = 20) {
        return this.panenRepository.findPendingApprovals(page, limit);
    }
    async approvePanen(id, approvedById) {
        const panen = await this.panenRepository.findById(id);
        if (!panen) {
            throw new common_1.NotFoundException(`Panen with ID ${id} not found`);
        }
        if (panen.status !== 'PENDING') {
            throw new common_1.BadRequestException(`Panen status is ${panen.status}, cannot approve`);
        }
        const result = await this.panenRepository.updateStatus(id, 'APPROVED', approvedById);
        await this.logAuditEvent('PANEN_APPROVED', id, approvedById, {
            previousStatus: panen.status,
            newStatus: 'APPROVED',
        });
        return result;
    }
    async rejectPanen(id, approvedById, rejectionReason) {
        const panen = await this.panenRepository.findById(id);
        if (!panen) {
            throw new common_1.NotFoundException(`Panen with ID ${id} not found`);
        }
        if (panen.status !== 'PENDING') {
            throw new common_1.BadRequestException(`Panen status is ${panen.status}, cannot reject`);
        }
        const result = await this.panenRepository.updateStatus(id, 'REJECTED', approvedById, rejectionReason);
        await this.logAuditEvent('PANEN_REJECTED', id, approvedById, {
            previousStatus: panen.status,
            newStatus: 'REJECTED',
            rejectionReason,
        });
        return result;
    }
    async validatePanenUpload(panenData, userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
        });
        if (!user) {
            throw new common_1.NotFoundException('User not found');
        }
        if (user.role !== 'mandor') {
            throw new common_1.BadRequestException('Only mandor can upload panen data');
        }
        if (panenData.mandorId !== userId) {
            throw new common_1.BadRequestException('Mandor ID must match authenticated user');
        }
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
            throw new common_1.NotFoundException(`Block with ID ${panenData.blockId} not found`);
        }
        if (!block.isActive) {
            throw new common_1.BadRequestException('Block is not active');
        }
        const isDuplicate = await this.panenRepository.checkDuplicateByBlockAndDate(panenData.blockId, panenData.harvestDate, panenData.mandorId);
        if (isDuplicate) {
            throw new common_1.ConflictException('Panen already exists for this block and date');
        }
        const harvestDate = new Date(panenData.harvestDate);
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        if (harvestDate > today) {
            throw new common_1.BadRequestException('Harvest date cannot be in the future');
        }
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        sevenDaysAgo.setHours(0, 0, 0, 0);
        if (harvestDate < sevenDaysAgo) {
            throw new common_1.BadRequestException('Harvest date cannot be older than 7 days');
        }
        if (!panenData.employees || panenData.employees.length === 0) {
            throw new common_1.BadRequestException('At least one employee must be included');
        }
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
            throw new common_1.BadRequestException(`Employees not found: ${missingIds.join(', ')}`);
        }
        for (const employee of panenData.employees) {
            if (employee.weight <= 0) {
                throw new common_1.BadRequestException(`Weight must be positive for employee ${employee.employeeName}`);
            }
            if (employee.jumlahTbs <= 0) {
                throw new common_1.BadRequestException(`TBS count must be positive for employee ${employee.employeeName}`);
            }
        }
    }
    async logAuditEvent(operation, recordId, userId, metadata) {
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
        }
        catch (error) {
            console.error('Failed to log audit event:', error);
        }
    }
};
exports.PanenService = PanenService;
exports.PanenService = PanenService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [panen_repository_1.PanenRepository,
        prisma_service_1.PrismaService])
], PanenService);
//# sourceMappingURL=panen.service.js.map