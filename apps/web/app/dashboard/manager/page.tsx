'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { 
  TrendingUp, 
  Users, 
  FileText, 
  Settings,
  BarChart3,
  PieChart,
  Download,
  Eye,
  MapPin,
  Target,
  Activity,
  AlertTriangle
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PERMISSIONS } from '@/types/auth';
import { formatWeight, formatCurrency, formatDate } from '@/lib/utils';
import { AssignedAreaManager } from '@/components/dashboard/assigned-area-manager';
import { useAuth } from '@/hooks/use-auth';

// Division-focused data for Manager dashboard
const mockDivisionData = {
  divisionSummary: [
    {
      id: '1',
      name: 'Divisi A',
      estate: 'Estate Sumber Jaya',
      todayHarvest: 9200,
      workers: 45,
      mandors: 3,
      efficiency: 92,
      blocks: { total: 28, completed: 26 },
      status: 'excellent',
      lastUpdate: new Date(Date.now() - 5 * 60 * 1000),
    },
    {
      id: '2', 
      name: 'Divisi B',
      estate: 'Estate Sumber Jaya',
      todayHarvest: 8100,
      workers: 38,
      mandors: 3,
      efficiency: 85,
      blocks: { total: 24, completed: 21 },
      status: 'good',
      lastUpdate: new Date(Date.now() - 12 * 60 * 1000),
    },
    {
      id: '3',
      name: 'Divisi C', 
      estate: 'Estate Makmur',
      todayHarvest: 7500,
      workers: 42,
      mandors: 2,
      efficiency: 88,
      blocks: { total: 22, completed: 20 },
      status: 'good',
      lastUpdate: new Date(Date.now() - 8 * 60 * 1000),
    },
    {
      id: '4',
      name: 'Divisi D',
      estate: 'Estate Sejahtera', 
      todayHarvest: 6800,
      workers: 35,
      mandors: 2,
      efficiency: 82,
      blocks: { total: 20, completed: 17 },
      status: 'needs_attention',
      lastUpdate: new Date(Date.now() - 25 * 60 * 1000),
    },
  ],
  dailyTargets: {
    totalTarget: 32000,
    achieved: 31600,
    percentage: 98.8,
  },
  pendingActions: [
    {
      id: '1',
      type: 'approval',
      title: 'Data panen Divisi B menunggu approval',
      description: '15 data panen dari 3 mandor',
      division: 'Divisi B',
      urgency: 'medium',
      timeAgo: '25 menit lalu',
    },
    {
      id: '2',
      type: 'issue',
      title: 'Kekurangan karyawan di Divisi D',
      description: '3 karyawan absen, produktivitas menurun',
      division: 'Divisi D',
      urgency: 'high', 
      timeAgo: '1 jam lalu',
    },
    {
      id: '3',
      type: 'quality',
      title: 'Grade C meningkat di Divisi C',
      description: 'Perlu evaluasi SOP panen',
      division: 'Divisi C',
      urgency: 'medium',
      timeAgo: '2 jam lalu',
    },
  ],
  quickStats: {
    totalWorkers: 160,
    totalMandors: 10,
    avgEfficiency: 87,
    completionRate: 87.2,
  },
};

function ManagerDashboardContent() {
  const { user } = useAuth();
  
  const divisionStats = [
    {
      title: 'Total Divisi',
      value: mockDivisionData.divisionSummary.length.toString(),
      icon: MapPin,
      color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400',
      change: '4 Divisi Aktif',
      changeType: 'neutral' as 'neutral' | 'increase' | 'decrease',
    },
    {
      title: 'Target Panen Hari Ini',
      value: `${mockDivisionData.dailyTargets.percentage}%`,
      icon: Target,
      color: 'text-green-600 bg-green-100 dark:bg-green-900/20 dark:text-green-400',
      change: `${formatWeight(mockDivisionData.dailyTargets.achieved)} tercapai`,
      changeType: 'increase' as 'neutral' | 'increase' | 'decrease',
    },
    {
      title: 'Total Karyawan',
      value: mockDivisionData.quickStats.totalWorkers.toString(),
      icon: Users,
      color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/20 dark:text-purple-400',
      change: `${mockDivisionData.quickStats.totalMandors} mandor`,
      changeType: 'neutral' as 'neutral' | 'increase' | 'decrease',
    },
    {
      title: 'Efisiensi Rata-rata',
      value: `${mockDivisionData.quickStats.avgEfficiency}%`,
      icon: Activity,
      color: 'text-orange-600 bg-orange-100 dark:bg-orange-900/20 dark:text-orange-400',
      change: `${mockDivisionData.quickStats.completionRate}% completion`,
      changeType: 'increase' as 'neutral' | 'increase' | 'decrease',
    },
  ];

  const getDivisionStatusColor = (status: string) => {
    switch (status) {
      case 'excellent':
        return 'text-green-700 bg-green-100 dark:text-green-400 dark:bg-green-900/20';
      case 'good':
        return 'text-blue-700 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/20';
      case 'needs_attention':
        return 'text-yellow-700 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/20';
      case 'critical':
        return 'text-red-700 bg-red-100 dark:text-red-400 dark:bg-red-900/20';
      default:
        return 'text-gray-700 bg-gray-100 dark:text-gray-400 dark:bg-gray-900/20';
    }
  };

  const getDivisionStatusLabel = (status: string) => {
    switch (status) {
      case 'excellent':
        return 'Sangat Baik';
      case 'good':
        return 'Baik';
      case 'needs_attention':
        return 'Perlu Perhatian';
      case 'critical':
        return 'Kritis';
      default:
        return 'Normal';
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'high':
        return 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20';
      case 'medium':
        return 'border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-900/20';
      case 'low':
        return 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20';
      default:
        return 'border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900/20';
    }
  };

  return (
      <div className="space-y-6">
        {/* Division Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {divisionStats.map((stat, index) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
            >
              <Card className="hover:shadow-lg transition-shadow duration-300">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                      <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                      <p className={`text-xs mt-1 ${
                        stat.changeType === 'increase' ? 'text-green-600 dark:text-green-400' : 
                        stat.changeType === 'decrease' ? 'text-red-600 dark:text-red-400' : 
                        'text-muted-foreground'
                      }`}>
                        {stat.change}
                      </p>
                    </div>
                    <div className={`p-3 rounded-full ${stat.color}`}>
                      <stat.icon className="h-6 w-6" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Division Management Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Manajemen Divisi</CardTitle>
              <CardDescription>
                Monitoring real-time status dan performa divisi yang dikelola
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {mockDivisionData.divisionSummary.map((division, index) => (
                  <motion.div
                    key={division.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                    className="p-4 border border-border rounded-lg hover:shadow-md transition-all duration-300"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h4 className="font-semibold text-foreground">{division.name}</h4>
                        <p className="text-sm text-muted-foreground">{division.estate}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge className={getDivisionStatusColor(division.status)}>
                          {getDivisionStatusLabel(division.status)}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {division.efficiency}%
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4 mb-3">
                      <div className="text-center">
                        <div className="text-lg font-bold text-foreground">{formatWeight(division.todayHarvest)}</div>
                        <div className="text-xs text-muted-foreground">Panen Hari Ini</div>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-bold text-foreground">{division.workers}</div>
                        <div className="text-xs text-muted-foreground">Karyawan</div>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-bold text-foreground">{division.blocks.completed}/{division.blocks.total}</div>
                        <div className="text-xs text-muted-foreground">Blok Selesai</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{division.mandors} mandor aktif</span>
                      <span>Update: {formatDate(division.lastUpdate, { timeStyle: 'short' })}</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Assigned Area Manager */}
        {user && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.6 }}
          >
            <AssignedAreaManager userId={user.id} />
          </motion.div>
        )}

        {/* Pending Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.7 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <AlertTriangle className="h-5 w-5" />
                <span>Tindakan Pending</span>
              </CardTitle>
              <CardDescription>
                Aksi yang memerlukan perhatian segera per divisi
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockDivisionData.pendingActions.map((action) => (
                  <div
                    key={action.id}
                    className={`p-4 border rounded-lg ${getUrgencyColor(action.urgency)}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <Badge variant="outline" className="text-xs">
                            {action.division}
                          </Badge>
                          <Badge className={action.urgency === 'high' ? 'bg-red-600' : 'bg-yellow-600'}>
                            {action.urgency === 'high' ? 'Urgent' : 'Medium'}
                          </Badge>
                        </div>
                        <h4 className="font-medium text-foreground">{action.title}</h4>
                        <p className="text-sm text-muted-foreground mb-2">{action.description}</p>
                        <p className="text-xs text-muted-foreground">{action.timeAgo}</p>
                      </div>
                      <Button size="sm" variant="outline">
                        <Eye className="h-3 w-3 mr-1" />
                        Handle
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Quick Division Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.8 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Aksi Cepat Divisi</CardTitle>
              <CardDescription>
                Manajemen cepat untuk operasional divisi
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Button className="h-20 flex flex-col space-y-2 bg-green-600 hover:bg-green-700">
                  <BarChart3 className="h-6 w-6" />
                  <span>Analisis Divisi</span>
                </Button>
                <Button variant="outline" className="h-20 flex flex-col space-y-2">
                  <Users className="h-6 w-6" />
                  <span>Kelola Mandor</span>
                </Button>
                <Button variant="outline" className="h-20 flex flex-col space-y-2">
                  <Activity className="h-6 w-6" />
                  <span>Monitor Blok</span>
                </Button>
                <Button variant="outline" className="h-20 flex flex-col space-y-2">
                  <FileText className="h-6 w-6" />
                  <span>Laporan Divisi</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
  );
}

export default function ManagerDashboardPage() {
  return (
    <ProtectedRoute
      allowedRoles={['manager']}
      requiredPermissions={[PERMISSIONS.REPORT_VIEW]}
    >
      <DashboardLayout
        title="Manager Dashboard"
        description="Manajemen operasional divisi dan monitoring performa harian"
        breadcrumbItems={[
          { label: 'Manager', href: '/dashboard/manager' },
          { label: 'Dashboard' }
        ]}
      >
        <ManagerDashboardContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}