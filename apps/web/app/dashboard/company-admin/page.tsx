'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MapPin, Grid3x3, Square, Users, UserCog, TrendingUp, Plus, Eye } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useEffect, useState } from 'react';
import { mockCompanyDataService } from '@/lib/data/mock-company-data';
import { Estate, Divisi, Block, PERMISSIONS } from '@/types/auth';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';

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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.companyId) {
      loadDashboardData();
    }
  }, [user]);

  const loadDashboardData = async () => {
    if (!user?.companyId) return;

    try {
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
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard Company Admin</h1>
          <p className="text-gray-600 mt-1">
            Kelola master data untuk <span className="font-semibold">{safeRender(user?.company)}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-500">Perusahaan</p>
          <p className="text-sm font-medium text-gray-900">{safeRender(user?.company)}</p>
        </div>
      </div>

      {/* Company Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <Card>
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

        <Card>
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

        <Card>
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

        <Card>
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

        <Card>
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

        <Card>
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