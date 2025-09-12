'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { 
  Truck, 
  QrCode, 
  AlertTriangle, 
  CheckCircle,
  Clock,
  Activity,
  TrendingUp,
  Users,
  Shield,
  Navigation,
  MapPin,
  Package,
  Timer,
  FileText,
  Camera,
  Scan,
  BarChart3,
  List,
  Calendar
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PERMISSIONS } from '@/types/auth';
import { formatWeight, formatDate, formatRelativeTime, getStatusColor, cn } from '@/lib/utils';
import { StatCard } from '@/components/dashboard/stat-card';
import { ActivityFeed, ActivityItem } from '@/components/dashboard/activity-feed';
import { ActionGrid } from '@/components/dashboard/action-grid';
import { VehicleTracker, Vehicle } from '@/components/dashboard/vehicle-tracker';
import { usePureWebSocketDashboard } from '@/hooks/use-pure-websocket-dashboard';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

interface Alert {
  id: string;
  type: 'OVERTIME' | 'DISCREPANCY';
  severity: 'warning' | 'error' | 'info';
  message: string;
  vehicleNumber: string;
  driver: string;
  timestamp: Date;
  duration?: number;
  discrepancy?: number;
}

// Mock data for Satpam dashboard
const mockData = {
  gateStats: {
    vehiclesInside: 12,
    todayEntries: 28,
    todayExits: 25,
    pendingExit: 3,
    alerts: 2,
    averageLoadTime: 95, // minutes
    complianceRate: 94, // percentage
  },
  vehiclesActive: [
    {
      id: '1',
      vehicleNumber: 'B 1234 CD',
      driver: 'Ahmad Supriadi',
      status: 'LOADING' as const,
      entryTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
      blockAssigned: 'A-01',
      estimatedLoad: 850,
      doNumber: 'DO-2024-001',
      notes: 'Kendaraan dalam kondisi baik',
    },
    {
      id: '2',
      vehicleNumber: 'B 2468 IJ',
      driver: 'Dewi Sartika',
      status: 'READY_EXIT' as const,
      entryTime: new Date(Date.now() - 3 * 60 * 60 * 1000),
      blockAssigned: 'B-02',
      estimatedLoad: 700,
      actualLoad: 720,
      doNumber: 'DO-2024-002',
    },
    {
      id: '3',
      vehicleNumber: 'B 1357 KL',
      driver: 'Eko Prasetyo',
      status: 'INSIDE' as const,
      entryTime: new Date(Date.now() - 5 * 60 * 60 * 1000),
      blockAssigned: 'C-01',
      estimatedLoad: 950,
      doNumber: 'DO-2024-003',
      notes: 'Menunggu antrian loading',
    },
  ] as Vehicle[],
  recentActivity: [
    {
      id: '1',
      type: 'ENTRY' as const,
      vehicleNumber: 'B 1234 CD',
      driverName: 'Ahmad Supriadi',
      blockDestination: 'A-01',
      estimatedLoad: 850,
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
      status: 'APPROVED',
    },
    {
      id: '2',
      type: 'EXIT' as const,
      vehicleNumber: 'B 5678 EF',
      driverName: 'Budi Santoso',
      actualLoad: 720,
      estimatedLoad: 750,
      timestamp: new Date(Date.now() - 60 * 60 * 1000),
      status: 'DISCREPANCY',
      discrepancy: -30,
    },
    {
      id: '3',
      type: 'ENTRY' as const,
      vehicleNumber: 'B 9876 GH',
      driverName: 'Candra Wijaya',
      blockDestination: 'B-03',
      estimatedLoad: 900,
      timestamp: new Date(Date.now() - 90 * 60 * 1000),
      status: 'APPROVED',
    },
  ],
  activities: [
    {
      id: '1',
      type: 'success' as const,
      title: 'Vehicle B 1234 CD entered successfully',
      description: 'Verified DO and driver credentials, assigned to Block A-01',
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
      user: { name: 'Ahmad Satpam', role: 'Satpam' },
      metadata: { vehicle: 'B 1234 CD', driver: 'Ahmad Supriadi', block: 'A-01' },
    },
    {
      id: '2',
      type: 'warning' as const,
      title: 'Load discrepancy detected',
      description: 'B 5678 EF: actual load 30kg less than estimated',
      timestamp: new Date(Date.now() - 60 * 60 * 1000),
      user: { name: 'Budi Satpam', role: 'Satpam' },
      metadata: { vehicle: 'B 5678 EF', discrepancy: '-30kg' },
      actions: [
        { label: 'Investigate', onClick: () => console.log('Investigate'), variant: 'destructive' as const }
      ],
      priority: 'high' as const,
    },
    {
      id: '3',
      type: 'info' as const,
      title: 'Daily gate check report generated',
      description: 'Report for 28 entries and 25 exits today',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      user: { name: 'System', role: 'Auto' },
      metadata: { entries: '28', exits: '25' },
    },
    {
      id: '4',
      type: 'error' as const,
      title: 'Unauthorized vehicle attempt',
      description: 'B 9999 XX tried to enter without valid DO',
      timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
      user: { name: 'Candra Satpam', role: 'Satpam' },
      metadata: { vehicle: 'B 9999 XX', reason: 'Invalid DO' },
      actions: [
        { label: 'Review', onClick: () => console.log('Review') }
      ],
      priority: 'high' as const,
    },
  ] as ActivityItem[],
  alerts: [
    {
      id: '1',
      type: 'OVERTIME' as const,
      severity: 'warning' as const,
      message: 'Truck B 2468 IJ sudah di area kebun selama 3+ jam',
      vehicleNumber: 'B 2468 IJ',
      driver: 'Dewi Sartika',
      timestamp: new Date(Date.now() - 15 * 60 * 1000),
      duration: 180,
    },
    {
      id: '2',
      type: 'DISCREPANCY' as const,
      severity: 'error' as const,
      message: 'Discrepancy terdeteksi: estimasi vs aktual -50kg',
      vehicleNumber: 'B 5678 EF',
      driver: 'Budi Santoso',
      timestamp: new Date(Date.now() - 45 * 60 * 1000),
      discrepancy: -50,
    },
  ],
};

function SatpamDashboardContent() {
  // Enhanced dashboard data loader with performance tracking
  const loadDashboardData = React.useCallback(async () => {
    // Simulate loading gate check data
    await new Promise(resolve => setTimeout(resolve, 350));
    
    // In a real application, this would load:
    // - Real-time vehicle tracking data
    // - Gate entry/exit logs
    // - Active alerts and notifications
    // - Compliance and security metrics
  }, []);

  // Use Pure WebSocket Dashboard for instant real-time gate monitoring (no polling delays)
  const dashboard = usePureWebSocketDashboard(loadDashboardData, {
    role: 'satpam',
    channels: ['WEB_DASHBOARD', 'SATPAM', 'GATE_CHECK', 'TRUCK_MONITORING', 'SECURITY_ALERTS'],
    enableInitialLoad: true,
    enableCaching: true,
    enableNotifications: true,
    autoReconnect: true,
    performanceLogging: true,
  });
  const stats = [
    {
      title: 'Kendaraan di Area',
      value: mockData.gateStats.vehiclesInside.toString(),
      icon: Truck,
      description: 'kendaraan aktif',
      status: {
        label: mockData.gateStats.vehiclesInside <= 15 ? 'Normal' : 'Crowded',
        variant: mockData.gateStats.vehiclesInside <= 15 ? 'default' as const : 'secondary' as const
      },
    },
    {
      title: 'Entry Hari Ini',
      value: mockData.gateStats.todayEntries.toString(),
      icon: Navigation,
      description: 'kendaraan masuk',
      change: {
        value: 18,
        type: 'increase' as const,
        period: 'dari kemarin'
      },
    },
    {
      title: 'Exit Hari Ini',
      value: mockData.gateStats.todayExits.toString(),
      icon: CheckCircle,
      description: 'kendaraan keluar',
      change: {
        value: 12,
        type: 'increase' as const,
        period: 'dari kemarin'
      },
    },
    {
      title: 'Menunggu Exit',
      value: mockData.gateStats.pendingExit.toString(),
      icon: Clock,
      description: 'siap keluar',
      priority: mockData.gateStats.pendingExit > 5 ? 'high' as const : 'normal' as const,
    },
    {
      title: 'Waktu Loading',
      value: `${mockData.gateStats.averageLoadTime}m`,
      icon: Timer,
      description: 'rata-rata loading',
      status: {
        label: mockData.gateStats.averageLoadTime <= 120 ? 'Good' : 'Slow',
        variant: mockData.gateStats.averageLoadTime <= 120 ? 'default' as const : 'secondary' as const
      },
    },
    {
      title: 'Compliance Rate',
      value: `${mockData.gateStats.complianceRate}%`,
      icon: Shield,
      description: 'kepatuhan prosedur',
      status: {
        label: mockData.gateStats.complianceRate >= 90 ? 'Excellent' : 'Good',
        variant: 'default' as const
      },
    },
  ];

  const handleVehicleAction = (vehicleId: string, action: string) => {
    console.log('Vehicle action:', { vehicleId, action });
    // Implementation would handle the specific action
  };

  const actionItems = [
    {
      id: 'gate-check-new',
      title: 'Gate Check Baru',
      description: 'Catat kendaraan masuk/keluar',
      icon: Truck,
      onClick: () => window.location.href = '/dashboard/satpam/gate-check',
      color: 'primary' as const,
      badge: mockData.gateStats.pendingExit > 0 ? {
        label: `${mockData.gateStats.pendingExit} pending`,
        variant: 'destructive' as const
      } : undefined,
    },
    {
      id: 'qr-scanner',
      title: 'Scan QR Code',
      description: 'Scan DO atau kendaraan',
      icon: QrCode,
      onClick: () => window.location.href = '/dashboard/satpam/gate-check',
      color: 'secondary' as const,
    },
    {
      id: 'vehicle-logs',
      title: 'Log Kendaraan',
      description: 'Riwayat masuk/keluar',
      icon: List,
      onClick: () => window.location.href = '/dashboard/satpam/gate-check?tab=history',
      color: 'default' as const,
    },
    {
      id: 'daily-report',
      title: 'Laporan Harian',
      description: 'Generate laporan harian',
      icon: Calendar,
      onClick: () => console.log('Daily report'),
      color: 'default' as const,
    },
    {
      id: 'photo-documentation',
      title: 'Dokumentasi',
      description: 'Foto kendaraan & muatan',
      icon: Camera,
      onClick: () => window.location.href = '/dashboard/satpam/gate-check',
      color: 'default' as const,
    },
    {
      id: 'monitoring',
      title: 'Monitoring',
      description: 'Real-time vehicle tracking',
      icon: Activity,
      onClick: () => window.location.href = '/dashboard/satpam/gate-check?tab=active-vehicles',
      color: 'default' as const,
    },
  ];

  if (dashboard.loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Loading gate monitoring...</span>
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
              <h1 className="text-3xl font-bold text-gray-900">Satpam Dashboard</h1>
              <div className="flex items-center space-x-2">
                {dashboard.isWebSocketConnected ? (
                  <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                    <Wifi className="h-3 w-3 mr-1" />
                    Live Monitoring
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50">
                    <WifiOff className="h-3 w-3 mr-1" />
                    Offline Mode
                  </Badge>
                )}
              </div>
            </div>
            <p className="text-gray-600 mt-1">Real-time gate monitoring and truck tracking</p>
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

        {/* Vehicle Tracker - Main Feature */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <VehicleTracker
            title="Tracking Kendaraan Aktif"
            description="Monitor real-time status kendaraan di area estate"
            vehicles={mockData.vehiclesActive}
            onVehicleAction={handleVehicleAction}
          />
        </motion.div>

        {/* Recent Activity and Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <ActivityFeed
              title="Aktivitas Gate Check"
              description="Log aktivitas dan event terbaru"
              activities={mockData.activities}
              maxItems={6}
              onViewAll={() => console.log('View all activities')}
              onRefresh={() => console.log('Refresh activities')}
            />
          </motion.div>

          {/* Alert Center */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                  <span>Alert Center</span>
                </CardTitle>
                <CardDescription>
                  Peringatan dan masalah yang perlu ditangani
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {mockData.alerts.length === 0 ? (
                    <div className="text-center py-6 text-gray-500">
                      <Shield className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm">Tidak ada alert aktif</p>
                    </div>
                  ) : (
                    mockData.alerts.map((alert, index) => (
                      <motion.div
                        key={alert.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className={`p-4 border-l-4 rounded-r-lg ${
                          alert.severity === 'error' ? 'border-l-red-400 bg-red-50' :
                          alert.severity === 'warning' ? 'border-l-yellow-400 bg-yellow-50' :
                          'border-l-blue-400 bg-blue-50'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start space-x-3 flex-1">
                            <div className={`p-2 rounded-full ${
                              alert.severity === 'error' ? 'bg-red-100' :
                              alert.severity === 'warning' ? 'bg-yellow-100' :
                              'bg-blue-100'
                            }`}>
                              {alert.type === 'OVERTIME' ? (
                                <Timer className={`h-4 w-4 ${
                                  (alert.severity as string) === 'error' ? 'text-red-600' :
                                  (alert.severity as string) === 'warning' ? 'text-yellow-600' :
                                  'text-blue-600'
                                }`} />
                              ) : (
                                <AlertTriangle className={`h-4 w-4 ${
                                  (alert.severity as string) === 'error' ? 'text-red-600' :
                                  (alert.severity as string) === 'warning' ? 'text-yellow-600' :
                                  'text-blue-600'
                                }`} />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <p className="font-medium text-gray-900">{alert.vehicleNumber}</p>
                                <Badge 
                                  variant={alert.severity === 'error' ? 'destructive' : 'secondary'}
                                  className="text-xs"
                                >
                                  {alert.type}
                                </Badge>
                              </div>
                              <p className="text-sm text-gray-700 mb-2">{alert.message}</p>
                              <div className="text-xs text-gray-600 space-y-1">
                                <p><span className="font-medium">Driver:</span> {alert.driver}</p>
                                {alert.duration && (
                                  <p><span className="font-medium">Duration:</span> {Math.floor(alert.duration / 60)}h {alert.duration % 60}m</p>
                                )}
                                {alert.discrepancy && (
                                  <p><span className="font-medium">Discrepancy:</span> {formatWeight(Math.abs(alert.discrepancy))} {alert.discrepancy > 0 ? 'over' : 'under'}</p>
                                )}
                              </div>
                              <p className="text-xs text-gray-500 mt-2">
                                {formatRelativeTime(alert.timestamp)}
                              </p>
                            </div>
                          </div>
                          <div className="flex space-x-2 ml-4">
                            <Button size="sm" variant="outline">
                              Resolve
                            </Button>
                            <Button 
                              size="sm" 
                              variant={alert.severity === 'error' ? 'destructive' : 'secondary'}
                            >
                              Action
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
            title="Aksi Cepat Satpam"
            description="Tools operasional gate check dan monitoring"
            actions={actionItems}
            columns={6}
            size="medium"
          />
        </motion.div>

        {/* Today's Summary */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2 text-blue-800">
                <BarChart3 className="h-5 w-5" />
                <span>Ringkasan Operasional Hari Ini</span>
              </CardTitle>
              <CardDescription className="text-blue-700">
                Statistik gate check dan performa operasional
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-800 mb-1">
                    {mockData.gateStats.complianceRate}%
                  </div>
                  <p className="text-sm text-blue-600 mb-2">Compliance Rate</p>
                  <div className="w-full bg-blue-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${mockData.gateStats.complianceRate}%` }}
                    />
                  </div>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900 mb-1">
                    {mockData.gateStats.todayEntries - mockData.gateStats.todayExits}
                  </div>
                  <p className="text-sm text-gray-600">Net Vehicles</p>
                  <p className="text-xs text-blue-600 font-medium mt-1">
                    {mockData.gateStats.todayEntries} in, {mockData.gateStats.todayExits} out
                  </p>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900 mb-1">
                    {mockData.gateStats.averageLoadTime}m
                  </div>
                  <p className="text-sm text-gray-600">Avg Load Time</p>
                  <p className={`text-xs font-medium mt-1 ${
                    mockData.gateStats.averageLoadTime <= 120 ? 'text-green-600' : 'text-yellow-600'
                  }`}>
                    {mockData.gateStats.averageLoadTime <= 120 ? 'Within target' : 'Above target'}
                  </p>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900 mb-1">
                    {mockData.alerts.length}
                  </div>
                  <p className="text-sm text-gray-600">Active Alerts</p>
                  <p className="text-xs text-gray-500">
                    {mockData.alerts.filter(a => a.severity === 'error').length} critical
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
  );
}

export default function SatpamDashboardPage() {
  return (
    <ProtectedRoute
      allowedRoles={['satpam']}
      requiredPermissions={[PERMISSIONS.GATE_CHECK_READ, PERMISSIONS.GATE_CHECK_CREATE]}
    >
      <DashboardLayout
        title="Gate Check Dashboard"
        description="Monitoring truck dan gate control"
        breadcrumbItems={[
          { label: 'Satpam', href: '/dashboard/satpam' },
          { label: 'Gate Operations' }
        ]}
      >
        <SatpamDashboardContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}