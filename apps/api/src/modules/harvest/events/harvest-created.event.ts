export class HarvestCreatedEvent {
  constructor(
    public readonly harvestId: string,
    public readonly panenNumber: string,
    public readonly mandorId: string,
    public readonly blockId: string,
    public readonly companyId: string,
    public readonly totalTBS: number,
    public readonly totalWeight: number,
    public readonly createdAt: Date
  ) {}
}