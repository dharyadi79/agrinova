export interface Approval {
  id: string;
  panenId: string;
  asistenId: string;
  status: 'APPROVED' | 'REJECTED';
  catatan?: string;
  approvedAt: string;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
  syncPending: boolean;
}

export interface CreateApprovalRequest {
  panenId: string;
  status: 'APPROVED' | 'REJECTED';
  catatan?: string;
}

export const ApprovalStatus = {
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED'
} as const;