export class GetPendingApprovalsQuery {
  constructor(
    public readonly asistenId: string,
    public readonly companyId?: string,
    public readonly estateId?: string,
    public readonly divisiId?: string,
    public readonly pagination?: {
      page: number;
      limit: number;
    },
    public readonly filters?: {
      startDate?: Date;
      endDate?: Date;
      blockId?: string;
      mandorId?: string;
    }
  ) {}
}