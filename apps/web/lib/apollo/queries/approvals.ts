import { gql } from '@apollo/client';

// Get pending approvals query
export const GET_PENDING_APPROVALS = gql`
  query GetPendingApprovals($filters: ApprovalFilters) {
    pendingApprovals(filters: $filters) {
      data {
        id
        type
        status
        priority
        title
        description
        submittedBy {
          id
          username
          nama
          role
        }
        assignedTo {
          id
          username
          nama
          role
        }
        metadata
        attachments {
          id
          filename
          url
          type
          size
        }
        deadline
        submittedAt
        updatedAt
        company {
          id
          nama
        }
        estate {
          id
          nama
          lokasi
        }
        division {
          id
          nama
          kode
        }
      }
      pagination {
        page
        limit
        total
        pages
      }
    }
  }
`;

// Get approval statistics query
export const GET_APPROVAL_STATISTICS = gql`
  query GetApprovalStatistics {
    approvalStatistics {
      total {
        pending
        approved
        rejected
        expired
      }
      byType {
        type
        pending
        approved
        rejected
        total
      }
      byPriority {
        priority
        count
        percentage
      }
      performance {
        averageResponseTime
        averageApprovalTime
        overdueCount
        todayProcessed
        weekProcessed
        monthProcessed
      }
      trends {
        date
        submitted
        approved
        rejected
        pending
      }
    }
  }
`;

// Get approval details query
export const GET_APPROVAL_DETAILS = gql`
  query GetApprovalDetails($id: ID!) {
    approval(id: $id) {
      id
      type
      status
      priority
      title
      description
      submittedBy {
        id
        username
        nama
        role
        email
      }
      assignedTo {
        id
        username
        nama
        role
        email
      }
      metadata
      attachments {
        id
        filename
        url
        type
        size
        uploadedAt
        uploadedBy {
          id
          username
          nama
        }
      }
      history {
        id
        action
        status
        comment
        performedBy {
          id
          username
          nama
          role
        }
        performedAt
      }
      comments {
        id
        comment
        createdBy {
          id
          username
          nama
        }
        createdAt
        isInternal
      }
      deadline
      submittedAt
      processedAt
      updatedAt
      company {
        id
        nama
      }
      estate {
        id
        nama
        lokasi
      }
      division {
        id
        nama
        kode
      }
    }
  }
`;

// Process approval mutation
export const PROCESS_APPROVAL = gql`
  mutation ProcessApproval($action: ApprovalAction!) {
    processApproval(action: $action) {
      id
      status
      processedAt
      processedBy {
        id
        username
        nama
      }
      comment
      nextApprover {
        id
        username
        nama
        role
      }
    }
  }
`;

// Bulk process approvals mutation
export const BULK_PROCESS_APPROVALS = gql`
  mutation BulkProcessApprovals($action: BulkApprovalAction!) {
    bulkProcessApprovals(action: $action) {
      successful {
        id
        status
        message
      }
      failed {
        id
        error
        message
      }
      summary {
        totalRequests
        successful
        failed
      }
    }
  }
`;

// Create approval request mutation
export const CREATE_APPROVAL_REQUEST = gql`
  mutation CreateApprovalRequest($request: CreateApprovalRequest!) {
    createApprovalRequest(request: $request) {
      id
      type
      status
      priority
      title
      description
      submittedBy {
        id
        username
        nama
      }
      assignedTo {
        id
        username
        nama
        role
      }
      deadline
      submittedAt
    }
  }
`;

// Get approval history query
export const GET_APPROVAL_HISTORY = gql`
  query GetApprovalHistory($filters: ApprovalHistoryFilters) {
    approvalHistory(filters: $filters) {
      data {
        id
        type
        status
        title
        description
        submittedBy {
          id
          username
          nama
        }
        processedBy {
          id
          username
          nama
        }
        submittedAt
        processedAt
        processingTime
        company {
          id
          nama
        }
        estate {
          id
          nama
        }
      }
      pagination {
        page
        limit
        total
        pages
      }
    }
  }
`;

// Add approval comment mutation
export const ADD_APPROVAL_COMMENT = gql`
  mutation AddApprovalComment($approvalId: ID!, $comment: String!, $isInternal: Boolean = false) {
    addApprovalComment(approvalId: $approvalId, comment: $comment, isInternal: $isInternal) {
      id
      comment
      createdBy {
        id
        username
        nama
      }
      createdAt
      isInternal
    }
  }
`;

// Delegate approval mutation
export const DELEGATE_APPROVAL = gql`
  mutation DelegateApproval($approvalId: ID!, $delegateToId: ID!, $reason: String) {
    delegateApproval(approvalId: $approvalId, delegateToId: $delegateToId, reason: $reason) {
      id
      assignedTo {
        id
        username
        nama
        role
      }
      delegatedBy {
        id
        username
        nama
      }
      delegationReason
      delegatedAt
    }
  }
`;

// Escalate approval mutation
export const ESCALATE_APPROVAL = gql`
  mutation EscalateApproval($approvalId: ID!, $reason: String!) {
    escalateApproval(approvalId: $approvalId, reason: $reason) {
      id
      priority
      assignedTo {
        id
        username
        nama
        role
      }
      escalatedBy {
        id
        username
        nama
      }
      escalationReason
      escalatedAt
    }
  }
`;

// Get approval workflow query
export const GET_APPROVAL_WORKFLOW = gql`
  query GetApprovalWorkflow($type: String!, $companyId: ID) {
    approvalWorkflow(type: $type, companyId: $companyId) {
      id
      type
      name
      description
      steps {
        id
        order
        name
        approverRole
        isParallel
        isOptional
        timeout
        escalationRules {
          afterHours
          escalateToRole
        }
      }
      isActive
      createdAt
      updatedAt
    }
  }
`;

// Update approval workflow mutation
export const UPDATE_APPROVAL_WORKFLOW = gql`
  mutation UpdateApprovalWorkflow($id: ID!, $workflow: ApprovalWorkflowInput!) {
    updateApprovalWorkflow(id: $id, workflow: $workflow) {
      id
      type
      name
      description
      steps {
        id
        order
        name
        approverRole
        isParallel
        isOptional
        timeout
        escalationRules {
          afterHours
          escalateToRole
        }
      }
      isActive
      updatedAt
    }
  }
`;

// Subscribe to approval updates
export const APPROVAL_UPDATES_SUBSCRIPTION = gql`
  subscription ApprovalUpdates($userId: ID) {
    approvalUpdates(userId: $userId) {
      id
      type
      status
      title
      assignedTo {
        id
        username
        nama
      }
      updatedAt
      changeType
      previousStatus
    }
  }
`;

// Type definitions
export interface ApprovalFilters {
  search?: string;
  type?: string;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  assignedToMe?: boolean;
  submittedByMe?: boolean;
  companyId?: string;
  estateId?: string;
  divisionId?: string;
  startDate?: string;
  endDate?: string;
  overdue?: boolean;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ApprovalHistoryFilters {
  userId?: string;
  type?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface ApprovalAction {
  approvalId: string;
  action: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES';
  comment?: string;
  attachments?: string[];
}

export interface BulkApprovalAction {
  approvalIds: string[];
  action: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES';
  comment?: string;
  reason?: string;
}

export interface CreateApprovalRequest {
  type: string;
  title: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  assignedToId?: string;
  metadata?: Record<string, any>;
  attachments?: string[];
  deadline?: string;
  companyId?: string;
  estateId?: string;
  divisionId?: string;
}

export interface ApprovalWorkflowInput {
  name: string;
  description?: string;
  steps: Array<{
    order: number;
    name: string;
    approverRole: string;
    isParallel?: boolean;
    isOptional?: boolean;
    timeout?: number;
    escalationRules?: {
      afterHours: number;
      escalateToRole: string;
    };
  }>;
  isActive?: boolean;
}

export interface Approval {
  id: string;
  type: string;
  status: string;
  priority: string;
  title: string;
  description: string;
  submittedBy: {
    id: string;
    username: string;
    nama: string;
    role: string;
    email?: string;
  };
  assignedTo: {
    id: string;
    username: string;
    nama: string;
    role: string;
    email?: string;
  };
  metadata: Record<string, any>;
  attachments: Array<{
    id: string;
    filename: string;
    url: string;
    type: string;
    size: number;
    uploadedAt?: string;
    uploadedBy?: {
      id: string;
      username: string;
      nama: string;
    };
  }>;
  history?: Array<{
    id: string;
    action: string;
    status: string;
    comment?: string;
    performedBy: {
      id: string;
      username: string;
      nama: string;
      role: string;
    };
    performedAt: string;
  }>;
  comments?: Array<{
    id: string;
    comment: string;
    createdBy: {
      id: string;
      username: string;
      nama: string;
    };
    createdAt: string;
    isInternal: boolean;
  }>;
  deadline?: string;
  submittedAt: string;
  processedAt?: string;
  updatedAt: string;
  company?: {
    id: string;
    nama: string;
  };
  estate?: {
    id: string;
    nama: string;
    lokasi: string;
  };
  division?: {
    id: string;
    nama: string;
    kode: string;
  };
}