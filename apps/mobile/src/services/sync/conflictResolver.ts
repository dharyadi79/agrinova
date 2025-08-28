import { PanenRepository } from '../storage/repositories/panenRepository';
import { PanenConflict, LocalPanen } from '../storage/models/panenModels';
import { StorageService } from '../storage/storageService';

export interface ConflictResolutionStrategy {
  type: 'KEEP_LOCAL' | 'KEEP_SERVER' | 'MERGE' | 'MANUAL';
  description: string;
  autoApplicable: boolean;
}

export interface ConflictResolutionResult {
  conflictId: string;
  strategy: ConflictResolutionStrategy['type'];
  resolvedData: Partial<LocalPanen>;
  success: boolean;
  error?: string;
}

export interface ConflictDiff {
  field: string;
  localValue: any;
  serverValue: any;
  type: 'different' | 'local_only' | 'server_only';
  severity: 'low' | 'medium' | 'high';
}

export class ConflictResolver {
  private static instance: ConflictResolver;
  private panenRepository: PanenRepository;

  private constructor() {
    this.panenRepository = PanenRepository.getInstance();
  }

  static getInstance(): ConflictResolver {
    if (!ConflictResolver.instance) {
      ConflictResolver.instance = new ConflictResolver();
    }
    return ConflictResolver.instance;
  }

  // Get all unresolved conflicts with analysis
  async getConflictsWithAnalysis(): Promise<Array<PanenConflict & { 
    diffs: ConflictDiff[];
    suggestedStrategy: ConflictResolutionStrategy;
    autoResolvable: boolean;
  }>> {
    const conflicts = await this.panenRepository.getUnresolvedConflicts();
    
    return conflicts.map(conflict => {
      const localData = JSON.parse(conflict.localData) as LocalPanen;
      const serverData = JSON.parse(conflict.serverData);
      const diffs = this.analyzeDifferences(localData, serverData);
      const suggestedStrategy = this.suggestResolutionStrategy(diffs, conflict.conflictType);
      
      return {
        ...conflict,
        diffs,
        suggestedStrategy,
        autoResolvable: suggestedStrategy.autoApplicable,
      };
    });
  }

  // Analyze differences between local and server data
  private analyzeDifferences(localData: LocalPanen, serverData: any): ConflictDiff[] {
    const diffs: ConflictDiff[] = [];
    const conflictFields = ['status', 'rejectionReason', 'notes', 'updatedAt'];

    conflictFields.forEach(field => {
      const localValue = localData[field as keyof LocalPanen];
      const serverValue = serverData[field];

      if (localValue !== serverValue) {
        diffs.push({
          field,
          localValue,
          serverValue,
          type: 'different',
          severity: this.getFieldSeverity(field),
        });
      }
    });

    return diffs;
  }

  private getFieldSeverity(field: string): 'low' | 'medium' | 'high' {
    switch (field) {
      case 'status':
        return 'high'; // Status changes are critical
      case 'rejectionReason':
        return 'high'; // Rejection reasons are important
      case 'notes':
        return 'medium'; // Notes are moderately important
      case 'updatedAt':
        return 'low'; // Timestamps are less critical
      default:
        return 'medium';
    }
  }

  // Suggest resolution strategy based on conflict analysis
  private suggestResolutionStrategy(diffs: ConflictDiff[], conflictType: string): ConflictResolutionStrategy {
    const highSeverityDiffs = diffs.filter(diff => diff.severity === 'high');
    const statusDiff = diffs.find(diff => diff.field === 'status');

    // If status changed on server (e.g., approved/rejected), prefer server
    if (statusDiff && this.isServerStatusChange(statusDiff)) {
      return {
        type: 'KEEP_SERVER',
        description: 'Server has approval/rejection status update',
        autoApplicable: true,
      };
    }

    // If only notes changed locally, try to merge
    if (diffs.length === 1 && diffs[0].field === 'notes') {
      return {
        type: 'MERGE',
        description: 'Only notes changed, safe to merge',
        autoApplicable: true,
      };
    }

    // If multiple high severity conflicts, require manual resolution
    if (highSeverityDiffs.length > 1) {
      return {
        type: 'MANUAL',
        description: 'Multiple critical fields conflict, manual review required',
        autoApplicable: false,
      };
    }

    // Default to keeping server data for safety
    return {
      type: 'KEEP_SERVER',
      description: 'Default to server data for safety',
      autoApplicable: false,
    };
  }

  private isServerStatusChange(statusDiff: ConflictDiff): boolean {
    const serverStatus = statusDiff.serverValue;
    const localStatus = statusDiff.localValue;

    // Server changed to approved/rejected is usually authoritative
    return (serverStatus === 'APPROVED' || serverStatus === 'REJECTED') && 
           localStatus === 'PENDING';
  }

  // Auto-resolve conflicts where possible
  async autoResolveConflicts(): Promise<ConflictResolutionResult[]> {
    const conflictsWithAnalysis = await this.getConflictsWithAnalysis();
    const autoResolvableConflicts = conflictsWithAnalysis.filter(c => c.autoResolvable);
    
    const results: ConflictResolutionResult[] = [];
    const userId = (await StorageService.getUserData())?.id || 'system';

    for (const conflict of autoResolvableConflicts) {
      try {
        const result = await this.resolveConflict(
          conflict.id,
          conflict.suggestedStrategy.type,
          userId,
          true // isAutoResolution
        );
        results.push(result);
      } catch (error) {
        results.push({
          conflictId: conflict.id,
          strategy: conflict.suggestedStrategy.type,
          resolvedData: {},
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    console.log(`Auto-resolved ${results.filter(r => r.success).length} conflicts`);
    return results;
  }

  // Resolve a specific conflict
  async resolveConflict(
    conflictId: string,
    strategy: ConflictResolutionStrategy['type'],
    userId: string,
    isAutoResolution = false
  ): Promise<ConflictResolutionResult> {
    const conflicts = await this.panenRepository.getUnresolvedConflicts();
    const conflict = conflicts.find(c => c.id === conflictId);

    if (!conflict) {
      throw new Error(`Conflict ${conflictId} not found`);
    }

    const localData = JSON.parse(conflict.localData) as LocalPanen;
    const serverData = JSON.parse(conflict.serverData);

    let resolvedData: Partial<LocalPanen>;

    try {
      switch (strategy) {
        case 'KEEP_LOCAL':
          resolvedData = await this.applyKeepLocalStrategy(localData, serverData);
          break;
        case 'KEEP_SERVER':
          resolvedData = await this.applyKeepServerStrategy(localData, serverData);
          break;
        case 'MERGE':
          resolvedData = await this.applyMergeStrategy(localData, serverData);
          break;
        case 'MANUAL':
          throw new Error('Manual resolution strategy cannot be auto-applied');
      }

      // Update local record with resolved data
      await this.panenRepository.updatePanen(conflict.panenId, {
        ...resolvedData,
        syncStatus: 'SYNCED',
        syncedAt: new Date().toISOString(),
      });

      // Mark conflict as resolved
      await this.panenRepository.resolveConflict(conflictId, strategy, userId);

      // Log resolution
      await this.logConflictResolution(conflict, strategy, userId, isAutoResolution);

      return {
        conflictId,
        strategy,
        resolvedData,
        success: true,
      };

    } catch (error) {
      console.error(`Failed to resolve conflict ${conflictId}:`, error);
      
      return {
        conflictId,
        strategy,
        resolvedData: {},
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async applyKeepLocalStrategy(localData: LocalPanen, serverData: any): Promise<Partial<LocalPanen>> {
    // Keep local data, but update some server-only fields
    return {
      ...localData,
      panenNumber: serverData.panenNumber, // Server-generated number
      syncStatus: 'SYNCED',
    };
  }

  private async applyKeepServerStrategy(localData: LocalPanen, serverData: any): Promise<Partial<LocalPanen>> {
    // Accept server data but preserve local metadata
    return {
      ...serverData,
      id: localData.id, // Keep local ID
      deviceId: localData.deviceId, // Keep device info
      clientTimestamp: localData.clientTimestamp, // Keep client timestamp
      syncStatus: 'SYNCED',
    };
  }

  private async applyMergeStrategy(localData: LocalPanen, serverData: any): Promise<Partial<LocalPanen>> {
    // Smart merge based on field priority
    const mergedData: Partial<LocalPanen> = {
      ...localData,
    };

    // Server takes precedence for workflow-related fields
    if (serverData.status && ['APPROVED', 'REJECTED'].includes(serverData.status)) {
      mergedData.status = serverData.status;
      mergedData.rejectionReason = serverData.rejectionReason;
    }

    // Server number always wins
    if (serverData.panenNumber) {
      mergedData.panenNumber = serverData.panenNumber;
    }

    // Merge notes if both exist
    if (localData.notes && serverData.notes && localData.notes !== serverData.notes) {
      mergedData.notes = `${localData.notes}\n---\n${serverData.notes}`;
    } else if (serverData.notes) {
      mergedData.notes = serverData.notes;
    }

    mergedData.syncStatus = 'SYNCED';
    return mergedData;
  }

  // Provide preview of resolution without applying it
  async previewResolution(
    conflictId: string,
    strategy: ConflictResolutionStrategy['type']
  ): Promise<{
    localData: LocalPanen;
    serverData: any;
    previewData: Partial<LocalPanen>;
    changes: ConflictDiff[];
  }> {
    const conflicts = await this.panenRepository.getUnresolvedConflicts();
    const conflict = conflicts.find(c => c.id === conflictId);

    if (!conflict) {
      throw new Error(`Conflict ${conflictId} not found`);
    }

    const localData = JSON.parse(conflict.localData) as LocalPanen;
    const serverData = JSON.parse(conflict.serverData);

    let previewData: Partial<LocalPanen>;

    switch (strategy) {
      case 'KEEP_LOCAL':
        previewData = await this.applyKeepLocalStrategy(localData, serverData);
        break;
      case 'KEEP_SERVER':
        previewData = await this.applyKeepServerStrategy(localData, serverData);
        break;
      case 'MERGE':
        previewData = await this.applyMergeStrategy(localData, serverData);
        break;
      default:
        previewData = localData;
    }

    const changes = this.analyzeDifferences(localData, previewData);

    return {
      localData,
      serverData,
      previewData,
      changes,
    };
  }

  // Batch resolution for multiple conflicts
  async batchResolveConflicts(
    resolutions: Array<{
      conflictId: string;
      strategy: ConflictResolutionStrategy['type'];
    }>,
    userId: string
  ): Promise<ConflictResolutionResult[]> {
    const results: ConflictResolutionResult[] = [];

    for (const resolution of resolutions) {
      try {
        const result = await this.resolveConflict(
          resolution.conflictId,
          resolution.strategy,
          userId
        );
        results.push(result);
      } catch (error) {
        results.push({
          conflictId: resolution.conflictId,
          strategy: resolution.strategy,
          resolvedData: {},
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return results;
  }

  // Get conflict resolution statistics
  async getConflictStatistics(): Promise<{
    total: number;
    unresolved: number;
    autoResolved: number;
    manuallyResolved: number;
    byType: Record<string, number>;
    byStrategy: Record<string, number>;
  }> {
    // This would query resolved conflicts as well to provide comprehensive stats
    const unresolvedConflicts = await this.panenRepository.getUnresolvedConflicts();
    
    const byType: Record<string, number> = {};
    unresolvedConflicts.forEach(conflict => {
      byType[conflict.conflictType] = (byType[conflict.conflictType] || 0) + 1;
    });

    return {
      total: unresolvedConflicts.length, // Would include resolved ones in real implementation
      unresolved: unresolvedConflicts.length,
      autoResolved: 0, // Would query resolved conflicts
      manuallyResolved: 0, // Would query resolved conflicts
      byType,
      byStrategy: {}, // Would query resolved conflicts
    };
  }

  private async logConflictResolution(
    conflict: PanenConflict,
    strategy: ConflictResolutionStrategy['type'],
    userId: string,
    isAutoResolution: boolean
  ): Promise<void> {
    const logEntry = {
      conflictId: conflict.id,
      panenId: conflict.panenId,
      strategy,
      resolvedBy: userId,
      isAutoResolution,
      resolvedAt: new Date().toISOString(),
      conflictType: conflict.conflictType,
    };

    // Store resolution log for analytics and auditing
    await StorageService.setItem(`conflict_resolution_${conflict.id}`, logEntry);
    
    console.log(`Conflict resolved: ${conflict.id} using ${strategy} strategy`);
  }

  // Conflict prevention - detect potential conflicts before they happen
  async detectPotentialConflicts(panenId: string): Promise<{
    hasConflicts: boolean;
    conflicts: ConflictDiff[];
    recommendations: string[];
  }> {
    const localPanen = await this.panenRepository.getPanenById(panenId);
    if (!localPanen || localPanen.syncStatus === 'SYNCED') {
      return { hasConflicts: false, conflicts: [], recommendations: [] };
    }

    // This would involve checking against latest server data
    // Implementation depends on caching server data or making API calls

    return { hasConflicts: false, conflicts: [], recommendations: [] };
  }
}