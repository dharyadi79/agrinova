export class CreateHarvestCommand {
  constructor(
    public readonly blockId: string,
    public readonly mandorId: string,
    public readonly harvestDate: Date,
    public readonly employees: Array<{
      employeeId: string;
      tbsCount: number;
      tbsWeight: number;
    }>,
    public readonly totalTBS: number,
    public readonly totalWeight: number,
    public readonly notes?: string,
    public readonly clientTimestamp?: Date,
    public readonly deviceId?: string,
    public readonly coordinates?: {
      latitude: number;
      longitude: number;
    }
  ) {}
}