export class HarvestApprovedEvent {
  constructor(
    public readonly harvestId: string,
    public readonly panenNumber: string,
    public readonly mandorId: string,
    public readonly asistenId: string,
    public readonly companyId: string,
    public readonly approvalNotes?: string,
    public readonly adjustments?: {
      tbsCount?: number;
      tbsWeight?: number;
      reason?: string;
    },
    public readonly approvedAt: Date = new Date()
  ) {}
}

export class HarvestRejectedEvent {
  constructor(
    public readonly harvestId: string,
    public readonly panenNumber: string,
    public readonly mandorId: string,
    public readonly asistenId: string,
    public readonly companyId: string,
    public readonly rejectionReason: string,
    public readonly requiredCorrections?: string[],
    public readonly rejectedAt: Date = new Date()
  ) {}
}