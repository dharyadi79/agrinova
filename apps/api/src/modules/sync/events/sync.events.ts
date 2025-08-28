export class SyncCompletedEvent {
  constructor(
    public readonly userId: string,
    public readonly deviceId: string,
    public readonly result: {
      processedCount: number;
      successCount: number;
      failureCount: number;
      conflictCount: number;
    }
  ) {}
}

export class SyncFailedEvent {
  constructor(
    public readonly userId: string,
    public readonly deviceId: string,
    public readonly errors: string[]
  ) {}
}

export class ConflictDetectedEvent {
  constructor(
    public readonly userId: string,
    public readonly deviceId: string,
    public readonly conflicts: Array<{
      entityType: string;
      entityId: string;
      conflictFields: string[];
      localData: any;
      serverData: any;
      strategy: string;
    }>
  ) {}
}