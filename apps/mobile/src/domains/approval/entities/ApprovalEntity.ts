/**
 * Domain Entity: Approval Workflow
 * Represents approval workflows for various entities (Panen, GateCheck, etc.)
 */

export interface ApprovalEntity {
  id: string;
  
  // Approval Target
  entityType: 'PANEN' | 'GATECHECK' | 'REPORT' | 'ADJUSTMENT';
  entityId: string; // ID of the entity being approved
  entityData?: any; // Snapshot of entity data at time of approval request
  
  // Workflow Information
  workflowStep: string; // Current step in workflow
  workflowType: 'SINGLE_STEP' | 'MULTI_STEP' | 'HIERARCHICAL';
  requiredApprovers: string[]; // User IDs who need to approve
  currentApprover: string | null; // Current approver in sequence
  
  // Request Information
  requestedBy: string; // User ID who requested approval
  requestedAt: string; // ISO datetime string
  requestReason?: string; // Why approval is needed
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  
  // Approval Status
  status: 'PENDING' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
  approvedBy: string | null; // User ID who approved
  approvedAt: string | null; // ISO datetime string
  rejectedBy: string | null; // User ID who rejected
  rejectedAt: string | null; // ISO datetime string
  rejectionReason?: string;
  
  // Approval History
  approvalHistory: ApprovalHistoryEntry[];
  
  // Business Context
  companyId: string;
  estateId: string;
  divisiId?: string;
  blokId?: string;
  
  // Deadline and Escalation
  deadline?: string; // ISO datetime string
  escalationRules: EscalationRule[];
  escalationLevel: number; // 0 = normal, 1+ = escalated
  
  // Notification Settings
  notificationsSent: NotificationRecord[];
  remindersSent: number;
  
  // Sync Information
  isOnline: boolean;
  syncedAt: string | null;
  conflictResolved: boolean;
  
  // Metadata
  createdAt: string; // ISO datetime string
  updatedAt: string; // ISO datetime string
  deviceId: string;
  version: number;
}

export interface ApprovalHistoryEntry {
  id: string;
  action: 'REQUESTED' | 'ASSIGNED' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'ESCALATED' | 'REMINDED';
  performedBy: string; // User ID
  performedAt: string; // ISO datetime string
  comment?: string;
  metadata?: any; // Additional context data
}

export interface EscalationRule {
  level: number;
  triggerAfterHours: number; // Hours after request
  escalateTo: string[]; // User IDs to escalate to
  notificationMessage?: string;
  autoApprove?: boolean; // Auto-approve if escalation reaches this level
}

export interface NotificationRecord {
  type: 'APPROVAL_REQUEST' | 'APPROVAL_REMINDER' | 'APPROVAL_ESCALATION' | 'APPROVAL_APPROVED' | 'APPROVAL_REJECTED';
  sentTo: string; // User ID
  sentAt: string; // ISO datetime string
  channel: 'PUSH' | 'EMAIL' | 'SMS' | 'IN_APP';
  successful: boolean;
  error?: string;
}

export interface ApprovalCreateRequest {
  entityType: 'PANEN' | 'GATECHECK' | 'REPORT' | 'ADJUSTMENT';
  entityId: string;
  entityData?: any;
  workflowType: 'SINGLE_STEP' | 'MULTI_STEP' | 'HIERARCHICAL';
  requiredApprovers: string[];
  requestReason?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  companyId: string;
  estateId: string;
  divisiId?: string;
  blokId?: string;
  deadline?: string;
  escalationRules?: EscalationRule[];
}

export interface ApprovalActionRequest {
  id: string;
  action: 'APPROVE' | 'REJECT' | 'REASSIGN' | 'CANCEL';
  performedBy: string;
  comment?: string;
  rejectionReason?: string;
  reassignTo?: string;
}

export interface ApprovalUpdateRequest {
  id: string;
  version: number;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  deadline?: string;
  requiredApprovers?: string[];
  currentApprover?: string;
}

// Value Objects for Approval domain
export interface ApprovalWorkflow {
  type: 'SINGLE_STEP' | 'MULTI_STEP' | 'HIERARCHICAL';
  steps: ApprovalWorkflowStep[];
  escalationRules: EscalationRule[];
}

export interface ApprovalWorkflowStep {
  stepNumber: number;
  stepName: string;
  requiredApprovers: string[];
  isParallel: boolean; // True if multiple approvers can act simultaneously
  minimumApprovals: number; // Minimum approvals needed to proceed
  autoAdvance: boolean; // Auto-advance to next step when conditions met
}

export interface ApprovalSummary {
  totalRequests: number;
  pendingRequests: number;
  approvedRequests: number;
  rejectedRequests: number;
  overdueRequests: number;
  avgApprovalTime: number; // In hours
  escalatedRequests: number;
  autoApprovedRequests: number;
}

export interface ApprovalMetrics {
  byPriority: {
    low: ApprovalSummary;
    medium: ApprovalSummary;
    high: ApprovalSummary;
    urgent: ApprovalSummary;
  };
  byEntityType: {
    panen: ApprovalSummary;
    gatecheck: ApprovalSummary;
    report: ApprovalSummary;
    adjustment: ApprovalSummary;
  };
  byApprover: Array<{
    approverId: string;
    approverName: string;
    summary: ApprovalSummary;
  }>;
  trends: {
    dailyRequests: Array<{
      date: string;
      count: number;
    }>;
    approvalTimes: Array<{
      date: string;
      avgHours: number;
    }>;
  };
}

// Domain Events
export interface ApprovalDomainEvent {
  type: 'APPROVAL_REQUESTED' | 'APPROVAL_APPROVED' | 'APPROVAL_REJECTED' | 'APPROVAL_ESCALATED' | 'APPROVAL_CANCELLED' | 'APPROVAL_EXPIRED' | 'APPROVAL_REASSIGNED';
  payload: ApprovalEntity;
  timestamp: string;
  userId: string;
  deviceId: string;
  metadata?: any;
}

export class ApprovalEntityValidator {
  static validate(approval: ApprovalCreateRequest): string[] {
    const errors: string[] = [];

    if (!approval.entityType || !['PANEN', 'GATECHECK', 'REPORT', 'ADJUSTMENT'].includes(approval.entityType)) {
      errors.push('Valid entity type is required');
    }

    if (!approval.entityId) {
      errors.push('Entity ID is required');
    }

    if (!approval.workflowType || !['SINGLE_STEP', 'MULTI_STEP', 'HIERARCHICAL'].includes(approval.workflowType)) {
      errors.push('Valid workflow type is required');
    }

    if (!approval.requiredApprovers || approval.requiredApprovers.length === 0) {
      errors.push('At least one required approver is needed');
    }

    if (!approval.priority || !['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(approval.priority)) {
      errors.push('Valid priority is required');
    }

    if (!approval.companyId || !approval.estateId) {
      errors.push('Company and Estate information is required');
    }

    // Validate deadline if provided
    if (approval.deadline) {
      const deadlineDate = new Date(approval.deadline);
      if (isNaN(deadlineDate.getTime()) || deadlineDate <= new Date()) {
        errors.push('Deadline must be a valid future date');
      }
    }

    // Validate escalation rules if provided
    if (approval.escalationRules) {
      for (const rule of approval.escalationRules) {
        if (rule.level < 1 || rule.triggerAfterHours <= 0) {
          errors.push('Invalid escalation rule: level must be >= 1 and trigger time > 0');
        }
        if (!rule.escalateTo || rule.escalateTo.length === 0) {
          errors.push('Escalation rule must specify who to escalate to');
        }
      }
    }

    return errors;
  }

  static validateAction(action: ApprovalActionRequest): string[] {
    const errors: string[] = [];

    if (!action.id) {
      errors.push('Approval ID is required');
    }

    if (!action.action || !['APPROVE', 'REJECT', 'REASSIGN', 'CANCEL'].includes(action.action)) {
      errors.push('Valid action is required');
    }

    if (!action.performedBy) {
      errors.push('Performer ID is required');
    }

    if (action.action === 'REJECT' && !action.rejectionReason?.trim()) {
      errors.push('Rejection reason is required when rejecting');
    }

    if (action.action === 'REASSIGN' && !action.reassignTo) {
      errors.push('Reassign target is required when reassigning');
    }

    return errors;
  }

  static validateUpdate(update: ApprovalUpdateRequest): string[] {
    const errors: string[] = [];

    if (!update.id) {
      errors.push('Approval ID is required');
    }

    if (typeof update.version !== 'number') {
      errors.push('Version is required for update');
    }

    if (update.priority && !['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(update.priority)) {
      errors.push('Invalid priority value');
    }

    if (update.deadline) {
      const deadlineDate = new Date(update.deadline);
      if (isNaN(deadlineDate.getTime()) || deadlineDate <= new Date()) {
        errors.push('Deadline must be a valid future date');
      }
    }

    if (update.requiredApprovers && update.requiredApprovers.length === 0) {
      errors.push('At least one required approver is needed');
    }

    return errors;
  }
}