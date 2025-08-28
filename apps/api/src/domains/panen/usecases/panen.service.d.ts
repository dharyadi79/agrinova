import { PanenRepository } from '../repositories/panen.repository';
import { PanenUploadDto, PanenResponseDto } from '../../../core/dto/panen.dto';
import { PrismaService } from '../../../apps/api/src/infrastructure/database/prisma.service';
export declare class PanenService {
    private readonly panenRepository;
    private readonly prisma;
    constructor(panenRepository: PanenRepository, prisma: PrismaService);
    uploadPanen(panenData: PanenUploadDto, userId: string): Promise<PanenResponseDto>;
    getPanenById(id: string): Promise<PanenResponseDto>;
    getPanenByMandor(mandorId: string, page?: number, limit?: number): Promise<PanenResponseDto[]>;
    getPendingApprovals(page?: number, limit?: number): Promise<PanenResponseDto[]>;
    approvePanen(id: string, approvedById: string): Promise<PanenResponseDto>;
    rejectPanen(id: string, approvedById: string, rejectionReason: string): Promise<PanenResponseDto>;
    private validatePanenUpload;
    private logAuditEvent;
}
