import { useSubscription } from '@apollo/client/react';
import { useEffect } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { APPROVAL_UPDATES_SUBSCRIPTION } from '@/lib/apollo/queries/approvals';
import { HIERARCHY_CHANGES_SUBSCRIPTION } from '@/lib/apollo/queries/hierarchy';
import {
  HARVEST_RECORD_CREATED,
  HARVEST_RECORD_APPROVED,
  HARVEST_RECORD_REJECTED,
  type HarvestRecord
} from '@/lib/apollo/queries/harvest';

export interface UseGraphQLSubscriptionsOptions {
  userId?: string;
  onApprovalUpdate?: (approval: any) => void;
  onHierarchyChange?: (change: any) => void;
}

/**
 * Hook to handle GraphQL subscriptions for real-time updates
 */
export function useGraphQLSubscriptions({
  userId,
  onApprovalUpdate,
  onHierarchyChange,
}: UseGraphQLSubscriptionsOptions = {}) {

  // Subscribe to approval updates
  const { data: approvalData, error: approvalError } = useSubscription<any>(
    APPROVAL_UPDATES_SUBSCRIPTION,
    {
      variables: { userId },
      skip: !userId || !onApprovalUpdate,
      onData: ({ data }) => {
        if (data.data?.approvalUpdates && onApprovalUpdate) {
          onApprovalUpdate(data.data.approvalUpdates);
        }
      },
      onError: (error) => {
        console.error('Approval subscription error:', error);
      }
    }
  );

  // Subscribe to hierarchy changes
  const { data: hierarchyData, error: hierarchyError } = useSubscription<any>(
    HIERARCHY_CHANGES_SUBSCRIPTION,
    {
      variables: { nodeId: null, includeChildren: false },
      skip: !onHierarchyChange,
      onData: ({ data }) => {
        if (data.data?.hierarchyChanges && onHierarchyChange) {
          onHierarchyChange(data.data.hierarchyChanges);
        }
      },
      onError: (error) => {
        console.error('Hierarchy subscription error:', error);
      }
    }
  );

  // Handle subscription errors
  useEffect(() => {
    if (approvalError) {
      console.error('GraphQL Approval subscription error:', approvalError);
    }
  }, [approvalError]);

  useEffect(() => {
    if (hierarchyError) {
      console.error('GraphQL Hierarchy subscription error:', hierarchyError);
    }
  }, [hierarchyError]);

  return {
    approvalData,
    hierarchyData,
    errors: {
      approval: approvalError,
      hierarchy: hierarchyError,
    },
    isConnected: !approvalError && !hierarchyError,
  };
}

/**
 * Hook specifically for approval updates subscription
 */
export function useApprovalUpdates(userId?: string) {
  const { data, error, loading } = useSubscription<any>(
    APPROVAL_UPDATES_SUBSCRIPTION,
    {
      variables: { userId },
      skip: !userId,
      errorPolicy: 'all',
    }
  );

  return {
    approvalUpdate: data?.approvalUpdates,
    loading,
    error,
  };
}

/**
 * Hook specifically for hierarchy changes subscription
 */
export function useHierarchyChanges(nodeId?: string, includeChildren = false) {
  const { data, error, loading } = useSubscription<any>(
    HIERARCHY_CHANGES_SUBSCRIPTION,
    {
      variables: { nodeId, includeChildren },
      errorPolicy: 'all',
    }
  );

  return {
    hierarchyChange: data?.hierarchyChanges,
    loading,
    error,
  };
}

export interface UseHarvestSubscriptionsOptions {
  onCreated?: (record: HarvestRecord) => void;
  onApproved?: (record: HarvestRecord) => void;
  onRejected?: (record: HarvestRecord) => void;
}

const HARVEST_SUBSCRIPTION_ALLOWED_ROLES = new Set([
  'MANDOR',
  'ASISTEN',
  'MANAGER',
  'AREA_MANAGER',
  'COMPANY_ADMIN',
  'SUPER_ADMIN',
]);

/**
 * Hook specifically for harvest record subscriptions
 */
export function useHarvestSubscriptions({
  onCreated,
  onApproved,
  onRejected
}: UseHarvestSubscriptionsOptions = {}) {
  const { user, isAuthenticated } = useAuth();

  const canSubscribeHarvestRecords = Boolean(
    isAuthenticated &&
    user?.role &&
    HARVEST_SUBSCRIPTION_ALLOWED_ROLES.has(user.role)
  );

  useSubscription<any>(HARVEST_RECORD_CREATED, {
    skip: !canSubscribeHarvestRecords || !onCreated,
    onData: ({ data }) => {
      if (data.data?.harvestRecordCreated && onCreated) {
        onCreated(data.data.harvestRecordCreated);
      }
    }
  });

  useSubscription<any>(HARVEST_RECORD_APPROVED, {
    skip: !canSubscribeHarvestRecords || !onApproved,
    onData: ({ data }) => {
      if (data.data?.harvestRecordApproved && onApproved) {
        onApproved(data.data.harvestRecordApproved);
      }
    }
  });

  useSubscription<any>(HARVEST_RECORD_REJECTED, {
    skip: !canSubscribeHarvestRecords || !onRejected,
    onData: ({ data }) => {
      if (data.data?.harvestRecordRejected && onRejected) {
        onRejected(data.data.harvestRecordRejected);
      }
    }
  });
}

export default useGraphQLSubscriptions;
