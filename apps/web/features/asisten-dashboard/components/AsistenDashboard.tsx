'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { useAuth } from '@/hooks/use-auth';
import { useGraphQLMutation } from '@/hooks/use-graphql-mutation';
import { useHarvestSubscriptions } from '@/hooks/use-graphql-subscriptions';
import { RoleDashboardProps } from '@/features/dashboard/types/dashboard';
import { AsistenDashboardLayout } from '@/components/layouts/role-layouts/AsistenDashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  GET_HARVEST_RECORDS_BY_STATUS,
  GET_MY_ASSIGNMENTS,
  APPROVE_HARVEST_RECORD,
  REJECT_HARVEST_RECORD,
  type HarvestRecord,
  type ApproveHarvestInput,
  type RejectHarvestInput,
  type GetHarvestRecordsByStatusResponse,
  type GetMyAssignmentsResponse,
  type ApproveHarvestRecordResponse,
  type RejectHarvestRecordResponse
} from '@/lib/apollo/queries/harvest';
import {
  CheckCircle,
  XCircle,
  Clock,
  Activity,
  TrendingUp,
  Users,
  BarChart3,
  TreePine,
  Target,
  FileText,
  AlertTriangle,
  Calendar,
  PieChart,
  RefreshCw,
  Bell,
  Eye,
  MessageSquare,
  ChevronRight,
  Filter,
  MoreHorizontal
} from 'lucide-react';

// Real-time Dashboard Widgets with GraphQL integration
function ApprovalOverviewWidget({ pendingRecords, loading }: { pendingRecords: HarvestRecord[], loading: boolean }) {
  const urgentCount = pendingRecords.filter(record => {
    const createdAt = new Date(record.createdAt);
    const now = new Date();
    const hoursDiff = (now.getTime() - createdAt.getTime()) / (1000 * 3600);
    return hoursDiff > 24; // Consider urgent if older than 24 hours
  }).length;

  const standardCount = pendingRecords.length - urgentCount;

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Approval Overview</CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16 mb-2" />
          <Skeleton className="h-4 w-32 mb-4" />
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center">
              <Skeleton className="h-6 w-8 mx-auto mb-1" />
              <Skeleton className="h-3 w-12 mx-auto" />
            </div>
            <div className="text-center">
              <Skeleton className="h-6 w-8 mx-auto mb-1" />
              <Skeleton className="h-3 w-12 mx-auto" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Approval Overview</CardTitle>
        <Clock className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{pendingRecords.length}</div>
        <p className="text-xs text-muted-foreground">
          Pending approvals
        </p>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className={`text-lg font-semibold ${urgentCount > 0 ? 'text-red-600' : 'text-gray-600'}`}>
              {urgentCount}
            </div>
            <div className="text-xs text-gray-600">Urgent</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-blue-600">{standardCount}</div>
            <div className="text-xs text-gray-600">Standard</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TodayPerformanceWidget({ approvedRecords, rejectedRecords, loading }: {
  approvedRecords: HarvestRecord[],
  rejectedRecords: HarvestRecord[],
  loading: boolean
}) {
  const today = new Date().toISOString().split('T')[0];

  const todayApproved = approvedRecords.filter(record =>
    record.approvedAt && record.approvedAt.startsWith(today)
  ).length;

  const todayRejected = rejectedRecords.filter(record =>
    record.createdAt.startsWith(today)
  ).length;

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Today's Performance</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16 mb-2" />
          <Skeleton className="h-4 w-32 mb-4" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Today's Performance</CardTitle>
        <TrendingUp className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{todayApproved}</div>
        <p className="text-xs text-muted-foreground">
          Approved submissions
        </p>
        <div className="mt-4 space-y-2">
          <div className="flex items-center text-sm">
            <CheckCircle className="h-3 w-3 text-green-500 mr-2" />
            <span>Approved: {todayApproved}</span>
          </div>
          <div className="flex items-center text-sm">
            <XCircle className="h-3 w-3 text-red-500 mr-2" />
            <span>Rejected: {todayRejected}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function DivisionStatusWidget({ assignments, loading }: { assignments: any, loading: boolean }) {
  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Division Status</CardTitle>
          <TreePine className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16 mb-2" />
          <Skeleton className="h-4 w-32 mb-4" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const divisionCount = assignments?.divisions?.length || 0;
  const activeDivisions = assignments?.divisions?.length || 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Division Status</CardTitle>
        <TreePine className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{divisionCount}</div>
        <p className="text-xs text-muted-foreground">
          Divisions under supervision
        </p>
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm">Active</span>
            <Badge variant="outline" className="bg-green-50 text-green-700">{activeDivisions}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Blocks</span>
            <Badge variant="outline" className="bg-blue-50 text-blue-700">
              {assignments?.divisions?.reduce((total: number, div: any) => total + (div.blocks?.length || 0), 0) || 0}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Estates</span>
            <Badge variant="outline" className="bg-purple-50 text-purple-700">
              {new Set(assignments?.divisions?.map((div: any) => div.estateId)).size || 0}
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MandorTeamsWidget({ pendingRecords, approvedRecords, loading }: {
  pendingRecords: HarvestRecord[],
  approvedRecords: HarvestRecord[],
  loading: boolean
}) {
  const uniqueMandors = useMemo(() => {
    const allRecords = [...pendingRecords, ...approvedRecords];
    const mandorMap = new Map();
    allRecords.forEach(record => {
      if (record.mandor) {
        mandorMap.set(record.mandor.id, record.mandor);
      }
    });
    return Array.from(mandorMap.values());
  }, [pendingRecords, approvedRecords]);

  const productiveMandors = uniqueMandors.filter(mandor => {
    const mandorApproved = approvedRecords.filter(record => record.mandor?.id === mandor.id);
    return mandorApproved.length >= 3; // Consider productive if 3+ approved records
  }).length;

  const belowTargetMandors = uniqueMandors.length - productiveMandors;

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Mandor Teams</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16 mb-2" />
          <Skeleton className="h-4 w-32 mb-4" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Mandor Teams</CardTitle>
        <Users className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{uniqueMandors.length}</div>
        <p className="text-xs text-muted-foreground">
          Teams under supervision
        </p>
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm">Productive</span>
            <Badge variant="outline" className="bg-green-50 text-green-700">{productiveMandors}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Below Target</span>
            <Badge variant="outline" className="bg-yellow-50 text-yellow-700">{belowTargetMandors}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Pending Work</span>
            <Badge variant="outline" className="bg-blue-50 text-blue-700">{pendingRecords.length}</Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PendingApprovalsWidget({
  pendingRecords,
  loading,
  onApprove,
  onReject,
  processingId
}: {
  pendingRecords: HarvestRecord[],
  loading: boolean,
  onApprove: (id: string) => void,
  onReject: (id: string, reason?: string) => void,
  processingId?: string
}) {
  const [rejectReason, setRejectReason] = useState<{ [key: string]: string }>({});
  const [showRejectInput, setShowRejectInput] = useState<{ [key: string]: boolean }>({});

  const getTimeAgo = (dateString: string) => {
    const now = new Date();
    const created = new Date(dateString);
    const diffMs = now.getTime() - created.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffHours > 24) {
      return `${Math.floor(diffHours / 24)} days ago`;
    } else if (diffHours > 0) {
      return `${diffHours} hours ago`;
    } else {
      return `${diffMins} mins ago`;
    }
  };

  const getPriority = (record: HarvestRecord) => {
    const createdAt = new Date(record.createdAt);
    const now = new Date();
    const hoursDiff = (now.getTime() - createdAt.getTime()) / (1000 * 3600);
    return hoursDiff > 24 ? 'urgent' : 'normal';
  };

  const handleRejectClick = (recordId: string) => {
    setShowRejectInput(prev => ({ ...prev, [recordId]: !prev[recordId] }));
  };

  const handleRejectSubmit = (recordId: string) => {
    const reason = rejectReason[recordId] || 'No reason provided';
    onReject(recordId, reason);
    setShowRejectInput(prev => ({ ...prev, [recordId]: false }));
    setRejectReason(prev => ({ ...prev, [recordId]: '' }));
  };

  if (loading) {
    return (
      <Card className="col-span-2">
        <CardHeader>
          <CardTitle>Pending Approvals</CardTitle>
          <CardDescription>Harvest data submissions awaiting your review</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-start space-x-4 p-4 border rounded-lg">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <div className="flex justify-between">
                    <Skeleton className="h-3 w-20" />
                    <div className="flex space-x-2">
                      <Skeleton className="h-8 w-20" />
                      <Skeleton className="h-8 w-20" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Pending Approvals</span>
          <Badge variant="outline" className="bg-orange-50 text-orange-700">
            {pendingRecords.length} pending
          </Badge>
        </CardTitle>
        <CardDescription>Harvest data submissions awaiting your review</CardDescription>
      </CardHeader>
      <CardContent>
        {pendingRecords.length === 0 ? (
          <div className="text-center py-8">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <p className="text-lg font-medium text-gray-900">All caught up!</p>
            <p className="text-sm text-gray-500">No pending approvals at the moment.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingRecords.slice(0, 5).map((record) => {
              const priority = getPriority(record);
              const isProcessing = processingId === record.id;

              return (
                <div key={record.id} className="flex items-start space-x-4 p-4 border rounded-lg hover:bg-gray-50 transition-colors">
                  <div className={`rounded-full p-2 ${priority === 'urgent' ? 'bg-red-100' : 'bg-blue-100'
                    }`}>
                    {priority === 'urgent' ? (
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                    ) : (
                      <Clock className="h-4 w-4 text-blue-600" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium leading-none">
                        {record.mandor?.name || record.mandor?.username} - {record.block?.division?.name}
                      </p>
                      <Badge variant={priority === 'urgent' ? 'destructive' : 'secondary'}>
                        {priority}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Block: {record.block?.blockCode} • Weight: {record.beratTbs} kg • Workers: {record.karyawan}
                    </p>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">
                        {getTimeAgo(record.createdAt)}
                      </p>
                      <div className="flex space-x-2">
                        {showRejectInput[record.id] ? (
                          <div className="flex items-center space-x-2">
                            <input
                              type="text"
                              placeholder="Rejection reason..."
                              value={rejectReason[record.id] || ''}
                              onChange={(e) => setRejectReason(prev => ({ ...prev, [record.id]: e.target.value }))}
                              className="text-xs px-2 py-1 border rounded w-32"
                            />
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-red-600"
                              disabled={isProcessing}
                              onClick={() => handleRejectSubmit(record.id)}
                            >
                              {isProcessing ? <RefreshCw className="h-3 w-3 animate-spin" /> : 'Submit'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8"
                              onClick={() => handleRejectClick(record.id)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-green-600 hover:text-green-700"
                              disabled={isProcessing}
                              onClick={() => onApprove(record.id)}
                            >
                              {isProcessing ? <RefreshCw className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle className="h-3 w-3 mr-1" />}
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-red-600 hover:text-red-700"
                              disabled={isProcessing}
                              onClick={() => handleRejectClick(record.id)}
                            >
                              <XCircle className="h-3 w-3 mr-1" />
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {pendingRecords.length > 5 && (
          <div className="mt-4 pt-4 border-t">
            <Button variant="outline" className="w-full">
              View All {pendingRecords.length} Pending Approvals
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AsistenDashboard({ role }: RoleDashboardProps) {
  const { user } = useAuth();
  const [processingId, setProcessingId] = useState<string | undefined>();
  const [lastUpdated, setLastUpdated] = useState(new Date());

  // GraphQL Queries
  const { data: pendingData, loading: pendingLoading, refetch: refetchPending, error: pendingError } = useQuery<GetHarvestRecordsByStatusResponse>(
    GET_HARVEST_RECORDS_BY_STATUS,
    {
      variables: { status: 'PENDING' },
      pollInterval: 30000, // Poll every 30 seconds
      errorPolicy: 'all'
    }
  );

  const { data: approvedData, loading: approvedLoading, refetch: refetchApproved } = useQuery<GetHarvestRecordsByStatusResponse>(
    GET_HARVEST_RECORDS_BY_STATUS,
    {
      variables: { status: 'APPROVED' },
      pollInterval: 60000, // Poll every minute
      errorPolicy: 'all'
    }
  );

  const { data: rejectedData, loading: rejectedLoading, refetch: refetchRejected } = useQuery<GetHarvestRecordsByStatusResponse>(
    GET_HARVEST_RECORDS_BY_STATUS,
    {
      variables: { status: 'REJECTED' },
      pollInterval: 60000,
      errorPolicy: 'all'
    }
  );

  const { data: assignmentsData, loading: assignmentsLoading, refetch: refetchAssignments } = useQuery<GetMyAssignmentsResponse>(
    GET_MY_ASSIGNMENTS,
    {
      errorPolicy: 'all'
    }
  );

  // GraphQL Mutations
  const { mutate: approveRecord, state: approveState } = useGraphQLMutation<ApproveHarvestRecordResponse, ApproveHarvestInput>(
    APPROVE_HARVEST_RECORD,
    {
      errorContext: 'approving harvest record',
      onSuccess: (data) => {
        toast.success('Harvest record approved successfully!');
        refetchPending();
        refetchApproved();
        setProcessingId(undefined);
        setLastUpdated(new Date());
      },
      onError: (error) => {
        toast.error(`Failed to approve: ${error}`);
        setProcessingId(undefined);
      }
    }
  );

  const { mutate: rejectRecord, state: rejectState } = useGraphQLMutation<RejectHarvestRecordResponse, RejectHarvestInput>(
    REJECT_HARVEST_RECORD,
    {
      errorContext: 'rejecting harvest record',
      onSuccess: (data) => {
        toast.success('Harvest record rejected successfully!');
        refetchPending();
        refetchRejected();
        setProcessingId(undefined);
        setLastUpdated(new Date());
      },
      onError: (error) => {
        toast.error(`Failed to reject: ${error}`);
        setProcessingId(undefined);
      }
    }
  );

  // Real-time subscriptions
  useHarvestSubscriptions({
    onCreated: (record) => {
      toast.info(`New harvest record from ${record.mandor?.name}: ${record.beratTbs} kg`);
      refetchPending();
      setLastUpdated(new Date());
    },
    onApproved: (record) => {
      refetchPending();
      refetchApproved();
      setLastUpdated(new Date());
    },
    onRejected: (record) => {
      refetchPending();
      refetchRejected();
      setLastUpdated(new Date());
    }
  });

  // Data processing
  const pendingRecords: HarvestRecord[] = pendingData?.harvestRecordsByStatus || [];
  const approvedRecords: HarvestRecord[] = approvedData?.harvestRecordsByStatus || [];
  const rejectedRecords: HarvestRecord[] = rejectedData?.harvestRecordsByStatus || [];
  const assignments = assignmentsData?.myAssignments;

  const isLoading = pendingLoading || approvedLoading || rejectedLoading || assignmentsLoading;
  const isProcessing = approveState.loading || rejectState.loading;

  // Action handlers
  const handleApprove = async (recordId: string) => {
    if (!user?.id) {
      toast.error('User not authenticated');
      return;
    }

    setProcessingId(recordId);
    await approveRecord({
      id: recordId,
      approvedBy: user.id
    });
  };

  const handleReject = async (recordId: string, reason = 'No reason provided') => {
    setProcessingId(recordId);
    await rejectRecord({
      id: recordId,
      rejectedReason: reason
    });
  };

  const handleRefresh = () => {
    refetchPending();
    refetchApproved();
    refetchRejected();
    refetchAssignments();
    setLastUpdated(new Date());
    toast.success('Data refreshed successfully!');
  };

  return (
    <AsistenDashboardLayout>
      <div className="space-y-6">
        {/* Connection Status & Error Handling */}
        {(pendingError || approveState.error || rejectState.error) && (
          <Alert className="border-orange-200 bg-orange-50">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              {pendingError ? 'Failed to load pending records. ' : ''}
              {approveState.error ? `Approve error: ${approveState.error}. ` : ''}
              {rejectState.error ? `Reject error: ${rejectState.error}. ` : ''}
              <Button variant="link" size="sm" onClick={handleRefresh} className="p-0 h-auto">
                Try refreshing the data.
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Harvest Approval Dashboard</h1>
            <p className="text-muted-foreground">
              Review and approve harvest data submissions • Last updated: {lastUpdated.toLocaleTimeString()}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Button onClick={handleRefresh} variant="outline" disabled={isLoading}>
              {isLoading ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <BarChart3 className="h-4 w-4 mr-2" />}
              {isLoading ? 'Loading...' : 'Refresh Data'}
            </Button>
            <Button disabled={isLoading}>
              <FileText className="h-4 w-4 mr-2" />
              Approval Report
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <ApprovalOverviewWidget pendingRecords={pendingRecords} loading={isLoading} />
          <TodayPerformanceWidget
            approvedRecords={approvedRecords}
            rejectedRecords={rejectedRecords}
            loading={isLoading}
          />
          <DivisionStatusWidget assignments={assignments} loading={assignmentsLoading} />
          <MandorTeamsWidget
            pendingRecords={pendingRecords}
            approvedRecords={approvedRecords}
            loading={isLoading}
          />
        </div>

        {/* Pending Approvals & Quick Actions */}
        <div className="grid gap-4 md:grid-cols-3">
          <PendingApprovalsWidget
            pendingRecords={pendingRecords}
            loading={pendingLoading}
            onApprove={handleApprove}
            onReject={handleReject}
            processingId={processingId}
          />

          {/* Approval Management */}
          <Card>
            <CardHeader>
              <CardTitle>Approval Management</CardTitle>
              <CardDescription>Quick access to approval tasks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button className="w-full justify-start" variant="outline" disabled={isLoading}>
                <Clock className="h-4 w-4 mr-2" />
                Urgent Approvals ({pendingRecords.filter(r => {
                  const hours = (new Date().getTime() - new Date(r.createdAt).getTime()) / (1000 * 3600);
                  return hours > 24;
                }).length})
              </Button>
              <Button className="w-full justify-start" variant="outline" disabled={isLoading || pendingRecords.length === 0}>
                <CheckCircle className="h-4 w-4 mr-2" />
                Batch Approval ({pendingRecords.length})
              </Button>
              <Button className="w-full justify-start" variant="outline" disabled={assignmentsLoading}>
                <TreePine className="h-4 w-4 mr-2" />
                Division Reports ({assignments?.divisions?.length || 0})
              </Button>
              <Button className="w-full justify-start" variant="outline" disabled={isLoading}>
                <Users className="h-4 w-4 mr-2" />
                Mandor Performance
              </Button>
              <Button className="w-full justify-start" variant="outline">
                <Calendar className="h-4 w-4 mr-2" />
                Approval History
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Real-time Status Indicator */}
        <div className="flex items-center justify-center">
          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
            <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
            <span>Real-time updates active • Processing: {isProcessing ? 'Active' : 'Idle'}</span>
          </div>
        </div>
      </div>
    </AsistenDashboardLayout>
  );
}

export default AsistenDashboard;
