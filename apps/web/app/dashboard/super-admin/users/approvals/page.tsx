'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PERMISSIONS } from '@/types/auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  Clock, 
  CheckCircle, 
  XCircle, 
  User,
  Building,
  Calendar,
  Filter,
  Search,
  Eye,
  RefreshCw,
  AlertTriangle,
  FileText
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { ApprovalAPI, PendingApproval, ApprovalStatistics, ApprovalFilters } from '@/lib/api/approval-api';

function PendingApprovalsContent() {
  const [approvals, setApprovals] = useState<PendingApproval[]>([]);
  const [statistics, setStatistics] = useState<ApprovalStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [selectedApproval, setSelectedApproval] = useState<PendingApproval | null>(null);
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject' | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 });
  const [filters, setFilters] = useState<ApprovalFilters>({
    page: 1,
    limit: 10,
    search: '',
    type: 'all',
    priority: 'all',
    status: 'pending'
  });
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  // Load approvals and statistics
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [approvalsResponse, statisticsResponse] = await Promise.all([
        ApprovalAPI.getPendingApprovals(filters),
        ApprovalAPI.getApprovalStatistics()
      ]);
      
      setApprovals(approvalsResponse.data);
      setPagination(approvalsResponse.pagination);
      setStatistics(statisticsResponse);
    } catch (error) {
      console.error('Failed to load approval data:', error);
      toast.error('Failed to load approval data');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  // Handle approval/rejection
  const handleReview = async (approval: PendingApproval, action: 'approve' | 'reject') => {
    setSelectedApproval(approval);
    setReviewAction(action);
    setShowReviewDialog(true);
  };

  const confirmReview = async () => {
    if (!selectedApproval || !reviewAction) return;

    try {
      setProcessing(selectedApproval.id);
      
      const result = await ApprovalAPI.processApproval({
        approvalId: selectedApproval.id,
        action: reviewAction,
        notes: reviewNotes
      });

      if (result.success) {
        toast.success(result.message);
        await loadData(); // Refresh data
        setShowReviewDialog(false);
        setReviewNotes('');
        setSelectedApproval(null);
        setReviewAction(null);
      } else {
        toast.error('Failed to process approval');
      }
    } catch (error) {
      console.error('Failed to process approval:', error);
      toast.error('Failed to process approval');
    } finally {
      setProcessing(null);
    }
  };

  // Handle filter changes
  const handleFilterChange = (key: keyof ApprovalFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  };

  // Handle search with debounce
  const handleSearch = useCallback((value: string) => {
    setFilters(prev => ({ ...prev, search: value, page: 1 }));
  }, []);

  // Load data on mount and filter changes
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Subscribe to real-time updates
  useEffect(() => {
    setRealtimeConnected(true); // Mark as connected when subscribing
    
    const unsubscribe = ApprovalAPI.subscribeToUpdates((data) => {
      switch (data.type) {
        case 'approval_created':
          // Add new approval to the list if it matches current filters
          if (filters.status === 'pending' || filters.status === 'all') {
            setApprovals(prev => [data.approval, ...prev]);
            toast.info(`New approval request from ${data.approval.requesterName}`, {
              description: data.approval.description,
              action: {
                label: 'View',
                onClick: () => setSelectedApproval(data.approval)
              }
            });
          }
          break;
        
        case 'approval_processed':
          // Update the approval in the list
          setApprovals(prev => prev.map(approval => 
            approval.id === data.approval.id ? data.approval : approval
          ));
          
          // Show notification
          const action = data.approval.status === 'approved' ? 'approved' : 'rejected';
          toast.success(`Request ${action} successfully`, {
            description: `${data.approval.requesterName}'s request has been ${action}`
          });
          break;
        
        case 'approval_updated':
          // Update the approval in the list
          setApprovals(prev => prev.map(approval => 
            approval.id === data.approval.id ? data.approval : approval
          ));
          break;
      }
      
      // Refresh statistics when updates occur
      ApprovalAPI.getApprovalStatistics().then(stats => {
        setStatistics(stats);
      }).catch(console.error);
    });

    return () => {
      setRealtimeConnected(false);
      unsubscribe();
    };
  }, [filters.status]);

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'user_registration':
        return 'User Registration';
      case 'role_change':
        return 'Role Change';
      case 'multi_assignment':
        return 'Multi-Assignment';
      case 'permission_change':
        return 'Permission Change';
      default:
        return type;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'high':
        return <Badge variant="destructive">High</Badge>;
      case 'medium':
        return <Badge variant="secondary">Medium</Badge>;
      case 'low':
        return <Badge variant="outline">Low</Badge>;
      default:
        return <Badge variant="outline">{priority}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Pending Approvals
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Review and manage pending user requests and approvals
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="destructive" className="px-3 py-1">
            {statistics?.totalPending || approvals.length} Pending
          </Badge>
          <div className="flex items-center gap-1 px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded-md text-xs">
            <div className={`w-2 h-2 rounded-full ${realtimeConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className="text-gray-600 dark:text-gray-400">
              {realtimeConnected ? 'Live' : 'Disconnected'}
            </span>
          </div>
          <Button variant="outline" onClick={loadData} disabled={loading} size="sm">
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input 
                  placeholder="Search requests..." 
                  className="pl-10"
                  value={filters.search || ''}
                  onChange={(e) => handleSearch(e.target.value)}
                />
              </div>
            </div>
            <Select value={filters.type || 'all'} onValueChange={(value) => handleFilterChange('type', value)}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="user_registration">User Registration</SelectItem>
                <SelectItem value="role_change">Role Change</SelectItem>
                <SelectItem value="multi_assignment">Multi-Assignment</SelectItem>
                <SelectItem value="permission_change">Permission Change</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filters.priority || 'all'} onValueChange={(value) => handleFilterChange('priority', value)}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={loadData} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Loading...' : 'Refresh'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Approvals Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Approval Queue</CardTitle>
            <CardDescription>
              All pending requests requiring super admin approval
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Requester</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="h-5 w-5 animate-spin" />
                        <span>Loading approvals...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : approvals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      No pending approvals found
                    </TableCell>
                  </TableRow>
                ) : (
                  approvals.map((approval) => (
                    <TableRow key={approval.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-orange-500" />
                          <span className="font-medium">
                            {getTypeLabel(approval.type)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-gray-400" />
                          <span>{approval.requesterName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="max-w-xs">
                          <p className="text-sm font-medium">
                            {approval.requestedRole && `Role: ${approval.requestedRole}`}
                            {approval.requestedAssignment && approval.requestedAssignment}
                            {approval.requestedPermissions && `Permissions: ${approval.requestedPermissions}`}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {approval.description}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Building className="h-4 w-4 text-gray-400" />
                          <span className="text-sm">
                            {approval.company || approval.currentCompanies || '-'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {getPriorityBadge(approval.priority)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-gray-400" />
                          <span className="text-sm">
                            {formatDate(approval.submittedAt)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => {
                              setSelectedApproval(approval);
                              // Could open a detailed view modal here
                            }}
                          >
                            <Eye className="h-3 w-3 mr-1" />
                            Review
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="text-green-600 border-green-600 hover:bg-green-50"
                            onClick={() => handleReview(approval, 'approve')}
                            disabled={processing === approval.id}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            {processing === approval.id ? 'Processing...' : 'Approve'}
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="text-red-600 border-red-600 hover:bg-red-50"
                            onClick={() => handleReview(approval, 'reject')}
                            disabled={processing === approval.id}
                          >
                            <XCircle className="h-3 w-3 mr-1" />
                            {processing === approval.id ? 'Processing...' : 'Reject'}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            
            {/* Pagination */}
            {!loading && approvals.length > 0 && (
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <div className="flex items-center text-sm text-gray-500">
                  Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} entries
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleFilterChange('page', pagination.page - 1)}
                    disabled={pagination.page <= 1}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-gray-600">
                    Page {pagination.page} of {pagination.pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleFilterChange('page', pagination.page + 1)}
                    disabled={pagination.page >= pagination.pages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Pending</p>
                <p className="text-2xl font-bold text-orange-600">{statistics?.totalPending || approvals.length}</p>
              </div>
              <Clock className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">High Priority</p>
                <p className="text-2xl font-bold text-red-600">
                  {statistics?.highPriority || approvals.filter(a => a.priority === 'high').length}
                </p>
              </div>
              <XCircle className="h-8 w-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">This Week</p>
                <p className="text-2xl font-bold text-blue-600">
                  {statistics?.thisWeek || approvals.filter(a => 
                    new Date(a.submittedAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
                  ).length}
                </p>
              </div>
              <Calendar className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Response Time</p>
                <p className="text-2xl font-bold text-green-600">{statistics?.avgResponseTime || '2.5h'}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Review Dialog */}
      <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {reviewAction === 'approve' ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : (
                <XCircle className="h-5 w-5 text-red-600" />
              )}
              {reviewAction === 'approve' ? 'Approve Request' : 'Reject Request'}
            </DialogTitle>
            <DialogDescription>
              {selectedApproval && (
                <div className="space-y-2 mt-3">
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4" />
                    <span className="font-medium">{selectedApproval.requesterName}</span>
                    <span className="text-gray-500">•</span>
                    <span>{getTypeLabel(selectedApproval.type)}</span>
                  </div>
                  <p className="text-sm text-gray-600">{selectedApproval.description}</p>
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-2">
                {reviewAction === 'approve' ? 'Approval Notes (Optional)' : 'Rejection Reason'}
              </label>
              <Textarea
                placeholder={reviewAction === 'approve' 
                  ? 'Add any notes for this approval...' 
                  : 'Please provide a reason for rejection...'}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={3}
                className="w-full"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowReviewDialog(false);
                setReviewNotes('');
                setSelectedApproval(null);
                setReviewAction(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmReview}
              disabled={processing !== null}
              className={reviewAction === 'approve' 
                ? 'bg-green-600 hover:bg-green-700' 
                : 'bg-red-600 hover:bg-red-700'}
            >
              {processing ? (
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Processing...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {reviewAction === 'approve' ? (
                    <CheckCircle className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  {reviewAction === 'approve' ? 'Approve' : 'Reject'}
                </div>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function PendingApprovalsPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.USER_CREATE]}
    >
      <SuperAdminLayout
        title="Pending Approvals"
        description="Review and manage pending user requests"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'User Management', href: '/dashboard/super-admin/users' },
          { label: 'Pending Approvals' }
        ]}
      >
        <PendingApprovalsContent />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}