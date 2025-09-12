import { useSubscription } from '@apollo/client';
import { useCallback, useEffect } from 'react';
import { APPROVAL_UPDATES_SUBSCRIPTION } from '@/lib/apollo/queries/approvals';
import { HIERARCHY_CHANGES_SUBSCRIPTION } from '@/lib/apollo/queries/hierarchy';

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
  const { data: approvalData, error: approvalError } = useSubscription(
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
  const { data: hierarchyData, error: hierarchyError } = useSubscription(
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
  const { data, error, loading } = useSubscription(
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
  const { data, error, loading } = useSubscription(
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

export default useGraphQLSubscriptions;