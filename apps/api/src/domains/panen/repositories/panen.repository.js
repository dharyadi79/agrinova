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
exports.PanenRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../apps/api/src/infrastructure/database/prisma.service");
let PanenRepository = class PanenRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(panenData) {
        const result = await this.prisma.$transaction(async (tx) => {
            const panenNumber = await this.generatePanenNumber(tx);
            const totalEmployees = panenData.employees.length;
            const totalTBS = panenData.employees.reduce((sum, emp) => sum + emp.jumlahTbs, 0);
            const totalWeight = panenData.employees.reduce((sum, emp) => sum + emp.weight, 0);
            const totalBrondolan = panenData.employees.reduce((sum, emp) => sum + (emp.brondolan || 0), 0);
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
            const employeePromises = panenData.employees.map((employee) => tx.panenEmployee.create({
                data: {
                    panenId: panen.id,
                    employeeId: employee.employeeId,
                    tbsCount: employee.jumlahTbs,
                    weight: employee.weight,
                    brondolan: employee.brondolan || 0,
                    syncStatus: 'SYNCED',
                    syncedAt: new Date(),
                },
            }));
            await Promise.all(employeePromises);
            const tbsPromises = panenData.employees.map((employee) => tx.tBS.create({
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
            }));
            await Promise.all(tbsPromises);
            return panen;
        });
        return this.mapToResponseDto(result);
    }
    async findById(id) {
        const panen = await this.prisma.panen.findUnique({
            where: { id },
            include: {
                employees: true,
                tbsRecords: true,
            },
        });
        return panen ? this.mapToResponseDto(panen) : null;
    }
    async findByMandor(mandorId, page = 1, limit = 20) {
        const panen = await this.prisma.panen.findMany({
            where: { mandorId },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return panen.map(p => this.mapToResponseDto(p));
    }
    async findPendingApprovals(page = 1, limit = 20) {
        const panen = await this.prisma.panen.findMany({
            where: { status: 'PENDING' },
            orderBy: { createdAt: 'asc' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return panen.map(p => this.mapToResponseDto(p));
    }
    async updateStatus(id, status, approvedById, rejectionReason) {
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
    async checkDuplicateByBlockAndDate(blockId, harvestDate, mandorId) {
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
    async generatePanenNumber(tx) {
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
    mapJenisTbsToRipeness(jenisTbs) {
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
    mapToResponseDto(panen) {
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
};
exports.PanenRepository = PanenRepository;
exports.PanenRepository = PanenRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], PanenRepository);
//# sourceMappingURL=panen.repository.js.map