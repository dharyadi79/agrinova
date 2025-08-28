export class GetHarvestDetailsQuery {
  constructor(
    public readonly harvestId: string,
    public readonly requestingUserId: string,
    public readonly includeDetails: boolean = true
  ) {}
}

export class GetHarvestsByMandorQuery {
  constructor(
    public readonly mandorId: string,
    public readonly requestingUserId: string,
    public readonly pagination?: {
      page: number;
      limit: number;
    },
    public readonly filters?: {
      status?: 'PENDING' | 'APPROVED' | 'REJECTED';
      startDate?: Date;
      endDate?: Date;
      blockId?: string;
    }
  ) {}
}