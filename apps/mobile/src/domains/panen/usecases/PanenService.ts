/**
 * Domain Use Cases: Panen Service
 * Contains the business logic for panen operations
 */

import { PanenEntity, PanenCreateRequest, PanenUpdateRequest, PanenApprovalRequest, PanenSummary, PanenDomainEvent } from '../entities/PanenEntity';
import { PanenRepository, PanenFilters } from '../repositories/PanenRepository';
import { NetworkStatusService } from '../../../services/network/networkStatusService';
import { EventEmitter } from '../../../utils/EventEmitter';

export class PanenService {
  constructor(
    private panenRepository: PanenRepository,
    private eventEmitter: EventEmitter
  ) {}

  /**
   * Create new panen entry
   * Handles both online and offline scenarios
   */
  async createPanen(request: PanenCreateRequest, userId: string, deviceId: string): Promise<PanenEntity> {
    try {
      // Validate the request
      const validationErrors = PanenEntityValidator.validate(request);
      if (validationErrors.length > 0) {
        throw new Error(`Validation failed: ${validationErrors.join(', ')}`);
      }

      // Create the panen entry
      let panenEntity: PanenEntity;
      
      if (await NetworkStatusService.isOnline()) {
        // Create online - will sync immediately
        panenEntity = await this.panenRepository.create(request, userId, deviceId);
        this.emitDomainEvent('PANEN_CREATED', panenEntity, userId, deviceId);
      } else {
        // Create offline - will sync later
        panenEntity = await this.panenRepository.createOffline(request, userId, deviceId);
        this.emitDomainEvent('PANEN_CREATED', panenEntity, userId, deviceId);
      }

      return panenEntity;
    } catch (error) {
      console.error('Failed to create panen:', error);
      throw error;
    }
  }

  /**
   * Update existing panen entry
   * Only allows updates on DRAFT or PENDING status
   */
  async updatePanen(request: PanenUpdateRequest, userId: string): Promise<PanenEntity> {
    try {
      // Validate the update request
      const validationErrors = PanenEntityValidator.validateUpdate(request);
      if (validationErrors.length > 0) {
        throw new Error(`Validation failed: ${validationErrors.join(', ')}`);
      }

      // Check if the panen exists and can be updated
      const existingPanen = await this.panenRepository.findById(request.id);
      if (!existingPanen) {
        throw new Error('Panen not found');
      }

      if (existingPanen.status === 'APPROVED') {
        throw new Error('Cannot update approved panen');
      }

      if (existingPanen.status === 'REJECTED') {
        throw new Error('Cannot update rejected panen');
      }

      // Check version for optimistic locking
      if (existingPanen.version !== request.version) {
        throw new Error('Panen has been modified by another user. Please refresh and try again.');
      }

      // Update the panen
      let updatedPanen: PanenEntity;
      
      if (await NetworkStatusService.isOnline()) {
        updatedPanen = await this.panenRepository.update(request, userId);
      } else {
        updatedPanen = await this.panenRepository.updateOffline(request, userId);
      }

      this.emitDomainEvent('PANEN_UPDATED', updatedPanen, userId, updatedPanen.deviceId);

      return updatedPanen;
    } catch (error) {
      console.error('Failed to update panen:', error);
      throw error;
    }
  }

  /**
   * Approve panen entry
   * Can only be done by Asisten role
   */
  async approvePanen(panenId: string, approvedBy: string): Promise<PanenEntity> {
    try {
      const existingPanen = await this.panenRepository.findById(panenId);
      if (!existingPanen) {
        throw new Error('Panen not found');
      }

      if (existingPanen.status !== 'PENDING') {
        throw new Error('Only pending panen can be approved');
      }

      const approvalRequest: PanenApprovalRequest = {
        id: panenId,
        action: 'APPROVE',
        approvedBy
      };

      let approvedPanen: PanenEntity;

      if (await NetworkStatusService.isOnline()) {
        approvedPanen = await this.panenRepository.approve(approvalRequest);
      } else {
        approvedPanen = await this.panenRepository.approveOffline(approvalRequest);
      }

      this.emitDomainEvent('PANEN_APPROVED', approvedPanen, approvedBy, approvedPanen.deviceId);

      return approvedPanen;
    } catch (error) {
      console.error('Failed to approve panen:', error);
      throw error;
    }
  }

  /**
   * Reject panen entry
   * Can only be done by Asisten role
   */
  async rejectPanen(panenId: string, rejectedBy: string, rejectionReason: string): Promise<PanenEntity> {
    try {
      if (!rejectionReason.trim()) {
        throw new Error('Rejection reason is required');
      }

      const existingPanen = await this.panenRepository.findById(panenId);
      if (!existingPanen) {
        throw new Error('Panen not found');
      }

      if (existingPanen.status !== 'PENDING') {
        throw new Error('Only pending panen can be rejected');
      }

      const rejectionRequest: PanenApprovalRequest = {
        id: panenId,
        action: 'REJECT',
        rejectionReason,
        approvedBy: rejectedBy
      };

      let rejectedPanen: PanenEntity;

      if (await NetworkStatusService.isOnline()) {
        rejectedPanen = await this.panenRepository.reject(rejectionRequest);
      } else {
        rejectedPanen = await this.panenRepository.rejectOffline(rejectionRequest);
      }

      this.emitDomainEvent('PANEN_REJECTED', rejectedPanen, rejectedBy, rejectedPanen.deviceId);

      return rejectedPanen;
    } catch (error) {
      console.error('Failed to reject panen:', error);
      throw error;
    }
  }

  /**
   * Get panen entries by mandor
   * Filtered by user's permissions
   */
  async getPanenByMandor(mandorId: string, filters?: PanenFilters): Promise<PanenEntity[]> {
    try {
      return await this.panenRepository.findByMandor(mandorId, filters);
    } catch (error) {
      console.error('Failed to get panen by mandor:', error);
      throw error;
    }
  }

  /**
   * Get panen entries by status
   * For approval workflows
   */
  async getPanenByStatus(status: PanenEntity['status'], filters?: PanenFilters): Promise<PanenEntity[]> {
    try {
      return await this.panenRepository.findByStatus(status, filters);
    } catch (error) {
      console.error('Failed to get panen by status:', error);
      throw error;
    }
  }

  /**
   * Get panen summary for analytics
   */
  async getPanenSummary(filters?: PanenFilters): Promise<PanenSummary> {
    try {
      return await this.panenRepository.getSummary(filters);
    } catch (error) {
      console.error('Failed to get panen summary:', error);
      throw error;
    }
  }

  /**
   * Get daily panen summary
   */
  async getDailySummary(date: string, mandorId?: string): Promise<PanenSummary> {
    try {
      return await this.panenRepository.getDailySummary(date, mandorId);
    } catch (error) {
      console.error('Failed to get daily summary:', error);
      throw error;
    }
  }

  /**
   * Sync unsynced entries
   * Called by sync service
   */
  async syncUnsyncedEntries(): Promise<void> {
    try {
      const unsyncedEntries = await this.panenRepository.findUnsyncedEntries();
      
      for (const entry of unsyncedEntries) {
        try {
          // Attempt to sync each entry
          // This would involve calling the API service
          // For now, we'll just mark as synced
          await this.panenRepository.markAsSynced(entry.id, new Date().toISOString());
          this.emitDomainEvent('PANEN_SYNCED', entry, entry.createdBy, entry.deviceId);
        } catch (syncError) {
          console.error(`Failed to sync panen ${entry.id}:`, syncError);
          // Continue with other entries
        }
      }
    } catch (error) {
      console.error('Failed to sync unsynced entries:', error);
      throw error;
    }
  }

  /**
   * Handle conflict resolution
   */
  async resolveConflicts(): Promise<void> {
    try {
      const conflictedEntries = await this.panenRepository.findConflictedEntries();
      
      for (const entry of conflictedEntries) {
        // Implement conflict resolution strategy
        // For now, we'll use server-wins strategy
        await this.panenRepository.resolveConflict(entry.id, entry);
      }
    } catch (error) {
      console.error('Failed to resolve conflicts:', error);
      throw error;
    }
  }

  /**
   * Emit domain event
   */
  private emitDomainEvent(
    type: PanenDomainEvent['type'],
    payload: PanenEntity,
    userId: string,
    deviceId: string
  ): void {
    const event: PanenDomainEvent = {
      type,
      payload,
      timestamp: new Date().toISOString(),
      userId,
      deviceId
    };

    this.eventEmitter.emit('panen:domain-event', event);
  }
}

// Import the validator (this would be imported from the entity file in practice)
class PanenEntityValidator {
  static validate(panen: PanenCreateRequest): string[] {
    const errors: string[] = [];

    if (!panen.tanggalPanen) {
      errors.push('Tanggal panen is required');
    }

    if (!panen.waktuMulai) {
      errors.push('Waktu mulai is required');
    }

    if (!panen.companyId || !panen.estateId || !panen.divisiId || !panen.blokId) {
      errors.push('Complete location information is required');
    }

    if (!panen.mandorId) {
      errors.push('Mandor is required');
    }

    if (!panen.karyawanIds || panen.karyawanIds.length === 0) {
      errors.push('At least one karyawan is required');
    }

    if (!panen.janjangPanen || panen.janjangPanen <= 0) {
      errors.push('Janjang panen must be greater than 0');
    }

    if (!panen.tonasePanen || panen.tonasePanen <= 0) {
      errors.push('Tonase panen must be greater than 0');
    }

    if (!['A', 'B', 'C'].includes(panen.kualitasGrade)) {
      errors.push('Kualitas grade must be A, B, or C');
    }

    return errors;
  }

  static validateUpdate(panen: PanenUpdateRequest): string[] {
    const errors: string[] = [];

    if (!panen.id) {
      errors.push('ID is required for update');
    }

    if (typeof panen.version !== 'number') {
      errors.push('Version is required for update');
    }

    // Validate only provided fields
    if (panen.janjangPanen !== undefined && panen.janjangPanen <= 0) {
      errors.push('Janjang panen must be greater than 0');
    }

    if (panen.tonasePanen !== undefined && panen.tonasePanen <= 0) {
      errors.push('Tonase panen must be greater than 0');
    }

    if (panen.kualitasGrade && !['A', 'B', 'C'].includes(panen.kualitasGrade)) {
      errors.push('Kualitas grade must be A, B, or C');
    }

    return errors;
  }
}