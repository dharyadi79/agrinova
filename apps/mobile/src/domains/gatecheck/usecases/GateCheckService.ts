/**
 * Domain Use Cases: GateCheck Service
 * Contains the business logic for gate check operations
 */

import { GateCheckEntity, GateCheckCreateRequest, GateCheckUpdateRequest, GateCheckValidationRequest, GateCheckSummary, GateCheckDomainEvent, GateCheckEntityValidator } from '../entities/GateCheckEntity';
import { GateCheckRepository, GateCheckFilters } from '../repositories/GateCheckRepository';
import { NetworkStatusService } from '../../../services/network/networkStatusService';
import { EventEmitter } from '../../../utils/EventEmitter';

export class GateCheckService {
  constructor(
    private gateCheckRepository: GateCheckRepository,
    private eventEmitter: EventEmitter
  ) {}

  /**
   * Record truck entry at gate
   * Used by Satpam when truck enters the plantation
   */
  async recordTruckEntry(request: GateCheckCreateRequest, userId: string, deviceId: string): Promise<GateCheckEntity> {
    try {
      // Validate the request
      const validationErrors = GateCheckEntityValidator.validate(request);
      if (validationErrors.length > 0) {
        throw new Error(`Validation failed: ${validationErrors.join(', ')}`);
      }

      // Ensure this is an entry record
      if (request.jenisAktivitas !== 'MASUK') {
        throw new Error('Use recordTruckEntry only for truck entries');
      }

      // Check for duplicate entries (same truck, same day, no exit recorded)
      const existingEntries = await this.gateCheckRepository.findByTruck(request.nomorPolisi, {
        startDate: new Date().toISOString().split('T')[0], // Today
        jenisAktivitas: 'MASUK'
      });

      const activeEntry = existingEntries.find(entry => !entry.waktuKeluar);
      if (activeEntry) {
        throw new Error(`Truck ${request.nomorPolisi} already has an active entry. Please record exit first.`);
      }

      // Create the gate check entry
      let gateCheckEntity: GateCheckEntity;
      
      if (await NetworkStatusService.isOnline()) {
        gateCheckEntity = await this.gateCheckRepository.recordEntry(request, userId, deviceId);
      } else {
        gateCheckEntity = await this.gateCheckRepository.createOffline(request, userId, deviceId);
      }

      // Cross-reference with approved panen data
      try {
        const crossReference = await this.gateCheckRepository.crossReferenceWithPanen(gateCheckEntity.id);
        if (!crossReference.matches || crossReference.discrepancies.length > 0) {
          // Update the entity with discrepancy information
          const updateRequest: GateCheckUpdateRequest = {
            id: gateCheckEntity.id,
            version: gateCheckEntity.version,
          };
          
          gateCheckEntity = await this.updateGateCheckData(updateRequest, userId, {
            isDataMatch: crossReference.matches,
            matchingDiscrepancies: crossReference.discrepancies
          });
        }
      } catch (crossRefError) {
        console.warn('Failed to cross-reference with panen data:', crossRefError);
        // Continue without cross-reference - can be done later
      }

      this.emitDomainEvent('TRUCK_ENTERED', gateCheckEntity, userId, deviceId, gateCheckEntity.gateId);

      return gateCheckEntity;
    } catch (error) {
      console.error('Failed to record truck entry:', error);
      throw error;
    }
  }

  /**
   * Record truck exit at gate
   * Used by Satpam when truck leaves the plantation
   */
  async recordTruckExit(nomorPolisi: string, exitTime: string, userId: string): Promise<GateCheckEntity> {
    try {
      // Find the active entry for this truck
      const activeEntries = await this.gateCheckRepository.findActiveEntries();
      const activeEntry = activeEntries.find(entry => entry.nomorPolisi === nomorPolisi);
      
      if (!activeEntry) {
        throw new Error(`No active entry found for truck ${nomorPolisi}`);
      }

      // Validate exit conditions
      const exitValidationErrors = GateCheckEntityValidator.validateExit(activeEntry);
      if (exitValidationErrors.length > 0) {
        throw new Error(`Exit validation failed: ${exitValidationErrors.join(', ')}`);
      }

      // Validate exit time is after entry time
      if (new Date(exitTime) <= new Date(activeEntry.waktuMasuk)) {
        throw new Error('Exit time must be after entry time');
      }

      // Record the exit
      let exitedEntity: GateCheckEntity;
      
      if (await NetworkStatusService.isOnline()) {
        exitedEntity = await this.gateCheckRepository.recordExit(activeEntry.id, exitTime, userId);
      } else {
        const updateRequest: GateCheckUpdateRequest = {
          id: activeEntry.id,
          version: activeEntry.version,
          waktuKeluar: exitTime
        };
        exitedEntity = await this.gateCheckRepository.updateOffline(updateRequest, userId);
      }

      this.emitDomainEvent('TRUCK_EXITED', exitedEntity, userId, exitedEntity.deviceId, exitedEntity.gateId);

      return exitedEntity;
    } catch (error) {
      console.error('Failed to record truck exit:', error);
      throw error;
    }
  }

  /**
   * Update gate check data
   * Used for adding additional information or corrections
   */
  async updateGateCheckData(
    request: GateCheckUpdateRequest, 
    userId: string, 
    additionalData?: Partial<GateCheckEntity>
  ): Promise<GateCheckEntity> {
    try {
      // Validate the update request
      const validationErrors = GateCheckEntityValidator.validateUpdate(request);
      if (validationErrors.length > 0) {
        throw new Error(`Validation failed: ${validationErrors.join(', ')}`);
      }

      // Check if the gate check exists and can be updated
      const existingGateCheck = await this.gateCheckRepository.findById(request.id);
      if (!existingGateCheck) {
        throw new Error('Gate check not found');
      }

      // Check version for optimistic locking
      if (existingGateCheck.version !== request.version) {
        throw new Error('Gate check has been modified by another user. Please refresh and try again.');
      }

      // Merge additional data if provided
      if (additionalData) {
        Object.assign(request, additionalData);
      }

      // Update the gate check
      let updatedGateCheck: GateCheckEntity;
      
      if (await NetworkStatusService.isOnline()) {
        updatedGateCheck = await this.gateCheckRepository.update(request, userId);
      } else {
        updatedGateCheck = await this.gateCheckRepository.updateOffline(request, userId);
      }

      this.emitDomainEvent('GATE_CHECK_UPDATED', updatedGateCheck, userId, updatedGateCheck.deviceId, updatedGateCheck.gateId);

      return updatedGateCheck;
    } catch (error) {
      console.error('Failed to update gate check data:', error);
      throw error;
    }
  }

  /**
   * Validate gate check data
   * Used by Asisten/Manager to validate truck entries against panen data
   */
  async validateGateCheck(gateCheckId: string, validatedBy: string, relatedPanenIds?: string[]): Promise<GateCheckEntity> {
    try {
      const existingGateCheck = await this.gateCheckRepository.findById(gateCheckId);
      if (!existingGateCheck) {
        throw new Error('Gate check not found');
      }

      if (existingGateCheck.status === 'VALIDATED') {
        throw new Error('Gate check already validated');
      }

      const validationRequest: GateCheckValidationRequest = {
        id: gateCheckId,
        action: 'VALIDATE',
        validatedBy,
        relatedPanenIds
      };

      let validatedGateCheck: GateCheckEntity;

      if (await NetworkStatusService.isOnline()) {
        validatedGateCheck = await this.gateCheckRepository.validate(validationRequest);
      } else {
        validatedGateCheck = await this.gateCheckRepository.validateOffline(validationRequest);
      }

      this.emitDomainEvent('GATE_CHECK_VALIDATED', validatedGateCheck, validatedBy, validatedGateCheck.deviceId, validatedGateCheck.gateId);

      return validatedGateCheck;
    } catch (error) {
      console.error('Failed to validate gate check:', error);
      throw error;
    }
  }

  /**
   * Invalidate gate check data
   * Used when discrepancies are found
   */
  async invalidateGateCheck(gateCheckId: string, invalidatedBy: string, reason: string): Promise<GateCheckEntity> {
    try {
      if (!reason.trim()) {
        throw new Error('Invalidation reason is required');
      }

      const existingGateCheck = await this.gateCheckRepository.findById(gateCheckId);
      if (!existingGateCheck) {
        throw new Error('Gate check not found');
      }

      if (existingGateCheck.status === 'INVALID') {
        throw new Error('Gate check already invalidated');
      }

      const invalidationRequest: GateCheckValidationRequest = {
        id: gateCheckId,
        action: 'INVALIDATE',
        invalidReason: reason,
        validatedBy: invalidatedBy
      };

      let invalidatedGateCheck: GateCheckEntity;

      if (await NetworkStatusService.isOnline()) {
        invalidatedGateCheck = await this.gateCheckRepository.invalidate(invalidationRequest);
      } else {
        invalidatedGateCheck = await this.gateCheckRepository.validateOffline(invalidationRequest);
      }

      this.emitDomainEvent('GATE_CHECK_INVALIDATED', invalidatedGateCheck, invalidatedBy, invalidatedGateCheck.deviceId, invalidatedGateCheck.gateId);

      return invalidatedGateCheck;
    } catch (error) {
      console.error('Failed to invalidate gate check:', error);
      throw error;
    }
  }

  /**
   * Get gate check entries by gate
   * Used for monitoring gate activity
   */
  async getGateChecksByGate(gateId: string, filters?: GateCheckFilters): Promise<GateCheckEntity[]> {
    try {
      return await this.gateCheckRepository.findByGate(gateId, filters);
    } catch (error) {
      console.error('Failed to get gate checks by gate:', error);
      throw error;
    }
  }

  /**
   * Get active truck entries
   * Trucks that entered but haven't exited yet
   */
  async getActiveTruckEntries(gateId?: string): Promise<GateCheckEntity[]> {
    try {
      return await this.gateCheckRepository.findActiveEntries(gateId);
    } catch (error) {
      console.error('Failed to get active truck entries:', error);
      throw error;
    }
  }

  /**
   * Get gate check entries with discrepancies
   * Used for identifying data mismatches
   */
  async getDiscrepancies(filters?: GateCheckFilters): Promise<GateCheckEntity[]> {
    try {
      return await this.gateCheckRepository.findDiscrepancies(filters);
    } catch (error) {
      console.error('Failed to get discrepancies:', error);
      throw error;
    }
  }

  /**
   * Get gate check summary for analytics
   */
  async getGateCheckSummary(filters?: GateCheckFilters): Promise<GateCheckSummary> {
    try {
      return await this.gateCheckRepository.getSummary(filters);
    } catch (error) {
      console.error('Failed to get gate check summary:', error);
      throw error;
    }
  }

  /**
   * Get daily gate check summary
   */
  async getDailySummary(date: string, gateId?: string): Promise<GateCheckSummary> {
    try {
      return await this.gateCheckRepository.getDailySummary(date, gateId);
    } catch (error) {
      console.error('Failed to get daily summary:', error);
      throw error;
    }
  }

  /**
   * Scan QR code for Delivery Order
   * Used by Satpam for quick data entry
   */
  async processQRCode(qrCodeData: string, userId: string): Promise<{ isValid: boolean; data?: any; error?: string }> {
    try {
      // Parse QR code data (format depends on implementation)
      const parsedData = this.parseQRCodeData(qrCodeData);
      
      if (!parsedData) {
        return { isValid: false, error: 'Invalid QR code format' };
      }

      // Validate DO information
      const deliveryOrder = await this.gateCheckRepository.findDeliveryOrder(parsedData.nomorDO);
      
      if (!deliveryOrder) {
        return { isValid: false, error: 'Delivery Order not found' };
      }

      if (deliveryOrder.status !== 'ACTIVE') {
        return { isValid: false, error: 'Delivery Order is not active' };
      }

      return {
        isValid: true,
        data: {
          ...parsedData,
          deliveryOrder
        }
      };
    } catch (error) {
      console.error('Failed to process QR code:', error);
      return { isValid: false, error: 'Failed to process QR code' };
    }
  }

  /**
   * Sync unsynced entries
   * Called by sync service
   */
  async syncUnsyncedEntries(): Promise<void> {
    try {
      const unsyncedEntries = await this.gateCheckRepository.findUnsyncedEntries();
      
      for (const entry of unsyncedEntries) {
        try {
          // Attempt to sync each entry
          await this.gateCheckRepository.markAsSynced(entry.id, new Date().toISOString());
          this.emitDomainEvent('GATE_CHECK_SYNCED', entry, entry.createdBy, entry.deviceId, entry.gateId);
        } catch (syncError) {
          console.error(`Failed to sync gate check ${entry.id}:`, syncError);
          // Continue with other entries
        }
      }
    } catch (error) {
      console.error('Failed to sync unsynced entries:', error);
      throw error;
    }
  }

  /**
   * Parse QR code data
   * Implement according to QR code format specification
   */
  private parseQRCodeData(qrCodeData: string): any | null {
    try {
      // Example implementation - adjust according to actual QR format
      const data = JSON.parse(qrCodeData);
      
      if (data.nomorDO && data.nomorPolisi && data.supirNama) {
        return data;
      }
      
      return null;
    } catch (error) {
      // Try other parsing methods if JSON fails
      console.warn('Failed to parse QR code as JSON, trying other formats');
      return null;
    }
  }

  /**
   * Emit domain event
   */
  private emitDomainEvent(
    type: GateCheckDomainEvent['type'],
    payload: GateCheckEntity,
    userId: string,
    deviceId: string,
    gateId: string
  ): void {
    const event: GateCheckDomainEvent = {
      type,
      payload,
      timestamp: new Date().toISOString(),
      userId,
      deviceId,
      gateId
    };

    this.eventEmitter.emit('gatecheck:domain-event', event);
  }
}