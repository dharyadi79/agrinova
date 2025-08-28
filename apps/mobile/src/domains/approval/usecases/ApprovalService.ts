/**
 * Domain Use Cases: Approval Service
 * Contains the business logic for approval workflow operations
 */

import { 
  ApprovalEntity, 
  ApprovalCreateRequest, 
  ApprovalActionRequest, 
  ApprovalUpdateRequest, 
  ApprovalSummary, 
  ApprovalMetrics, 
  ApprovalDomainEvent,
  ApprovalEntityValidator,
  ApprovalWorkflow
} from '../entities/ApprovalEntity';
import { ApprovalRepository, ApprovalFilters, ApprovalDashboardData } from '../repositories/ApprovalRepository';
import { NetworkStatusService } from '../../../services/network/networkStatusService';
import { EventEmitter } from '../../../utils/EventEmitter';

export class ApprovalService {
  constructor(
    private approvalRepository: ApprovalRepository,
    private eventEmitter: EventEmitter
  ) {}

  /**
   * Create new approval request
   * Handles both online and offline scenarios
   */
  async createApprovalRequest(request: ApprovalCreateRequest, requestedBy: string, deviceId: string): Promise<ApprovalEntity> {
    try {
      // Validate the request
      const validationErrors = ApprovalEntityValidator.validate(request);
      if (validationErrors.length > 0) {
        throw new Error(`Validation failed: ${validationErrors.join(', ')}`);
      }

      // Check if entity already has pending approvals
      const existingApprovals = await this.approvalRepository.findByEntity(request.entityType, request.entityId);
      const pendingApproval = existingApprovals.find(a => ['PENDING', 'IN_PROGRESS'].includes(a.status));
      
      if (pendingApproval) {
        throw new Error(`Entity ${request.entityId} already has a pending approval request`);
      }

      // Get workflow template
      const workflowTemplate = await this.approvalRepository.findWorkflowTemplate(request.entityType, request.companyId);
      if (workflowTemplate && !request.requiredApprovers) {
        request.requiredApprovers = workflowTemplate.steps[0].requiredApprovers;
      }

      // Create the approval request
      let approvalEntity: ApprovalEntity;
      
      if (await NetworkStatusService.isOnline()) {
        approvalEntity = await this.approvalRepository.create(request, requestedBy, deviceId);
      } else {
        approvalEntity = await this.approvalRepository.createOffline(request, requestedBy, deviceId);
      }

      // Send notification to approvers
      await this.scheduleApprovalNotifications(approvalEntity);

      this.emitDomainEvent('APPROVAL_REQUESTED', approvalEntity, requestedBy, deviceId);

      return approvalEntity;
    } catch (error) {
      console.error('Failed to create approval request:', error);
      throw error;
    }
  }

  /**
   * Approve an approval request
   * Can only be done by assigned approver
   */
  async approveRequest(approvalId: string, approvedBy: string, comment?: string): Promise<ApprovalEntity> {
    try {
      const existingApproval = await this.approvalRepository.findById(approvalId);
      if (!existingApproval) {
        throw new Error('Approval request not found');
      }

      // Validate approver permissions
      if (!this.canUserApprove(existingApproval, approvedBy)) {
        throw new Error('User is not authorized to approve this request');
      }

      if (!['PENDING', 'IN_PROGRESS'].includes(existingApproval.status)) {
        throw new Error('Only pending or in-progress approvals can be approved');
      }

      const approvalAction: ApprovalActionRequest = {
        id: approvalId,
        action: 'APPROVE',
        performedBy: approvedBy,
        comment
      };

      // Validate the action
      const actionErrors = ApprovalEntityValidator.validateAction(approvalAction);
      if (actionErrors.length > 0) {
        throw new Error(`Action validation failed: ${actionErrors.join(', ')}`);
      }

      let approvedEntity: ApprovalEntity;

      if (await NetworkStatusService.isOnline()) {
        approvedEntity = await this.approvalRepository.approve(approvalAction);
      } else {
        approvedEntity = await this.approvalRepository.approveOffline(approvalAction);
      }

      // Check if workflow should advance to next step
      const nextApprover = await this.approvalRepository.getNextApproverInWorkflow(approvalId);
      if (nextApprover) {
        // Multi-step workflow - advance to next step
        await this.advanceWorkflowStep(approvalId, nextApprover);
      } else {
        // Final approval - notify requester and complete workflow
        await this.notifyApprovalCompleted(approvedEntity);
      }

      this.emitDomainEvent('APPROVAL_APPROVED', approvedEntity, approvedBy, approvedEntity.deviceId);

      return approvedEntity;
    } catch (error) {
      console.error('Failed to approve request:', error);
      throw error;
    }
  }

  /**
   * Reject an approval request
   * Can only be done by assigned approver
   */
  async rejectRequest(approvalId: string, rejectedBy: string, rejectionReason: string, comment?: string): Promise<ApprovalEntity> {
    try {
      if (!rejectionReason?.trim()) {
        throw new Error('Rejection reason is required');
      }

      const existingApproval = await this.approvalRepository.findById(approvalId);
      if (!existingApproval) {
        throw new Error('Approval request not found');
      }

      // Validate approver permissions
      if (!this.canUserApprove(existingApproval, rejectedBy)) {
        throw new Error('User is not authorized to reject this request');
      }

      if (!['PENDING', 'IN_PROGRESS'].includes(existingApproval.status)) {
        throw new Error('Only pending or in-progress approvals can be rejected');
      }

      const rejectAction: ApprovalActionRequest = {
        id: approvalId,
        action: 'REJECT',
        performedBy: rejectedBy,
        rejectionReason,
        comment
      };

      // Validate the action
      const actionErrors = ApprovalEntityValidator.validateAction(rejectAction);
      if (actionErrors.length > 0) {
        throw new Error(`Action validation failed: ${actionErrors.join(', ')}`);
      }

      let rejectedEntity: ApprovalEntity;

      if (await NetworkStatusService.isOnline()) {
        rejectedEntity = await this.approvalRepository.reject(rejectAction);
      } else {
        rejectedEntity = await this.approvalRepository.rejectOffline(rejectAction);
      }

      // Notify requester of rejection
      await this.notifyApprovalRejected(rejectedEntity);

      this.emitDomainEvent('APPROVAL_REJECTED', rejectedEntity, rejectedBy, rejectedEntity.deviceId);

      return rejectedEntity;
    } catch (error) {
      console.error('Failed to reject request:', error);
      throw error;
    }
  }

  /**
   * Reassign approval request to another approver
   * Can be done by current approver or authorized user
   */
  async reassignApproval(approvalId: string, reassignedBy: string, reassignTo: string, comment?: string): Promise<ApprovalEntity> {
    try {
      if (!reassignTo?.trim()) {
        throw new Error('Reassign target is required');
      }

      const existingApproval = await this.approvalRepository.findById(approvalId);
      if (!existingApproval) {
        throw new Error('Approval request not found');
      }

      if (!['PENDING', 'IN_PROGRESS'].includes(existingApproval.status)) {
        throw new Error('Only pending or in-progress approvals can be reassigned');
      }

      const reassignAction: ApprovalActionRequest = {
        id: approvalId,
        action: 'REASSIGN',
        performedBy: reassignedBy,
        reassignTo,
        comment
      };

      // Validate the action
      const actionErrors = ApprovalEntityValidator.validateAction(reassignAction);
      if (actionErrors.length > 0) {
        throw new Error(`Action validation failed: ${actionErrors.join(', ')}`);
      }

      const reassignedEntity = await this.approvalRepository.reassign(reassignAction);

      // Notify new approver
      await this.notifyNewApprover(reassignedEntity, reassignTo);

      this.emitDomainEvent('APPROVAL_REASSIGNED', reassignedEntity, reassignedBy, reassignedEntity.deviceId);

      return reassignedEntity;
    } catch (error) {
      console.error('Failed to reassign approval:', error);
      throw error;
    }
  }

  /**
   * Cancel approval request
   * Can only be done by requester or authorized user
   */
  async cancelApproval(approvalId: string, cancelledBy: string, comment?: string): Promise<ApprovalEntity> {
    try {
      const existingApproval = await this.approvalRepository.findById(approvalId);
      if (!existingApproval) {
        throw new Error('Approval request not found');
      }

      // Check permissions - only requester or admin can cancel
      if (existingApproval.requestedBy !== cancelledBy && !this.isAdminUser(cancelledBy)) {
        throw new Error('Only the requester or admin can cancel approval requests');
      }

      if (!['PENDING', 'IN_PROGRESS'].includes(existingApproval.status)) {
        throw new Error('Only pending or in-progress approvals can be cancelled');
      }

      const cancelAction: ApprovalActionRequest = {
        id: approvalId,
        action: 'CANCEL',
        performedBy: cancelledBy,
        comment
      };

      const cancelledEntity = await this.approvalRepository.cancel(cancelAction);

      // Notify approvers that request was cancelled
      await this.notifyApprovalCancelled(cancelledEntity);

      this.emitDomainEvent('APPROVAL_CANCELLED', cancelledEntity, cancelledBy, cancelledEntity.deviceId);

      return cancelledEntity;
    } catch (error) {
      console.error('Failed to cancel approval:', error);
      throw error;
    }
  }

  /**
   * Get pending approvals for a user
   * Returns all approvals waiting for user's action
   */
  async getPendingApprovalsForUser(userId: string, filters?: ApprovalFilters): Promise<ApprovalEntity[]> {
    try {
      return await this.approvalRepository.findPendingForUser(userId, filters);
    } catch (error) {
      console.error('Failed to get pending approvals:', error);
      throw error;
    }
  }

  /**
   * Get approval dashboard data for a user
   * Returns summary information for dashboard display
   */
  async getApprovalDashboard(userId: string, filters?: ApprovalFilters): Promise<ApprovalDashboardData> {
    try {
      // Get pending approvals
      const pendingApprovals = await this.approvalRepository.findPendingForUser(userId, filters);
      
      // Get overdue approvals
      const overdueApprovals = await this.approvalRepository.findOverdueApprovals({
        ...filters,
        currentApprover: userId
      });

      // Get escalated approvals
      const escalatedApprovals = await this.approvalRepository.findEscalatedApprovals({
        ...filters,
        currentApprover: userId
      });

      // Get recent activity
      const recentActivity = await this.getRecentApprovalActivity(userId, 10);

      // Get upcoming deadlines
      const upcomingDeadlines = await this.getUpcomingDeadlines(userId, 5);

      // Get approval trends
      const trends = await this.getApprovalTrends(userId, 30);

      return {
        pendingCount: pendingApprovals.length,
        overdueCount: overdueApprovals.length,
        escalatedCount: escalatedApprovals.length,
        recentActivity,
        upcomingDeadlines,
        approvalTrends: trends
      };
    } catch (error) {
      console.error('Failed to get approval dashboard:', error);
      throw error;
    }
  }

  /**
   * Process escalation queue
   * Called periodically to handle escalations
   */
  async processEscalations(): Promise<void> {
    try {
      const approvalsReadyForEscalation = await this.approvalRepository.findApprovalsReadyForEscalation();

      for (const approval of approvalsReadyForEscalation) {
        try {
          // Find appropriate escalation rule
          const escalationRule = this.findApplicableEscalationRule(approval);
          
          if (escalationRule) {
            // Escalate the approval
            await this.approvalRepository.escalateApproval(
              approval.id,
              approval.escalationLevel + 1,
              'SYSTEM'
            );

            // Notify escalation recipients
            await this.notifyEscalation(approval, escalationRule);

            this.emitDomainEvent('APPROVAL_ESCALATED', approval, 'SYSTEM', 'SYSTEM');
          }
        } catch (escalationError) {
          console.error(`Failed to escalate approval ${approval.id}:`, escalationError);
        }
      }
    } catch (error) {
      console.error('Failed to process escalations:', error);
      throw error;
    }
  }

  /**
   * Get approval metrics for analytics
   */
  async getApprovalMetrics(filters?: ApprovalFilters): Promise<ApprovalMetrics> {
    try {
      return await this.approvalRepository.getMetrics(filters);
    } catch (error) {
      console.error('Failed to get approval metrics:', error);
      throw error;
    }
  }

  /**
   * Sync unsynced approval entries
   */
  async syncUnsyncedEntries(): Promise<void> {
    try {
      const unsyncedEntries = await this.approvalRepository.findUnsyncedEntries();
      
      for (const entry of unsyncedEntries) {
        try {
          await this.approvalRepository.markAsSynced(entry.id, new Date().toISOString());
          this.emitDomainEvent('APPROVAL_SYNCED', entry, entry.requestedBy, entry.deviceId);
        } catch (syncError) {
          console.error(`Failed to sync approval ${entry.id}:`, syncError);
        }
      }
    } catch (error) {
      console.error('Failed to sync unsynced entries:', error);
      throw error;
    }
  }

  // Private helper methods

  private canUserApprove(approval: ApprovalEntity, userId: string): boolean {
    return approval.requiredApprovers.includes(userId) || 
           approval.currentApprover === userId ||
           this.isAdminUser(userId);
  }

  private isAdminUser(userId: string): boolean {
    // Implement admin check logic
    // This would typically check user roles/permissions
    return false; // Placeholder
  }

  private async advanceWorkflowStep(approvalId: string, nextApprover: string): Promise<void> {
    // Implement workflow advancement logic
    const updateRequest: ApprovalUpdateRequest = {
      id: approvalId,
      version: 1, // This should be properly managed
      currentApprover: nextApprover
    };
    
    await this.approvalRepository.update(updateRequest, 'SYSTEM');
  }

  private findApplicableEscalationRule(approval: ApprovalEntity): any | null {
    const now = new Date();
    const requestedAt = new Date(approval.requestedAt);
    const hoursSinceRequest = (now.getTime() - requestedAt.getTime()) / (1000 * 60 * 60);

    return approval.escalationRules.find(rule => 
      rule.level === approval.escalationLevel + 1 && 
      hoursSinceRequest >= rule.triggerAfterHours
    );
  }

  private async scheduleApprovalNotifications(approval: ApprovalEntity): Promise<void> {
    // Implement notification scheduling
    console.log(`Scheduling notifications for approval ${approval.id}`);
  }

  private async notifyApprovalCompleted(approval: ApprovalEntity): Promise<void> {
    // Implement completion notification
    console.log(`Notifying completion of approval ${approval.id}`);
  }

  private async notifyApprovalRejected(approval: ApprovalEntity): Promise<void> {
    // Implement rejection notification
    console.log(`Notifying rejection of approval ${approval.id}`);
  }

  private async notifyNewApprover(approval: ApprovalEntity, newApproverId: string): Promise<void> {
    // Implement reassignment notification
    console.log(`Notifying new approver ${newApproverId} for approval ${approval.id}`);
  }

  private async notifyApprovalCancelled(approval: ApprovalEntity): Promise<void> {
    // Implement cancellation notification
    console.log(`Notifying cancellation of approval ${approval.id}`);
  }

  private async notifyEscalation(approval: ApprovalEntity, escalationRule: any): Promise<void> {
    // Implement escalation notification
    console.log(`Notifying escalation of approval ${approval.id} to level ${escalationRule.level}`);
  }

  private async getRecentApprovalActivity(userId: string, limit: number): Promise<any[]> {
    // Implement recent activity retrieval
    return []; // Placeholder
  }

  private async getUpcomingDeadlines(userId: string, limit: number): Promise<any[]> {
    // Implement upcoming deadlines retrieval
    return []; // Placeholder
  }

  private async getApprovalTrends(userId: string, days: number): Promise<any[]> {
    // Implement trends analysis
    return []; // Placeholder
  }

  private emitDomainEvent(
    type: ApprovalDomainEvent['type'],
    payload: ApprovalEntity,
    userId: string,
    deviceId: string
  ): void {
    const event: ApprovalDomainEvent = {
      type,
      payload,
      timestamp: new Date().toISOString(),
      userId,
      deviceId
    };

    this.eventEmitter.emit('approval:domain-event', event);
  }
}