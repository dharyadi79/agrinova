'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { 
  Plus, 
  Users, 
  TrendingUp, 
  AlertCircle, 
  CheckCircle,
  Clock,
  Truck,
  Leaf,
  Target,
  Calendar,
  FileText,
  Award,
  Activity,
  Zap,
  MapPin,
  Bell,
  GitCompare,
  Layers,
  Eye,
  BarChart3
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PERMISSIONS } from '@/types/auth';
import { formatCurrency, formatWeight, formatDate, formatRelativeTime, getStatusColor, getQualityColor, cn } from '@/lib/utils';
import { StatCard } from '@/components/dashboard/stat-card';
import { ActivityFeed, ActivityItem } from '@/components/dashboard/activity-feed';
import { ActionGrid } from '@/components/dashboard/action-grid';
import { useRoleDashboardPerformance } from '@/hooks/use-role-dashboard-performance';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

// Mock data for Mandor dashboard
const mockData = {
  todayStats: {
    totalHarvest: 2450,
    totalWeight: 15750,
    totalWorkers: 28,
    pendingApproval: 3,
    completedBlocks: 12,
    targetAchievement: 87,
    avgQuality: 4.2,
  },
  recentHarvests: [
    {
      id: '1',
      blockCode: 'A-01',
      harvestDate: new Date(),
      totalWeight: 850,
      workerCount: 8,
      status: 'PENDING',
      tbsQuality: 'GOOD',
      tbsCount: 45,
    },
    {
      id: '2',
      blockCode: 'A-02',
      harvestDate: new Date(Date.now() - 2 * 60 * 60 * 1000),
      totalWeight: 720,
      workerCount: 6,
      status: 'APPROVED',
      tbsQuality: 'EXCELLENT',
      tbsCount: 38,
    },
    {
      id: '3',
      blockCode: 'B-05',
      harvestDate: new Date(Date.now() - 4 * 60 * 60 * 1000),
      totalWeight: 880,
      workerCount: 9,
      status: 'APPROVED',
      tbsQuality: 'GOOD',
      tbsCount: 52,
    },
  ],
  workers: [
    { 
      id: '1', 
      name: 'Ahmad Supriyanto', 
      totalHarvest: 120, 
      blocks: ['A-01', 'A-02'],
      efficiency: 95,
      status: 'active'
    },
    { 
      id: '2', 
      name: 'Budi Santoso', 
      totalHarvest: 115, 
      blocks: ['A-03', 'B-01'],
      efficiency: 92,
      status: 'active'
    },
    { 
      id: '3', 
      name: 'Candra Wijaya', 
      totalHarvest: 98, 
      blocks: ['B-02', 'B-03'],
      efficiency: 88,
      status: 'break'
    },
  ],
  activities: [
    {
      id: '1',
      type: 'warning' as const,
      title: 'Data panen Blok A-01 menunggu persetujuan',
      description: 'Sudah 30 menit menunggu review dari Asisten',
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
      user: { name: 'System', role: 'Otomatis' },
      metadata: { block: 'A-01', weight: '850kg' },
      actions: [
        { label: 'Lihat Detail', onClick: () => console.log('View details') },
        { label: 'Edit Data', onClick: () => console.log('Edit'), variant: 'outline' as const }
      ],
      priority: 'medium' as const,
    },
    {
      id: '2',
      type: 'success' as const,
      title: 'Data panen Blok A-02 telah disetujui',
      description: 'Approved dengan catatan: Kualitas sangat baik',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      user: { name: 'Sari Asisten', role: 'Asisten' },
      metadata: { block: 'A-02', weight: '720kg', quality: 'EXCELLENT' },
    },
    {
      id: '3',
      type: 'info' as const,
      title: 'Tim panen berhasil menyelesaikan Blok B-05',
      description: '9 karyawan menyelesaikan panen dengan total 52 TBS',
      timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
      user: { name: 'Ahmad Supriyanto', role: 'Pekerja' },
      metadata: { block: 'B-05', tbs: '52', workers: '9' },
    },
  ] as ActivityItem[],
};

function MandorDashboardContent() {
  const router = useRouter();
  
  // Enhanced dashboard data loader with performance tracking
  const loadDashboardData = React.useCallback(async () => {
    // Simulate loading panen input data
    await new Promise(resolve => setTimeout(resolve, 400));
    
    // In a real application, this would load:
    // - Today's harvest data and statistics
    // - Worker assignments and productivity
    // - Block completion status
    // - Pending approval status
  }, []);

  // Use enhanced dashboard performance hook for panen input
  const dashboard = useRoleDashboardPerformance(loadDashboardData, {
    role: 'mandor',
    pollingInterval: 60000, // 1 minute for input status tracking
    websocketChannels: ['WEB_DASHBOARD', 'MANDOR', 'PANEN_INPUT'],
    enableRealTimeUpdates: true,
    maxRetries: 3,
    performanceLogging: true,
  });
  
  const stats = [
    {
      title: 'Total TBS Hari Ini',
      value: mockData.todayStats.totalHarvest.toString(),
      icon: Leaf,
      description: `${formatWeight(mockData.todayStats.totalWeight)} total berat`,
      change: {
        value: 12,
        type: 'increase' as const,
        period: 'dari kemarin'
      },
    },
    {
      title: 'Karyawan Aktif',
      value: mockData.todayStats.totalWorkers.toString(),
      icon: Users,
      description: 'pekerja bertugas',
      change: {
        value: 7,
        type: 'increase' as const,
        period: 'dari kemarin'
      },
      status: {
        label: 'Optimal',
        variant: 'default' as const
      },
    },
    {
      title: 'Menunggu Approval',
      value: mockData.todayStats.pendingApproval.toString(),
      icon: Clock,
      description: 'data pending review',
      change: {
        value: 25,
        type: 'decrease' as const,
        period: 'dari kemarin'
      },
      priority: mockData.todayStats.pendingApproval > 5 ? 'high' as const : 'normal' as const,
    },
    {
      title: 'Blok Selesai',
      value: mockData.todayStats.completedBlocks.toString(),
      icon: CheckCircle,
      description: 'dari 15 target',
      change: {
        value: 42,
        type: 'increase' as const,
        period: 'dari kemarin'
      },
    },
    {
      title: 'Target Achievement',
      value: `${mockData.todayStats.targetAchievement}%`,
      icon: Target,
      description: 'pencapaian harian',
      status: {
        label: mockData.todayStats.targetAchievement >= 85 ? 'Baik' : 'Perlu Ditingkatkan',
        variant: mockData.todayStats.targetAchievement >= 85 ? 'default' as const : 'destructive' as const
      },
    },
    {
      title: 'Kualitas Rata-rata',
      value: mockData.todayStats.avgQuality.toFixed(1),
      icon: Award,
      description: 'dari 5.0 skala',
      status: {
        label: 'Excellent',
        variant: 'default' as const
      },
    },
  ];

  const primaryActions = [
    {
      id: 'input-panen-multiple',
      title: 'Input Panen',
      subtitle: 'Multi-Karyawan',
      description: 'Input data panen untuk multiple karyawan sekaligus',
      icon: GitCompare,
      onClick: () => router.push('/dashboard/mandor/panen/multiple-entry'),
      color: 'primary' as const,
      featured: true,
      badge: { label: 'UTAMA', variant: 'default' as const },
      stats: { text: '28 karyawan aktif', value: 28 }
    },
    {
      id: 'kelola-tim',
      title: 'Kelola Tim',
      subtitle: 'Karyawan & Blok',
      description: 'Atur assignment karyawan dan jadwal kerja',
      icon: Users,
      onClick: () => router.push('/dashboard/mandor/workers'),
      color: 'secondary' as const,
      featured: true,
      stats: { text: '15 blok aktif', value: 15 }
    }
  ];

  const quickActions = [
    {
      id: 'riwayat-panen',
      title: 'Riwayat Panen',
      description: 'Data panen sebelumnya',
      icon: FileText,
      onClick: () => router.push('/dashboard/mandor/history'),
      color: 'default' as const,
    },
    {
      id: 'notifikasi',
      title: 'Notifikasi',
      description: 'Status approval & alerts',
      icon: Bell,
      onClick: () => router.push('/dashboard/mandor/notifications'),
      color: 'default' as const,
      badge: mockData.todayStats.pendingApproval > 0 ? 
        { label: mockData.todayStats.pendingApproval.toString(), variant: 'destructive' as const } : 
        undefined
    },
    {
      id: 'monitoring-blok',
      title: 'Monitoring Blok',
      description: 'Status panen per blok',
      icon: MapPin,
      onClick: () => console.log('Monitoring blok'),
      color: 'default' as const,
    },
    {
      id: 'analytics',
      title: 'Analisis Kinerja',
      description: 'Kinerja tim & produktivitas',
      icon: BarChart3,
      onClick: () => console.log('Analytics'),
      color: 'default' as const,
    }
  ];

  if (dashboard.loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Loading mandor dashboard...</span>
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
              <h1 className="text-3xl font-bold text-gray-900">Mandor Dashboard</h1>
              <div className="flex items-center space-x-2">
                {dashboard.isWebSocketConnected ? (
                  <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                    <Wifi className="h-3 w-3 mr-1" />
                    Live Status
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50">
                    <WifiOff className="h-3 w-3 mr-1" />
                    Offline Mode
                  </Badge>
                )}
              </div>
            </div>
            <p className="text-gray-600 mt-1">Panen input tracking and worker management</p>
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
        {/* Hero Section with Primary Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {primaryActions.map((action, index) => (
            <motion.div
              key={action.id}
              initial={{ opacity: 0, x: index === 0 ? -20 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.1 + index * 0.1 }}
            >
              <Card 
                className="cursor-pointer transition-all duration-300 hover:shadow-lg hover:scale-[1.02] border-2 hover:border-primary/30 bg-gradient-to-br from-background to-muted/30"
                onClick={action.onClick}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className={`p-3 rounded-lg ${
                      action.color === 'primary' 
                        ? 'bg-primary/10 text-primary' 
                        : 'bg-secondary/10 text-secondary-foreground'
                    }`}>
                      <action.icon className="h-6 w-6" />
                    </div>
                    {action.badge && (
                      <Badge variant={action.badge.variant} className="text-xs">
                        {action.badge.label}
                      </Badge>
                    )}
                  </div>
                  <div className="space-y-2 mb-4">
                    <div className="flex items-baseline space-x-2">
                      <h3 className="text-xl font-bold text-foreground">{action.title}</h3>
                      <span className="text-sm text-muted-foreground">{action.subtitle}</span>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {action.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      {action.stats?.text}
                    </div>
                    <div className="flex items-center space-x-1 text-primary">
                      <span className="text-sm font-medium">Mulai</span>
                      <Zap className="h-4 w-4" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 + index * 0.05 }}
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Harvests */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="lg:col-span-2"
          >
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center space-x-2">
                      <Leaf className="h-5 w-5 text-green-600" />
                      <span>Panen Hari Ini</span>
                    </CardTitle>
                    <CardDescription>
                      Data panen yang sudah diinput dan statusnya
                    </CardDescription>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {mockData.recentHarvests.length} entri
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {mockData.recentHarvests.map((harvest, index) => (
                    <motion.div 
                      key={harvest.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                      className="p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                            <Leaf className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-foreground">Blok {harvest.blockCode}</h4>
                            <p className="text-sm text-muted-foreground">{harvest.tbsCount} TBS</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge className={getStatusColor(harvest.status)}>
                            {harvest.status === 'PENDING' ? 'Menunggu' : 
                             harvest.status === 'APPROVED' ? 'Disetujui' : harvest.status}
                          </Badge>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Berat Total</p>
                          <p className="font-medium text-foreground">{formatWeight(harvest.totalWeight)}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Karyawan</p>
                          <p className="font-medium text-foreground">{harvest.workerCount} orang</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Kualitas</p>
                          <Badge className={getQualityColor(harvest.tbsQuality)} variant="outline">
                            {harvest.tbsQuality}
                          </Badge>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                        <p className="text-xs text-muted-foreground">
                          {formatRelativeTime(harvest.harvestDate)}
                        </p>
                        <div className="flex space-x-2">
                          <Button size="sm" variant="outline" className="h-7 px-3 text-xs">
                            Edit
                          </Button>
                          {harvest.status === 'PENDING' && (
                            <Button size="sm" variant="outline" className="h-7 px-3 text-xs text-blue-600">
                              Track Status
                            </Button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
                <div className="mt-4">
                  <Button variant="outline" className="w-full">
                    <FileText className="h-4 w-4 mr-2" />
                    Lihat Semua Riwayat Panen
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Workers Performance */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Users className="h-5 w-5 text-blue-600" />
                  <span>Tim Hari Ini</span>
                </CardTitle>
                <CardDescription>
                  Performa karyawan dan status kerja
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {mockData.workers.map((worker, index) => (
                    <motion.div
                      key={worker.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                      className="flex items-center space-x-3 p-3 bg-muted/50 rounded-lg"
                    >
                      <div className="relative">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                          index === 0 ? 'bg-yellow-100 text-yellow-800' :
                          index === 1 ? 'bg-gray-100 text-gray-800' :
                          'bg-orange-100 text-orange-800'
                        }`}>
                          {index + 1}
                        </div>
                        <div className={`absolute -top-1 -right-1 w-3 h-3 rounded-full ${
                          worker.status === 'active' ? 'bg-green-500' :
                          worker.status === 'break' ? 'bg-yellow-500' : 'bg-gray-400'
                        }`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground text-sm">{worker.name}</p>
                        <p className="text-xs text-muted-foreground">{worker.blocks.join(', ')}</p>
                        <div className="flex items-center space-x-2 mt-1">
                          <Badge variant="outline" className="text-xs px-1">
                            {worker.efficiency}% efisiensi
                          </Badge>
                          <span className={`text-xs ${
                            worker.status === 'active' ? 'text-green-600' :
                            worker.status === 'break' ? 'text-yellow-600' : 'text-gray-600'
                          }`}>
                            {worker.status === 'active' ? 'Aktif' :
                             worker.status === 'break' ? 'Istirahat' : 'Tidak Aktif'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-foreground text-sm">{formatWeight(worker.totalHarvest)}</p>
                        <p className="text-xs text-muted-foreground">hari ini</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
                <div className="mt-4 space-y-2">
                  <Button variant="outline" className="w-full" size="sm">
                    <Users className="h-4 w-4 mr-2" />
                    Kelola Tim
                  </Button>
                  <Button variant="outline" className="w-full" size="sm">
                    <Award className="h-4 w-4 mr-2" />
                    Lihat Leaderboard
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Quick Actions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.6 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Layers className="h-5 w-5 text-blue-600" />
                  <span>Aksi Cepat</span>
                </CardTitle>
                <CardDescription>
                  Fitur yang paling sering digunakan dalam operasional harian
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  {quickActions.map((action, index) => (
                    <motion.div
                      key={action.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                    >
                      <Card 
                        className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-[1.02] border-muted-foreground/20 hover:border-primary/30"
                        onClick={action.onClick}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between mb-2">
                            <div className="p-2 rounded-md bg-muted">
                              <action.icon className="h-4 w-4 text-muted-foreground" />
                            </div>
                            {action.badge && (
                              <Badge variant={action.badge.variant} className="text-xs h-5">
                                {action.badge.label}
                              </Badge>
                            )}
                          </div>
                          <h4 className="font-medium text-sm mb-1 text-foreground">
                            {action.title}
                          </h4>
                          <p className="text-xs text-muted-foreground leading-tight">
                            {action.description}
                          </p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Activity Feed */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.7 }}
          >
            <ActivityFeed
              title="Aktivitas Terbaru"
              description="Update real-time dari sistem dan tim"
              activities={mockData.activities}
              maxItems={4}
              onViewAll={() => console.log('View all activities')}
              onRefresh={() => console.log('Refresh activities')}
            />
          </motion.div>
        </div>
        {/* Today's Summary */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.8 }}
        >
          <Card className="border-primary/20 transition-all duration-300 hover:shadow-md hover:border-muted-foreground/30">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2 text-foreground">
                <Target className="h-5 w-5" />
                <span>Ringkasan Hari Ini</span>
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                Progress dan pencapaian target harian
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-foreground mb-1">
                    {mockData.todayStats.targetAchievement}%
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">Target Achievement</p>
                  <div className="w-full bg-secondary rounded-full h-2">
                    <div 
                      className="bg-primary h-2 rounded-full transition-all duration-500"
                      style={{ width: `${mockData.todayStats.targetAchievement}%` }}
                    />
                  </div>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-foreground mb-1">
                    {formatWeight(mockData.todayStats.totalWeight)}
                  </div>
                  <p className="text-sm text-muted-foreground">Total Berat</p>
                  <p className="text-xs text-primary font-medium mt-1">+12% dari target</p>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-foreground mb-1">
                    {mockData.todayStats.avgQuality}/5.0
                  </div>
                  <p className="text-sm text-muted-foreground">Kualitas Rata-rata</p>
                  <div className="flex justify-center mt-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Award
                        key={star}
                        className={`h-3 w-3 ${
                          star <= Math.floor(mockData.todayStats.avgQuality)
                            ? 'text-yellow-400 fill-current'
                            : 'text-gray-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-foreground mb-1">
                    {Math.round((mockData.todayStats.completedBlocks / 15) * 100)}%
                  </div>
                  <p className="text-sm text-muted-foreground">Blok Selesai</p>
                  <p className="text-xs text-muted-foreground">{mockData.todayStats.completedBlocks}/15 blok</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
  );
}

export default function MandorDashboardPage() {
  return (
    <ProtectedRoute
      allowedRoles={['mandor']}
      requiredPermissions={[PERMISSIONS.HARVEST_READ, PERMISSIONS.HARVEST_CREATE]}
    >
      <DashboardLayout
        title="Dashboard Mandor"
        description="Kelola tim dan input data panen harian dengan sistem offline-first"
        breadcrumbItems={[
          { label: 'Dashboard', href: '/dashboard/mandor' },
          { label: 'Mandor Operations' }
        ]}
      >
        <MandorDashboardContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}