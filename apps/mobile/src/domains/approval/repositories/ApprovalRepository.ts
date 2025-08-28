/**
 * Domain Repository: Approval Repository Interface
 * Defines the contract for approval workflow data access operations
 */

import { ApprovalEntity, ApprovalCreateRequest, ApprovalActionRequest, ApprovalUpdateRequest, ApprovalSummary, ApprovalMetrics, ApprovalWorkflow } from '../entities/ApprovalEntity';

export interface ApprovalRepository {
  // Basic CRUD Operations
  create(approval: ApprovalCreateRequest, requestedBy: string, deviceId: string): Promise<ApprovalEntity>;
  findById(id: string): Promise<ApprovalEntity | null>;
  findAll(filters?: ApprovalFilters): Promise<ApprovalEntity[]>;
  update(approval: ApprovalUpdateRequest, userId: string): Promise<ApprovalEntity>;
  delete(id: string): Promise<void>;

  // Action Operations
  approve(action: ApprovalActionRequest): Promise<ApprovalEntity>;
  reject(action: ApprovalActionRequest): Promise<ApprovalEntity>;
  reassign(action: ApprovalActionRequest): Promise<ApprovalEntity>;
  cancel(action: ApprovalActionRequest): Promise<ApprovalEntity>;

  // Query Operations
  findByApprover(approverId: string, filters?: ApprovalFilters): Promise<ApprovalEntity[]>;
  findByRequester(requesterId: string, filters?: ApprovalFilters): Promise<ApprovalEntity[]>;
  findByStatus(status: ApprovalEntity['status'], filters?: ApprovalFilters): Promise<ApprovalEntity[]>;
  findByEntityType(entityType: ApprovalEntity['entityType'], filters?: ApprovalFilters): Promise<ApprovalEntity[]>;
  findByEntity(entityType: string, entityId: string): Promise<ApprovalEntity[]>;
  findPendingForUser(userId: string, filters?: ApprovalFilters): Promise<ApprovalEntity[]>;
  findOverdueApprovals(filters?: ApprovalFilters): Promise<ApprovalEntity[]>;
  findEscalatedApprovals(filters?: ApprovalFilters): Promise<ApprovalEntity[]>;

  // Workflow Operations
  findWorkflowTemplate(entityType: string, companyId: string): Promise<ApprovalWorkflow | null>;
  saveWorkflowTemplate(entityType: string, companyId: string, workflow: ApprovalWorkflow): Promise<void>;
  getNextApproverInWorkflow(approvalId: string): Promise<string | null>;
  advanceWorkflow(approvalId: string, currentStep: number): Promise<ApprovalEntity>;

  // Escalation Operations
  findApprovalsReadyForEscalation(): Promise<ApprovalEntity[]>;
  escalateApproval(approvalId: string, escalationLevel: number, escalatedBy: string): Promise<ApprovalEntity>;
  findEscalationRules(companyId: string, entityType: string): Promise<any[]>;

  // Notification Operations
  recordNotificationSent(approvalId: string, notificationRecord: any): Promise<void>;
  findPendingNotifications(): Promise<Array<{ approvalId: string; notificationType: string; recipientId: string }>>;
  markNotificationSent(approvalId: string, notificationId: string): Promise<void>;

  // Analytics Operations
  getSummary(filters?: ApprovalFilters): Promise<ApprovalSummary>;
  getMetrics(filters?: ApprovalFilters): Promise<ApprovalMetrics>;
  getApprovalTimeAnalysis(filters?: ApprovalFilters): Promise<Array<{ approverId: string; avgHours: number; count: number }>>;
  getBottleneckAnalysis(filters?: ApprovalFilters): Promise<Array<{ step: string; avgHours: number; count: number }>>;

  // Sync Operations
  findUnsyncedEntries(): Promise<ApprovalEntity[]>;
  markAsSynced(id: string, syncedAt: string): Promise<void>;
  findConflictedEntries(): Promise<ApprovalEntity[]>;
  resolveConflict(id: string, resolvedEntity: ApprovalEntity): Promise<void>;

  // Offline-specific Operations
  createOffline(approval: ApprovalCreateRequest, requestedBy: string, deviceId: string): Promise<ApprovalEntity>;
  approveOffline(action: ApprovalActionRequest): Promise<ApprovalEntity>;
  rejectOffline(action: ApprovalActionRequest): Promise<ApprovalEntity>;
  findPendingOfflineActions(): Promise<OfflineApprovalAction[]>;

  // Audit and History
  getApprovalHistory(approvalId: string): Promise<any[]>;
  getApprovalAuditTrail(approvalId: string): Promise<any[]>;
  getUserApprovalHistory(userId: string, filters?: ApprovalFilters): Promise<any[]>;

  // Bulk Operations
  bulkApprove(approvalIds: string[], approvedBy: string, comment?: string): Promise<ApprovalEntity[]>;
  bulkReject(approvalIds: string[], rejectedBy: string, rejectionReason: string): Promise<ApprovalEntity[]>;
  bulkReassign(approvalIds: string[], reassignedBy: string, reassignTo: string): Promise<ApprovalEntity[]>;
}

export interface ApprovalFilters {
  companyId?: string;
  estateId?: string;
  divisiId?: string;
  blokId?: string;
  entityType?: 'PANEN' | 'GATECHECK' | 'REPORT' | 'ADJUSTMENT';
  entityId?: string;
  status?: ApprovalEntity['status'];
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  requestedBy?: string;
  currentApprover?: string;
  approvedBy?: string;
  rejectedBy?: string;
  workflowType?: 'SINGLE_STEP' | 'MULTI_STEP' | 'HIERARCHICAL';
  escalationLevel?: number;
  startDate?: string;
  endDate?: string;
  deadlineBefore?: string;
  deadlineAfter?: string;
  isOverdue?: boolean;
  isEscalated?: boolean;
  hasDeadline?: boolean;
  limit?: number;
  offset?: number;
  sortBy?: 'requestedAt' | 'deadline' | 'priority' | 'updatedAt';
  sortOrder?: 'ASC' | 'DESC';
  includeHistory?: boolean;
  includeNotifications?: boolean;
}

export interface OfflineApprovalAction {
  id: string;
  type: 'CREATE' | 'APPROVE' | 'REJECT' | 'REASSIGN' | 'CANCEL' | 'ESCALATE';
  approvalId: string;
  payload: any;
  createdAt: string;
  userId: string;
  deviceId: string;
  retryCount: number;
  lastError?: string;
}

export interface ApprovalDashboardData {
  pendingCount: number;
  overdueCount: number;
  escalatedCount: number;
  recentActivity: Array<{
    approvalId: string;
    entityType: string;
    entityId: string;
    action: string;
    performedBy: string;
    performedAt: string;
  }>;
  upcomingDeadlines: Array<{
    approvalId: string;
    entityType: string;
    deadline: string;
    priority: string;
  }>;
  approvalTrends: Array<{
    date: string;
    requested: number;
    approved: number;
    rejected: number;
  }>;
}

export interface ApprovalNotificationData {
  approvalId: string;
  entityType: string;
  entityId: string;
  priority: string;
  requestedBy: string;
  requestedAt: string;
  deadline?: string;
  currentApprover: string;
  notificationType: 'REQUEST' | 'REMINDER' | 'ESCALATION' | 'DEADLINE_WARNING';
  escalationLevel?: number;
}

export interface ApprovalRepositoryImpl extends ApprovalRepository {
  // Additional implementation-specific methods
  initializeDatabase(): Promise<void>;
  closeDatabase(): Promise<void>;
  runMigrations(): Promise<void>;
  clearCache(): Promise<void>;
  optimizeQueries(): Promise<void>;
  
  // Real-time Operations
  subscribeToApprovalUpdates(userId: string, callback: (approval: ApprovalEntity) => void): () => void;
  notifyApprovalUpdate(approvalId: string, updateType: string): Promise<void>;
  
  // Batch Processing
  processEscalationQueue(): Promise<void>;
  processNotificationQueue(): Promise<void>;
  processDeadlineWarnings(): Promise<void>;
  cleanupExpiredApprovals(): Promise<void>;
  
  // Performance Monitoring
  getRepositoryStats(): Promise<{
    totalApprovals: number;
    avgQueryTime: number;
    cacheHitRate: number;
    activeConnections: number;
  }>;
}