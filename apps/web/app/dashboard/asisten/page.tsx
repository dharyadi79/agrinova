'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  TrendingUp,
  Users,
  FileText,
  Eye,
  Truck,
  Shield,
  Bell,
  Target,
  Activity,
  Filter,
  Search,
  X,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Calendar
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { PERMISSIONS } from '@/types/auth';
import { formatWeight, formatDate, formatRelativeTime, getStatusColor, getQualityColor } from '@/lib/utils';
import { StatCard } from '@/components/dashboard/stat-card';
import { ActivityFeed, ActivityItem } from '@/components/dashboard/activity-feed';
import { ActionGrid } from '@/components/dashboard/action-grid';
import { cn } from '@/lib/utils';
import { useRoleDashboardPerformance } from '@/hooks/use-role-dashboard-performance';
import { RefreshCw, BarChart3, Wifi, WifiOff } from 'lucide-react';

// Mock data for Asisten dashboard
const mockData = {
  approvalStats: {
    pendingReview: 8,
    approvedToday: 15,
    rejectedToday: 2,
    totalHarvestWeight: 5420,
    averageApprovalTime: 45, // minutes
    approvalRate: 88, // percentage
    qualityScore: 4.3,
  },
  pendingApprovals: [
    {
      id: '1',
      panenNumber: 'PN-2024-001',
      mandorName: 'Budi Mandor',
      blockCode: 'A-01',
      harvestDate: new Date(),
      totalWeight: 850,
      totalTBS: 45,
      workerCount: 8,
      tbsQuality: 'GOOD',
      priority: 'high',
      submittedAt: new Date(Date.now() - 30 * 60 * 1000),
      issues: ['Berat per TBS di bawah standar', 'Dokumentasi foto kurang'],
      notes: 'Mohon verifikasi ulang perhitungan berat per TBS',
    },
    {
      id: '2',
      panenNumber: 'PN-2024-002',
      mandorName: 'Sari Mandor',
      blockCode: 'B-03',
      harvestDate: new Date(),
      totalWeight: 720,
      totalTBS: 38,
      workerCount: 6,
      tbsQuality: 'EXCELLENT',
      priority: 'medium',
      submittedAt: new Date(Date.now() - 60 * 60 * 1000),
      issues: [],
      notes: 'Data lengkap dan akurat',
    },
    {
      id: '3',
      panenNumber: 'PN-2024-003',
      mandorName: 'Ahmad Mandor',
      blockCode: 'C-02',
      harvestDate: new Date(),
      totalWeight: 900,
      totalTBS: 52,
      workerCount: 10,
      tbsQuality: 'GOOD',
      priority: 'low',
      submittedAt: new Date(Date.now() - 90 * 60 * 1000),
      issues: ['Data karyawan tidak lengkap'],
      notes: 'Perlu update data absensi karyawan',
    },
  ],
  activities: [
    {
      id: '1',
      type: 'success' as const,
      title: 'Approved panen Blok A-02',
      description: 'Data panen 720kg dengan kualitas EXCELLENT telah disetujui',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      user: { name: 'System', role: 'Auto' },
      metadata: { block: 'A-02', mandor: 'Budi Mandor', weight: '720kg' },
    },
    {
      id: '2',
      type: 'error' as const,
      title: 'Rejected panen Blok B-01',
      description: 'Data ditolak karena dokumentasi tidak lengkap',
      timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000),
      user: { name: 'Sari Asisten', role: 'Asisten' },
      metadata: { block: 'B-01', mandor: 'Candra Mandor', reason: 'Data karyawan tidak lengkap' },
      actions: [
        { label: 'Lihat Detail', onClick: () => console.log('View details') }
      ],
    },
    {
      id: '3',
      type: 'warning' as const,
      title: 'Gate check alert: Discrepancy detected',
      description: 'Truck B 1234 CD: selisih -50kg dari estimasi muatan',
      timestamp: new Date(Date.now() - 45 * 60 * 1000),
      user: { name: 'Ahmad Satpam', role: 'Satpam' },
      metadata: { truck: 'B 1234 CD', discrepancy: '-50kg' },
      actions: [
        { label: 'Investigate', onClick: () => console.log('Investigate'), variant: 'destructive' as const }
      ],
      priority: 'high' as const,
    },
  ] as ActivityItem[],
  gateCheckAlerts: [
    {
      id: '1',
      message: 'Truck B 1234 CD menunggu validasi muatan',
      type: 'warning',
      timestamp: new Date(Date.now() - 15 * 60 * 1000),
      vehicleNumber: 'B 1234 CD',
      driver: 'Ahmad Supriadi',
      estimated: 850,
      actual: 800,
    },
    {
      id: '2',
      message: 'Discrepancy terdeteksi: estimasi vs aktual -50kg',
      type: 'error',
      timestamp: new Date(Date.now() - 45 * 60 * 1000),
      vehicleNumber: 'B 5678 EF',
      driver: 'Budi Santoso',
      estimated: 750,
      actual: 700,
    },
  ],
};

function AsistenDashboardContent() {
  const [selectedApproval, setSelectedApproval] = React.useState<any>(null);
  const [approvalAction, setApprovalAction] = React.useState<'approve' | 'reject' | null>(null);
  const [comment, setComment] = React.useState('');
  const [searchFilter, setSearchFilter] = React.useState('');
  
  // Enhanced dashboard data loader with performance tracking
  const loadDashboardData = React.useCallback(async () => {
    // Simulate loading approval workflow data
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // In a real application, this would load:
    // - Pending approvals from database
    // - Approval statistics and metrics
    // - Recent approval activities
    // - Quality control data
  }, []);

  // Use enhanced dashboard performance hook for approval workflow
  const dashboard = useRoleDashboardPerformance(loadDashboardData, {
    role: 'asisten',
    pollingInterval: 45000, // 45 seconds - approval workflow needs quick updates
    websocketChannels: ['WEB_DASHBOARD', 'ASISTEN', 'APPROVAL_WORKFLOW', 'PANEN_APPROVAL'],
    enableRealTimeUpdates: true,
    maxRetries: 3,
    performanceLogging: true,
  });
  
  const stats = [
    {
      title: 'Pending Review',
      value: mockData.approvalStats.pendingReview.toString(),
      icon: Clock,
      description: 'data menunggu approval',
      change: {
        value: 15,
        type: 'decrease' as const,
        period: 'dari kemarin'
      },
      priority: mockData.approvalStats.pendingReview > 10 ? 'critical' as const : 
                mockData.approvalStats.pendingReview > 5 ? 'high' as const : 'normal' as const,
    },
    {
      title: 'Disetujui Hari Ini',
      value: mockData.approvalStats.approvedToday.toString(),
      icon: CheckCircle,
      description: 'approval completed',
      change: {
        value: 20,
        type: 'increase' as const,
        period: 'dari kemarin'
      },
    },
    {
      title: 'Total Berat Disetujui',
      value: formatWeight(mockData.approvalStats.totalHarvestWeight),
      icon: TrendingUp,
      description: 'hasil panen disetujui',
      change: {
        value: 15,
        type: 'increase' as const,
        period: 'dari kemarin'
      },
    },
    {
      title: 'Tingkat Approval',
      value: `${mockData.approvalStats.approvalRate}%`,
      icon: Target,
      description: 'dari total submission',
      status: {
        label: mockData.approvalStats.approvalRate >= 85 ? 'Baik' : 'Perlu Ditingkatkan',
        variant: mockData.approvalStats.approvalRate >= 85 ? 'default' as const : 'destructive' as const
      },
    },
    {
      title: 'Waktu Rata-rata',
      value: `${mockData.approvalStats.averageApprovalTime}m`,
      icon: Activity,
      description: 'response time',
      status: {
        label: mockData.approvalStats.averageApprovalTime <= 60 ? 'Fast' : 'Slow',
        variant: mockData.approvalStats.averageApprovalTime <= 60 ? 'default' as const : 'secondary' as const
      },
    },
    {
      title: 'Skor Kualitas',
      value: mockData.approvalStats.qualityScore.toFixed(1),
      icon: Shield,
      description: 'dari 5.0 skala',
      status: {
        label: 'Excellent',
        variant: 'default' as const
      },
    },
  ];

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getPriorityBorder = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'border-l-red-400';
      case 'medium':
        return 'border-l-yellow-400';
      case 'low':
        return 'border-l-green-400';
      default:
        return 'border-l-gray-400';
    }
  };
  
  const handleApproval = (approval: any, action: 'approve' | 'reject') => {
    setSelectedApproval(approval);
    setApprovalAction(action);
    setComment('');
  };

  const submitApproval = () => {
    console.log('Submitting approval:', {
      id: selectedApproval.id,
      action: approvalAction,
      comment
    });
    setSelectedApproval(null);
    setApprovalAction(null);
    setComment('');
  };

  const actionItems = [
    {
      id: 'pending-approvals',
      title: 'Review Queue',
      description: 'Process pending approvals',
      icon: Clock,
      onClick: () => console.log('Review queue'),
      color: 'primary' as const,
      badge: mockData.approvalStats.pendingReview > 0 ? {
        label: mockData.approvalStats.pendingReview.toString(),
        variant: 'destructive' as const
      } : undefined,
    },
    {
      id: 'monitoring',
      title: 'Monitoring',
      description: 'Real-time harvest monitoring',
      icon: Eye,
      onClick: () => console.log('Monitoring'),
      color: 'secondary' as const,
    },
    {
      id: 'gate-check',
      title: 'Gate Check',
      description: 'Vehicle validation alerts',
      icon: Truck,
      onClick: () => console.log('Gate check'),
      color: 'default' as const,
      badge: mockData.gateCheckAlerts.length > 0 ? {
        label: mockData.gateCheckAlerts.length.toString(),
        variant: 'secondary' as const
      } : undefined,
    },
    {
      id: 'reports',
      title: 'Laporan',
      description: 'Generate approval reports',
      icon: FileText,
      onClick: () => console.log('Reports'),
      color: 'default' as const,
    },
    {
      id: 'quality-control',
      title: 'Quality Control',
      description: 'TBS quality assessment',
      icon: Shield,
      onClick: () => console.log('Quality control'),
      color: 'default' as const,
    },
    {
      id: 'notifications',
      title: 'Notifikasi',
      description: 'System alerts & messages',
      icon: Bell,
      onClick: () => console.log('Notifications'),
      color: 'default' as const,
    },
  ];

  const filteredApprovals = mockData.pendingApprovals.filter(approval =>
    approval.blockCode.toLowerCase().includes(searchFilter.toLowerCase()) ||
    approval.mandorName.toLowerCase().includes(searchFilter.toLowerCase()) ||
    approval.panenNumber.toLowerCase().includes(searchFilter.toLowerCase())
  );

  if (dashboard.loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Loading approval workflow...</span>
      </div>
    );
  }

  if (dashboard.error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="text-red-600 mb-2">Error loading dashboard</div>
          <div className="text-sm text-gray-600 mb-4">{dashboard.error}</div>
          <Button onClick={dashboard.forceRefresh} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
      <div className="space-y-8">
        {/* Enhanced Header with real-time status */}
        <div className="flex justify-between items-center">
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-3xl font-bold text-gray-900">Asisten Dashboard</h1>
              <div className="flex items-center space-x-2">
                {dashboard.isWebSocketConnected ? (
                  <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                    <Wifi className="h-3 w-3 mr-1" />
                    Live Approvals
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50">
                    <WifiOff className="h-3 w-3 mr-1" />
                    Offline Mode
                  </Badge>
                )}
              </div>
            </div>
            <p className="text-gray-600 mt-1">Approval workflow and quality control</p>
            {dashboard.lastUpdate && (
              <p className="text-xs text-gray-500 mt-1 flex items-center">
                <Clock className="h-3 w-3 mr-1" />
                Last updated: {dashboard.lastUpdate.toLocaleTimeString()}
              </p>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <Button 
              onClick={dashboard.refresh} 
              disabled={dashboard.refreshing}
              variant="outline"
              size="sm"
            >
              <RefreshCw className={cn("h-4 w-4 mr-2", dashboard.refreshing && "animate-spin")} />
              Refresh
            </Button>
            <Button 
              onClick={() => console.log(dashboard.generatePerformanceReport())}
              variant="ghost"
              size="sm"
              className="text-xs"
            >
              <BarChart3 className="h-3 w-3 mr-1" />
              Performance
            </Button>
          </div>
        </div>
        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
            >
              <StatCard
                title={stat.title}
                value={stat.value}
                icon={stat.icon}
                description={stat.description}
                change={stat.change}
                status={stat.status}
                priority={stat.priority}
                onClick={() => console.log(`Clicked ${stat.title}`)}
              />
            </motion.div>
          ))}
        </div>

        {/* Approval Queue - Priority Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <Card className="border-blue-200 bg-blue-50">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center space-x-2 text-blue-800">
                    <Clock className="h-5 w-5" />
                    <span>Antrian Approval</span>
                  </CardTitle>
                  <CardDescription className="text-blue-700">
                    Data panen yang perlu review dan approval
                  </CardDescription>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Cari blok, mandor, atau nomor panen..."
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      className="pl-10 w-64"
                    />
                  </div>
                  <Badge variant="destructive" className="text-sm px-3 py-1">
                    {filteredApprovals.length} pending
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredApprovals.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Clock className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                    <p className="text-lg font-medium mb-2">Tidak ada data pending</p>
                    <p className="text-sm">Semua data panen sudah diproses</p>
                  </div>
                ) : (
                  filteredApprovals.map((approval, index) => (
                    <motion.div
                      key={approval.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                      className={cn(
                        'p-4 border-l-4 rounded-r-lg hover:bg-white transition-all duration-200 cursor-pointer',
                        getPriorityBorder(approval.priority),
                        approval.priority === 'high' ? 'bg-red-50 border border-red-200' :
                        approval.priority === 'medium' ? 'bg-yellow-50 border border-yellow-200' :
                        'bg-green-50 border border-green-200'
                      )}
                      onClick={() => setSelectedApproval(approval)}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-start space-x-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                            <FileText className="h-5 w-5 text-blue-600" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-1">
                              <h4 className="font-semibold text-gray-900">{approval.panenNumber}</h4>
                              <Badge className={getPriorityColor(approval.priority)}>
                                {approval.priority === 'high' ? 'URGENT' :
                                 approval.priority === 'medium' ? 'NORMAL' : 'LOW'}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600 mb-1">
                              Blok {approval.blockCode} • {approval.mandorName}
                            </p>
                            <p className="text-xs text-gray-500">
                              Submitted {formatRelativeTime(approval.submittedAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600 hover:bg-red-50 border-red-200"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleApproval(approval, 'reject');
                            }}
                          >
                            <ThumbsDown className="h-3 w-3 mr-1" />
                            Reject
                          </Button>
                          <Button
                            size="sm"
                            className="bg-green-600 hover:bg-green-700"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleApproval(approval, 'approve');
                            }}
                          >
                            <ThumbsUp className="h-3 w-3 mr-1" />
                            Approve
                          </Button>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-4 gap-4 text-sm mb-3">
                        <div className="space-y-1">
                          <p className="text-gray-600 font-medium">Berat Total</p>
                          <p className="font-semibold">{formatWeight(approval.totalWeight)}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-gray-600 font-medium">TBS</p>
                          <p className="font-semibold">{approval.totalTBS} buah</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-gray-600 font-medium">Karyawan</p>
                          <p className="font-semibold">{approval.workerCount} orang</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-gray-600 font-medium">Kualitas</p>
                          <Badge className={getQualityColor(approval.tbsQuality)} variant="outline">
                            {approval.tbsQuality}
                          </Badge>
                        </div>
                      </div>
                      
                      {approval.issues.length > 0 && (
                        <div className="mb-3">
                          <p className="text-xs font-medium text-red-600 mb-1">Issues Found:</p>
                          <ul className="list-disc list-inside space-y-0.5">
                            {approval.issues.map((issue, idx) => (
                              <li key={idx} className="text-xs text-red-600">{issue}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      {approval.notes && (
                        <div className="bg-gray-100 p-2 rounded text-xs text-gray-700">
                          <span className="font-medium">Notes:</span> {approval.notes}
                        </div>
                      )}
                    </motion.div>
                  ))
                )}
              </div>
              
              {filteredApprovals.length > 0 && (
                <div className="mt-6 flex items-center justify-between pt-4 border-t border-blue-200">
                  <div className="text-sm text-blue-700">
                    Showing {filteredApprovals.length} of {mockData.approvalStats.pendingReview} pending approvals
                  </div>
                  <div className="flex space-x-2">
                    <Button variant="outline" size="sm">
                      <Filter className="h-4 w-4 mr-2" />
                      Filter
                    </Button>
                    <Button variant="outline" size="sm">
                      Bulk Actions
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Activity Feed */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <ActivityFeed
              title="Aktivitas & Alerts"
              description="Real-time updates dari sistem dan operasional"
              activities={mockData.activities}
              maxItems={6}
              onViewAll={() => console.log('View all activities')}
              onRefresh={() => console.log('Refresh activities')}
            />
          </motion.div>

          {/* Gate Check Alerts */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Truck className="h-5 w-5 text-orange-600" />
                  <span>Gate Check Alerts</span>
                </CardTitle>
                <CardDescription>
                  Vehicle discrepancies and validation alerts
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {mockData.gateCheckAlerts.length === 0 ? (
                    <div className="text-center py-6 text-gray-500">
                      <Truck className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm">No gate check alerts</p>
                    </div>
                  ) : (
                    mockData.gateCheckAlerts.map((alert, index) => (
                      <motion.div
                        key={alert.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className={cn(
                          'p-4 border-l-4 rounded-r-lg',
                          alert.type === 'warning' ? 'border-l-yellow-400 bg-yellow-50' :
                          'border-l-red-400 bg-red-50'
                        )}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start space-x-3 flex-1">
                            <div className={cn(
                              'p-2 rounded-full',
                              alert.type === 'warning' ? 'bg-yellow-100' : 'bg-red-100'
                            )}>
                              <Truck className={cn(
                                'h-4 w-4',
                                alert.type === 'warning' ? 'text-yellow-600' : 'text-red-600'
                              )} />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <p className="font-medium text-gray-900">{alert.vehicleNumber}</p>
                                <Badge 
                                  variant={alert.type === 'warning' ? 'secondary' : 'destructive'}
                                  className="text-xs"
                                >
                                  {alert.type === 'warning' ? 'Warning' : 'Critical'}
                                </Badge>
                              </div>
                              <p className="text-sm text-gray-700 mb-2">{alert.message}</p>
                              <div className="grid grid-cols-3 gap-4 text-xs text-gray-600">
                                <div>
                                  <span className="font-medium">Driver:</span> {alert.driver}
                                </div>
                                <div>
                                  <span className="font-medium">Estimasi:</span> {formatWeight(alert.estimated)}
                                </div>
                                <div>
                                  <span className="font-medium">Aktual:</span> {formatWeight(alert.actual)}
                                </div>
                              </div>
                              <p className="text-xs text-gray-500 mt-2">
                                {formatRelativeTime(alert.timestamp)}
                              </p>
                            </div>
                          </div>
                          <div className="flex space-x-2 ml-4">
                            <Button size="sm" variant="outline">
                              Investigate
                            </Button>
                            <Button 
                              size="sm" 
                              variant={alert.type === 'warning' ? 'secondary' : 'destructive'}
                            >
                              Resolve
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <ActionGrid
            title="Aksi Cepat Asisten"
            description="Tools dan fitur yang paling sering digunakan dalam operasional"
            actions={actionItems}
            columns={6}
            size="medium"
          />
        </motion.div>
        
        {/* Approval Modal */}
        <Dialog open={selectedApproval !== null} onOpenChange={() => setSelectedApproval(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2">
                <FileText className="h-5 w-5 text-blue-600" />
                <span>
                  {approvalAction === 'approve' ? 'Approve' : 'Reject'} Panen - {selectedApproval?.panenNumber}
                </span>
              </DialogTitle>
              <DialogDescription>
                {approvalAction === 'approve' ? 
                  'Setujui data panen ini untuk dilanjutkan ke proses selanjutnya' :
                  'Tolak data panen ini dengan alasan yang jelas'
                }
              </DialogDescription>
            </DialogHeader>
            
            {selectedApproval && (
              <div className="space-y-4">
                {/* Summary */}
                <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm text-gray-600">Blok</p>
                    <p className="font-medium">{selectedApproval.blockCode}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Mandor</p>
                    <p className="font-medium">{selectedApproval.mandorName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Total Berat</p>
                    <p className="font-medium">{formatWeight(selectedApproval.totalWeight)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Jumlah TBS</p>
                    <p className="font-medium">{selectedApproval.totalTBS} buah</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Karyawan</p>
                    <p className="font-medium">{selectedApproval.workerCount} orang</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Kualitas TBS</p>
                    <Badge className={getQualityColor(selectedApproval.tbsQuality)} variant="outline">
                      {selectedApproval.tbsQuality}
                    </Badge>
                  </div>
                </div>
                
                {/* Issues */}
                {selectedApproval.issues.length > 0 && (
                  <div className="p-4 border border-red-200 bg-red-50 rounded-lg">
                    <p className="font-medium text-red-800 mb-2">Issues Found:</p>
                    <ul className="list-disc list-inside space-y-1">
                      {selectedApproval.issues.map((issue: string, idx: number) => (
                        <li key={idx} className="text-sm text-red-700">{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}
                
                {/* Comment */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    {approvalAction === 'approve' ? 'Catatan Approval (Opsional)' : 'Alasan Penolakan (Wajib)'}
                  </label>
                  <Textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      approvalAction === 'approve' ? 
                        'Tambahkan catatan untuk mandor (opsional)...' :
                        'Jelaskan alasan penolakan secara detail...'
                    }
                    rows={3}
                  />
                </div>
              </div>
            )}
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setSelectedApproval(null)}>
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <Button
                onClick={submitApproval}
                disabled={approvalAction === 'reject' && !comment.trim()}
                className={
                  approvalAction === 'approve' ? 
                    'bg-green-600 hover:bg-green-700' :
                    'bg-red-600 hover:bg-red-700'
                }
              >
                {approvalAction === 'approve' ? (
                  <><ThumbsUp className="h-4 w-4 mr-2" />Approve</>
                ) : (
                  <><ThumbsDown className="h-4 w-4 mr-2" />Reject</>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
  );
}

export default function AsistenDashboardPage() {
  return (
    <ProtectedRoute
      allowedRoles={['asisten']}
      requiredPermissions={[PERMISSIONS.APPROVAL_VIEW, PERMISSIONS.APPROVAL_APPROVE, PERMISSIONS.APPROVAL_REJECT]}
    >
      <DashboardLayout
        title="Approval Dashboard"
        description="Review dan approval data panen"
        breadcrumbItems={[
          { label: 'Asisten', href: '/dashboard/asisten' },
          { label: 'Approval Center' }
        ]}
      >
        <AsistenDashboardContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}