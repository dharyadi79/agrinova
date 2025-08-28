import { PrismaService } from '../../../apps/api/src/infrastructure/database/prisma.service';
import { PanenUploadDto, PanenResponseDto } from '../../../core/dto/panen.dto';
export declare class PanenRepository {
    private readonly prisma;
    constructor(prisma: PrismaService);
    create(panenData: PanenUploadDto): Promise<PanenResponseDto>;
    findById(id: string): Promise<PanenResponseDto | null>;
    findByMandor(mandorId: string, page?: number, limit?: number): Promise<PanenResponseDto[]>;
    findPendingApprovals(page?: number, limit?: number): Promise<PanenResponseDto[]>;
    updateStatus(id: string, status: 'APPROVED' | 'REJECTED', approvedById: string, rejectionReason?: string): Promise<PanenResponseDto>;
    checkDuplicateByBlockAndDate(blockId: string, harvestDate: string, mandorId: string): Promise<boolean>;
    private generatePanenNumber;
    private mapJenisTbsToRipeness;
    private mapToResponseDto;
}
