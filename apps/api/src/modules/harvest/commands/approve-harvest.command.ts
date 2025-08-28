export class ApproveHarvestCommand {
  constructor(
    public readonly harvestId: string,
    public readonly asistenId: string,
    public readonly approvalNotes?: string,
    public readonly adjustments?: {
      tbsCount?: number;
      tbsWeight?: number;
      reason?: string;
    },
    public readonly clientTimestamp?: Date,
    public readonly deviceId?: string
  ) {}
}

export class RejectHarvestCommand {
  constructor(
    public readonly harvestId: string,
    public readonly asistenId: string,
    public readonly rejectionReason: string,
    public readonly requiredCorrections?: string[],
    public readonly clientTimestamp?: Date,
    public readonly deviceId?: string
  ) {}
}