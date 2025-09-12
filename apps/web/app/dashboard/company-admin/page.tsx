'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  MapPin, 
  Grid3x3, 
  Square, 
  Users, 
  UserCog, 
  TrendingUp, 
  Plus, 
  Eye, 
  RefreshCw, 
  Activity,
  Wifi,
  WifiOff,
  Clock,
  BarChart3
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useCallback, useState } from 'react';
import { mockCompanyDataService } from '@/lib/data/mock-company-data';
import { Estate, Divisi, Block, PERMISSIONS } from '@/types/auth';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { usePureWebSocketDashboard } from '@/hooks/use-pure-websocket-dashboard';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

// Safe rendering utility
const safeRender = (value: any): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return '';
};

interface CompanyStats {
  totalEstates: number;
  totalDivisions: number;
  totalBlocks: number;
  totalEmployees: number;
  totalUsers: number;
  totalArea: number;
}

function CompanyAdminDashboardContent() {
  const { user } = useAuth();
  const [stats, setStats] = useState<CompanyStats | null>(null);
  const [estates, setEstates] = useState<Estate[]>([]);
  const [recentDivisions, setRecentDivisions] = useState<Divisi[]>([]);
  const [recentBlocks, setRecentBlocks] = useState<Block[]>([]);

  // Enhanced dashboard data loader with performance tracking
  const loadDashboardData = useCallback(async () => {
    if (!user?.companyId) return;

    // Load estates for the company
    const estatesData = await mockCompanyDataService.getEstatesByCompany(user.companyId);
    setEstates(estatesData);

    // Load divisions for the company
    const divisionsData = await mockCompanyDataService.getDivisionsByCompany(user.companyId);
    setRecentDivisions(divisionsData.slice(-5)); // Latest 5

    // Load blocks for the company
    const blocksData = await mockCompanyDataService.getBlocksByCompany(user.companyId);
    setRecentBlocks(blocksData.slice(-5)); // Latest 5

    // Calculate stats
    const totalArea = estatesData.reduce((sum, estate) => sum + (Number(estate.area) || 0), 0);
    
    const companyStats: CompanyStats = {
      totalEstates: estatesData.length,
      totalDivisions: divisionsData.length,
      totalBlocks: blocksData.length,
      totalEmployees: 45, // Mock data
      totalUsers: 12, // Mock data
      totalArea: totalArea,
    };

    setStats(companyStats);
  }, [user?.companyId]);

  // Use Pure WebSocket Dashboard - no polling, only real-time updates
  const dashboard = usePureWebSocketDashboard(loadDashboardData, {
    role: 'company_admin',
    channels: ['WEB_DASHBOARD', 'COMPANY_ADMIN', 'COMPANY_MANAGEMENT', 'EMPLOYEE_MANAGEMENT'],
    enableInitialLoad: true,
    enableCaching: true,
    enableNotifications: true,
    autoReconnect: true,
    performanceLogging: true,
  });

  if (dashboard.loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Loading dashboard data...</span>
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
    <div className="space-y-6">
      {/* Enhanced Header with real-time status */}
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center space-x-3">
            <h1 className="text-3xl font-bold text-gray-900">Dashboard Company Admin</h1>
            <div className="flex items-center space-x-2">
              {dashboard.isWebSocketConnected ? (
                <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                  <Wifi className="h-3 w-3 mr-1" />
                  Live
                </Badge>
              ) : (
                <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50">
                  <WifiOff className="h-3 w-3 mr-1" />
                  Offline
                </Badge>
              )}
            </div>
          </div>
          <p className="text-gray-600 mt-1">
            Kelola master data untuk <span className="font-semibold">{safeRender(user?.company)}</span>
          </p>
          {dashboard.lastUpdate && (
            <p className="text-xs text-gray-500 mt-1 flex items-center">
              <Clock className="h-3 w-3 mr-1" />
              Last updated: {dashboard.lastUpdate.toLocaleTimeString()}
            </p>
          )}
        </div>
        <div className="flex items-center space-x-3">
          <div className="text-right">
            <p className="text-sm text-gray-500">Perusahaan</p>
            <p className="text-sm font-medium text-gray-900">{safeRender(user?.company)}</p>
          </div>
          <div className="flex flex-col space-y-1">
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
      </div>

      {/* Enhanced Company Overview Stats with animations */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Estate</CardTitle>
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalEstates || 0}</div>
              <p className="text-xs text-muted-foreground">
                {Number(stats?.totalArea || 0).toLocaleString('id-ID')} ha
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Divisi</CardTitle>
              <Grid3x3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalDivisions || 0}</div>
              <p className="text-xs text-muted-foreground">
                Pembagian wilayah
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Blok</CardTitle>
              <Square className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalBlocks || 0}</div>
              <p className="text-xs text-muted-foreground">
                Unit panen
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
        >
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Karyawan</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalEmployees || 0}</div>
              <p className="text-xs text-muted-foreground">
                Pekerja aktif
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">User Sistem</CardTitle>
              <UserCog className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalUsers || 0}</div>
              <p className="text-xs text-muted-foreground">
                Akun aktif
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Produktivitas</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">94.5%</div>
              <p className="text-xs text-muted-foreground">
                Rata-rata bulan ini
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Kelola Master Data</CardTitle>
          <CardDescription>
            Tindakan umum untuk pengelolaan data perusahaan
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Button asChild className="h-auto py-4 px-6">
              <Link href="/dashboard/company-admin/estates">
                <div className="text-center">
                  <MapPin className="h-8 w-8 mx-auto mb-2" />
                  <p className="font-medium">Kelola Estate</p>
                  <p className="text-xs opacity-75">Tambah/edit estate</p>
                </div>
              </Link>
            </Button>

            <Button asChild variant="outline" className="h-auto py-4 px-6">
              <Link href="/dashboard/company-admin/divisions">
                <div className="text-center">
                  <Grid3x3 className="h-8 w-8 mx-auto mb-2" />
                  <p className="font-medium">Kelola Divisi</p>
                  <p className="text-xs opacity-75">Atur pembagian area</p>
                </div>
              </Link>
            </Button>

            <Button asChild variant="outline" className="h-auto py-4 px-6">
              <Link href="/dashboard/company-admin/blocks">
                <div className="text-center">
                  <Square className="h-8 w-8 mx-auto mb-2" />
                  <p className="font-medium">Kelola Blok</p>
                  <p className="text-xs opacity-75">Manajemen blok panen</p>
                </div>
              </Link>
            </Button>

            <Button asChild variant="outline" className="h-auto py-4 px-6">
              <Link href="/dashboard/company-admin/employees">
                <div className="text-center">
                  <Users className="h-8 w-8 mx-auto mb-2" />
                  <p className="font-medium">Kelola Karyawan</p>
                  <p className="text-xs opacity-75">Data pekerja</p>
                </div>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Estates List */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Estate</CardTitle>
              <CardDescription>
                Daftar estate dalam perusahaan
              </CardDescription>
            </div>
            <Button asChild size="sm">
              <Link href="/dashboard/company-admin/estates">
                <Plus className="h-4 w-4 mr-2" />
                Tambah
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {estates.map((estate) => (
                <div key={estate.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                      <MapPin className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{safeRender(estate.name)}</p>
                      <p className="text-sm text-gray-500">{safeRender(estate.code)}</p>
                      {estate.area && (
                        <p className="text-xs text-gray-400">
                          {Number(estate.area || 0).toLocaleString('id-ID')} ha
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge variant={estate.isActive ? "default" : "secondary"}>
                    {estate.isActive ? 'Aktif' : 'Tidak Aktif'}
                  </Badge>
                </div>
              ))}
              {estates.length === 0 && (
                <p className="text-gray-500 text-center py-4">
                  Belum ada estate yang terdaftar
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Divisions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Divisi Terbaru</CardTitle>
              <CardDescription>
                5 divisi yang baru dibuat
              </CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/company-admin/divisions">
                <Eye className="h-4 w-4 mr-2" />
                Lihat Semua
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentDivisions.map((division) => (
                <div key={division.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                      <Grid3x3 className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{safeRender(division.name)}</p>
                      <p className="text-sm text-gray-500">{safeRender(division.code)}</p>
                      {division.area && (
                        <p className="text-xs text-gray-400">
                          {Number(division.area || 0).toLocaleString('id-ID')} ha
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge variant={division.isActive ? "default" : "secondary"}>
                    {division.isActive ? 'Aktif' : 'Tidak Aktif'}
                  </Badge>
                </div>
              ))}
              {recentDivisions.length === 0 && (
                <p className="text-gray-500 text-center py-4">
                  Belum ada divisi yang terdaftar
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Blocks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Blok Terbaru</CardTitle>
              <CardDescription>
                5 blok yang baru dibuat
              </CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/company-admin/blocks">
                <Eye className="h-4 w-4 mr-2" />
                Lihat Semua
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentBlocks.map((block) => (
                <div key={block.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                      <Square className="h-5 w-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{safeRender(block.name)}</p>
                      <p className="text-sm text-gray-500">{safeRender(block.code)}</p>
                      <div className="flex items-center space-x-2 text-xs text-gray-400">
                        {block.area && (
                          <span>{Number(block.area || 0).toLocaleString('id-ID')} ha</span>
                        )}
                        {block.palmCount && (
                          <span>• {Number(block.palmCount || 0).toLocaleString('id-ID')} pohon</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <Badge variant={block.isActive ? "default" : "secondary"}>
                    {block.isActive ? 'Aktif' : 'Tidak Aktif'}
                  </Badge>
                </div>
              ))}
              {recentBlocks.length === 0 && (
                <p className="text-gray-500 text-center py-4">
                  Belum ada blok yang terdaftar
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function CompanyAdminDashboardPage() {
  return (
    <ProtectedRoute
      allowedRoles={['company_admin']}
      requiredPermissions={[PERMISSIONS.COMPANY_ADMIN_ALL]}
    >
      <DashboardLayout
        title="Dashboard Company Admin"
        description="Kelola master data perusahaan"
        breadcrumbItems={[
          { label: 'Company Admin', href: '/dashboard/company-admin' },
          { label: 'Dashboard' }
        ]}
      >
        <CompanyAdminDashboardContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}