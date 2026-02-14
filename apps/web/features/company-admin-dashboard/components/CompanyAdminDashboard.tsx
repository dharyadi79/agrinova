'use client';

import React, { useMemo } from 'react';
import { gql } from 'graphql-tag';
import { useQuery } from '@apollo/client/react';
import { RoleDashboardProps } from '@/features/dashboard/types/dashboard';
import { CompanyAdminDashboardLayout } from '@/components/layouts/role-layouts/CompanyAdminDashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Building,
  Users,
  Activity,
  TrendingUp,
  MapPin,
  UserCheck,
  BarChart3,
  Building2,
  FileText
} from 'lucide-react';
import { HarvestStatus } from '@/gql/graphql';

interface CompanyNode {
  id: string;
  name: string;
  code?: string | null;
}

interface EstateNode {
  id: string;
  name: string;
  companyId: string;
  createdAt?: string;
  company?: CompanyNode | null;
}

interface DivisionNode {
  id: string;
  name: string;
  code?: string | null;
  estateId: string;
  createdAt?: string;
  estate?: {
    id: string;
    name: string;
    company?: CompanyNode | null;
  } | null;
}

interface UserNode {
  id: string;
  username: string;
  name?: string | null;
  role: string;
  isActive: boolean;
  createdAt?: string;
}

interface HarvestRecordNode {
  id: string;
  status: string;
  beratTbs?: number | null;
  createdAt?: string;
  mandor?: {
    id: string;
    name?: string | null;
  } | null;
  block?: {
    id: string;
    name?: string | null;
  } | null;
}

type ActivityItem = {
  id: string;
  title: string;
  description: string;
  time: string;
  sortTimestamp: number;
  icon: typeof UserCheck;
};

const GET_COMPANY_CONTEXT = gql`
  query GetCompanyContextForDashboard {
    companies(page: 1, limit: 100) {
      data {
        id
        name
        code
      }
    }
  }
`;

const GET_ESTATES = gql`
  query GetEstatesForDashboard {
    estates {
      id
      name
      companyId
      createdAt
      company {
        id
        name
      }
    }
  }
`;

const GET_DIVISIONS = gql`
  query GetDivisionsForDashboard {
    divisions {
      id
      name
      code
      estateId
      createdAt
      estate {
        id
        name
        company {
          id
          name
        }
      }
    }
  }
`;

const GET_USERS = gql`
  query GetUsersForDashboard($companyId: String, $isActive: Boolean, $limit: Int, $offset: Int) {
    users(companyId: $companyId, isActive: $isActive, limit: $limit, offset: $offset) {
      totalCount
      users {
        id
        username
        name
        role
        isActive
        createdAt
      }
    }
  }
`;

const GET_HARVEST_BY_STATUS = gql`
  query GetHarvestByStatusForDashboard($status: HarvestStatus!) {
    harvestRecordsByStatus(status: $status) {
      id
      status
      beratTbs
      createdAt
      mandor {
        id
        name
      }
      block {
        id
        name
      }
    }
  }
`;

function toTimestamp(value?: string | null): number {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatRelativeTime(value?: string | null): string {
  const timestamp = toTimestamp(value);
  if (!timestamp) return 'Waktu tidak diketahui';

  const diffMs = Date.now() - timestamp;
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diffMs < minute) return 'Baru saja';
  if (diffMs < hour) return `${Math.floor(diffMs / minute)} menit lalu`;
  if (diffMs < day) return `${Math.floor(diffMs / hour)} jam lalu`;
  return `${Math.floor(diffMs / day)} hari lalu`;
}

function formatWeightKg(kg: number): string {
  if (!Number.isFinite(kg) || kg <= 0) return '0,00 ton';
  return `${(kg / 1000).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ton`;
}

// Company Admin Dashboard Widgets
function CompanyOverviewWidget({
  companyName,
  activeEstates,
  totalDivisions,
}: {
  companyName: string;
  activeEstates: number;
  totalDivisions: number;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Ringkasan Perusahaan</CardTitle>
        <Building className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{companyName}</div>
        <p className="text-xs text-muted-foreground">
          Cakupan perusahaan aktif
        </p>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-lg font-semibold text-orange-600">{activeEstates}</div>
            <div className="text-xs text-gray-600">Estate Aktif</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-green-600">{totalDivisions}</div>
            <div className="text-xs text-gray-600">Total Divisi</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function EmployeeStatsWidget({
  totalUsers,
  activeUsers,
  inactiveUsers,
}: {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Statistik Karyawan</CardTitle>
        <Users className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">Total Karyawan</span>
            <Badge variant="outline" className="bg-blue-50 text-blue-700">{totalUsers}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Pengguna Aktif</span>
            <Badge variant="outline" className="bg-green-50 text-green-700">{activeUsers}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Pengguna Nonaktif</span>
            <Badge variant="outline" className="bg-orange-50 text-orange-700">{inactiveUsers}</Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ProductionStatsWidget({
  totalApprovedWeightKg,
  avgWeightPerApprovedKg,
  growthPercentage,
  pendingApprovals,
}: {
  totalApprovedWeightKg: number;
  avgWeightPerApprovedKg: number;
  growthPercentage: number | null;
  pendingApprovals: number;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Ringkasan Produksi</CardTitle>
        <TrendingUp className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{formatWeightKg(totalApprovedWeightKg)}</div>
        <p className="text-xs text-muted-foreground">
          Volume panen yang disetujui
        </p>
        <div className="mt-4 space-y-2">
          <div className="flex items-center text-sm">
            <Activity className="h-3 w-3 text-green-500 mr-2" />
            <span>Rata-rata per persetujuan: {formatWeightKg(avgWeightPerApprovedKg)}</span>
          </div>
          <div className="flex items-center text-sm">
            <TrendingUp className="h-3 w-3 text-blue-500 mr-2" />
            <span>
              {growthPercentage === null
                ? 'Pertumbuhan: belum ada baseline bulan lalu'
                : `Pertumbuhan: ${growthPercentage >= 0 ? '+' : ''}${growthPercentage.toFixed(1)}% dari bulan lalu`}
            </span>
          </div>
          <div className="flex items-center text-sm">
            <UserCheck className="h-3 w-3 text-orange-500 mr-2" />
            <span>Menunggu persetujuan: {pendingApprovals}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SystemHealthWidget({
  masterDataOk,
  userServiceOk,
  harvestServiceOk,
}: {
  masterDataOk: boolean;
  userServiceOk: boolean;
  harvestServiceOk: boolean;
}) {
  const allHealthy = masterDataOk && userServiceOk && harvestServiceOk;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Kesehatan Sistem</CardTitle>
        <Activity className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">API Master Data</span>
            <Badge variant="outline" className={masterDataOk ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}>
              {masterDataOk ? 'Sehat' : 'Gangguan'}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Layanan Pengguna</span>
            <Badge variant="outline" className={userServiceOk ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}>
              {userServiceOk ? 'Sehat' : 'Gangguan'}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Layanan Panen</span>
            <Badge variant="outline" className={harvestServiceOk ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'}>
              {harvestServiceOk ? 'Sehat' : 'Parsial'}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Keseluruhan</span>
            <Badge variant="outline" className={allHealthy ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'}>
              {allHealthy ? 'Operasional' : 'Menurun'}
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function RecentActivitiesWidget({ activities }: { activities: ActivityItem[] }) {
  return (
    <Card className="col-span-2">
      <CardHeader>
        <CardTitle>Aktivitas Terbaru Perusahaan</CardTitle>
        <CardDescription>Aktivitas terbaru dari pengguna, struktur, dan alur panen</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {activities.length === 0 && (
            <p className="text-sm text-muted-foreground">Belum ada aktivitas terbaru.</p>
          )}
          {activities.map((activity) => {
            const ActivityIcon = activity.icon;
            return (
              <div key={activity.id} className="flex items-start space-x-4">
                <div className="rounded-full p-2 bg-orange-100">
                  <ActivityIcon className="h-4 w-4 text-orange-600" />
                </div>
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-medium leading-none">
                    {activity.title}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {activity.description}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {activity.time}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// Main Company Admin Dashboard Component
function CompanyAdminDashboard({ user }: RoleDashboardProps) {
  const { data: companyData, loading: companyLoading, error: companyError, refetch: refetchCompanies } = useQuery<{
    companies: { data: CompanyNode[] };
  }>(GET_COMPANY_CONTEXT, {
    fetchPolicy: 'cache-and-network',
  });

  const companyIdFromUser =
    (user as any)?.companyId ||
    (user as any)?.company?.id ||
    (user as any)?.companies?.[0]?.id ||
    null;

  const currentCompanyId = companyIdFromUser || companyData?.companies?.data?.[0]?.id || null;

  const { data: estatesData, loading: estatesLoading, error: estatesError, refetch: refetchEstates } = useQuery<{
    estates: EstateNode[];
  }>(GET_ESTATES, {
    fetchPolicy: 'cache-and-network',
  });

  const { data: divisionsData, loading: divisionsLoading, error: divisionsError, refetch: refetchDivisions } = useQuery<{
    divisions: DivisionNode[];
  }>(GET_DIVISIONS, {
    fetchPolicy: 'cache-and-network',
  });

  const { data: totalUsersData, loading: totalUsersLoading, error: totalUsersError, refetch: refetchTotalUsers } = useQuery<{
    users: { totalCount: number; users: UserNode[] };
  }>(GET_USERS, {
    variables: {
      companyId: currentCompanyId || undefined,
      limit: 1,
      offset: 0,
    },
    fetchPolicy: 'cache-and-network',
  });

  const { data: activeUsersData, loading: activeUsersLoading, error: activeUsersError, refetch: refetchActiveUsers } = useQuery<{
    users: { totalCount: number; users: UserNode[] };
  }>(GET_USERS, {
    variables: {
      companyId: currentCompanyId || undefined,
      isActive: true,
      limit: 1,
      offset: 0,
    },
    fetchPolicy: 'cache-and-network',
  });

  const { data: inactiveUsersData, loading: inactiveUsersLoading, error: inactiveUsersError, refetch: refetchInactiveUsers } = useQuery<{
    users: { totalCount: number; users: UserNode[] };
  }>(GET_USERS, {
    variables: {
      companyId: currentCompanyId || undefined,
      isActive: false,
      limit: 1,
      offset: 0,
    },
    fetchPolicy: 'cache-and-network',
  });

  const { data: recentUsersData, loading: recentUsersLoading, error: recentUsersError, refetch: refetchRecentUsers } = useQuery<{
    users: { totalCount: number; users: UserNode[] };
  }>(GET_USERS, {
    variables: {
      companyId: currentCompanyId || undefined,
      limit: 25,
      offset: 0,
    },
    fetchPolicy: 'cache-and-network',
  });

  const {
    data: pendingHarvestData,
    loading: pendingHarvestLoading,
    error: pendingHarvestError,
    refetch: refetchPendingHarvest,
  } = useQuery<{ harvestRecordsByStatus: HarvestRecordNode[] }>(GET_HARVEST_BY_STATUS, {
    variables: { status: HarvestStatus.Pending },
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
  });

  const {
    data: approvedHarvestData,
    loading: approvedHarvestLoading,
    error: approvedHarvestError,
    refetch: refetchApprovedHarvest,
  } = useQuery<{ harvestRecordsByStatus: HarvestRecordNode[] }>(GET_HARVEST_BY_STATUS, {
    variables: { status: HarvestStatus.Approved },
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
  });

  const {
    data: rejectedHarvestData,
    loading: rejectedHarvestLoading,
    error: rejectedHarvestError,
    refetch: refetchRejectedHarvest,
  } = useQuery<{ harvestRecordsByStatus: HarvestRecordNode[] }>(GET_HARVEST_BY_STATUS, {
    variables: { status: HarvestStatus.Rejected },
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
  });

  const estates = useMemo(() => {
    const base = estatesData?.estates || [];
    if (!currentCompanyId) return base;
    return base.filter((estate) => {
      if (estate.companyId) return estate.companyId === currentCompanyId;
      return estate.company?.id === currentCompanyId;
    });
  }, [estatesData?.estates, currentCompanyId]);

  const estateIds = useMemo(() => new Set(estates.map((estate) => estate.id)), [estates]);

  const divisions = useMemo(() => {
    const base = divisionsData?.divisions || [];
    if (!currentCompanyId) return base;

    return base.filter((division) => {
      const divisionCompanyId = division.estate?.company?.id;
      if (divisionCompanyId) return divisionCompanyId === currentCompanyId;
      return estateIds.has(division.estateId);
    });
  }, [divisionsData?.divisions, currentCompanyId, estateIds]);

  const totalUsers = totalUsersData?.users?.totalCount || 0;
  const activeUsers = activeUsersData?.users?.totalCount || 0;
  const inactiveUsers = inactiveUsersData?.users?.totalCount || 0;

  const pendingHarvest = pendingHarvestData?.harvestRecordsByStatus || [];
  const approvedHarvest = approvedHarvestData?.harvestRecordsByStatus || [];
  const rejectedHarvest = rejectedHarvestData?.harvestRecordsByStatus || [];

  const totalApprovedWeightKg = useMemo(
    () => approvedHarvest.reduce((total, record) => total + (record.beratTbs || 0), 0),
    [approvedHarvest],
  );

  const avgWeightPerApprovedKg = approvedHarvest.length > 0 ? totalApprovedWeightKg / approvedHarvest.length : 0;

  const growthPercentage = useMemo(() => {
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();

    const thisMonthWeight = approvedHarvest
      .filter((record) => {
        const createdAt = toTimestamp(record.createdAt);
        return createdAt >= startOfThisMonth;
      })
      .reduce((total, record) => total + (record.beratTbs || 0), 0);

    const previousMonthWeight = approvedHarvest
      .filter((record) => {
        const createdAt = toTimestamp(record.createdAt);
        return createdAt >= startOfPrevMonth && createdAt < startOfThisMonth;
      })
      .reduce((total, record) => total + (record.beratTbs || 0), 0);

    if (previousMonthWeight <= 0) return null;
    return ((thisMonthWeight - previousMonthWeight) / previousMonthWeight) * 100;
  }, [approvedHarvest]);

  const activities = useMemo(() => {
    const list: ActivityItem[] = [];

    const users = [...(recentUsersData?.users?.users || [])]
      .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))
      .slice(0, 4);

    users.forEach((entry) => {
      list.push({
        id: `user-${entry.id}`,
        title: 'Pengguna Baru Ditambahkan',
        description: `${entry.name || entry.username} bergabung sebagai ${entry.role}`,
        time: formatRelativeTime(entry.createdAt),
        sortTimestamp: toTimestamp(entry.createdAt),
        icon: UserCheck,
      });
    });

    [...estates]
      .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))
      .slice(0, 2)
      .forEach((entry) => {
        list.push({
          id: `estate-${entry.id}`,
          title: 'Estate Diperbarui',
          description: `Estate ${entry.name} aktif dalam cakupan perusahaan`,
          time: formatRelativeTime(entry.createdAt),
          sortTimestamp: toTimestamp(entry.createdAt),
          icon: Building,
        });
      });

    [...divisions]
      .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))
      .slice(0, 2)
      .forEach((entry) => {
        list.push({
          id: `division-${entry.id}`,
          title: 'Divisi Terdaftar',
          description: `${entry.name}${entry.code ? ` (${entry.code})` : ''} sudah tersedia`,
          time: formatRelativeTime(entry.createdAt),
          sortTimestamp: toTimestamp(entry.createdAt),
          icon: Building2,
        });
      });

    [...pendingHarvest]
      .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))
      .slice(0, 2)
      .forEach((record) => {
        list.push({
          id: `pending-harvest-${record.id}`,
          title: 'Panen Menunggu Persetujuan',
          description: `${record.block?.name || 'Blok tidak diketahui'} diajukan oleh ${record.mandor?.name || 'tim lapangan'}`,
          time: formatRelativeTime(record.createdAt),
          sortTimestamp: toTimestamp(record.createdAt),
          icon: FileText,
        });
      });

    [...approvedHarvest]
      .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))
      .slice(0, 2)
      .forEach((record) => {
        list.push({
          id: `approved-harvest-${record.id}`,
          title: 'Panen Disetujui',
          description: `${record.block?.name || 'Blok tidak diketahui'} disetujui (${(record.beratTbs || 0).toLocaleString('id-ID')} kg)`,
          time: formatRelativeTime(record.createdAt),
          sortTimestamp: toTimestamp(record.createdAt),
          icon: TrendingUp,
        });
      });

    return list.sort((a, b) => b.sortTimestamp - a.sortTimestamp).slice(0, 8);
  }, [recentUsersData?.users?.users, estates, divisions, pendingHarvest, approvedHarvest]);

  const masterDataOk = !companyError && !estatesError && !divisionsError;
  const userServiceOk = !totalUsersError && !activeUsersError && !inactiveUsersError && !recentUsersError;
  const harvestServiceOk = !pendingHarvestError && !approvedHarvestError && !rejectedHarvestError;

  const loading =
    companyLoading ||
    estatesLoading ||
    divisionsLoading ||
    totalUsersLoading ||
    activeUsersLoading ||
    inactiveUsersLoading ||
    recentUsersLoading ||
    pendingHarvestLoading ||
    approvedHarvestLoading ||
    rejectedHarvestLoading;

  const handleRefreshData = async () => {
    await Promise.allSettled([
      refetchCompanies(),
      refetchEstates(),
      refetchDivisions(),
      refetchTotalUsers(),
      refetchActiveUsers(),
      refetchInactiveUsers(),
      refetchRecentUsers(),
      refetchPendingHarvest(),
      refetchApprovedHarvest(),
      refetchRejectedHarvest(),
    ]);
  };

  const companyName =
    companyData?.companies?.data?.find((entry) => entry.id === currentCompanyId)?.name ||
    (user as any)?.company?.name ||
    (user as any)?.companies?.[0]?.name ||
    'Perusahaan Saya';

  if (loading) {
    return (
      <CompanyAdminDashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
        </div>
      </CompanyAdminDashboardLayout>
    );
  }

  return (
    <CompanyAdminDashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard Perusahaan</h1>
            <p className="text-muted-foreground">
              Pengelolaan dan pemantauan operasional perusahaan secara real-time
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Button onClick={handleRefreshData} variant="outline">
              <BarChart3 className="h-4 w-4 mr-2" />
              Muat Ulang Data
            </Button>
            <Button asChild>
              <a href="/estates">
              <Building className="h-4 w-4 mr-2" />
              Tambah Estate
              </a>
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <CompanyOverviewWidget
            companyName={companyName}
            activeEstates={estates.length}
            totalDivisions={divisions.length}
          />
          <EmployeeStatsWidget
            totalUsers={totalUsers}
            activeUsers={activeUsers}
            inactiveUsers={inactiveUsers}
          />
          <ProductionStatsWidget
            totalApprovedWeightKg={totalApprovedWeightKg}
            avgWeightPerApprovedKg={avgWeightPerApprovedKg}
            growthPercentage={growthPercentage}
            pendingApprovals={pendingHarvest.length}
          />
          <SystemHealthWidget
            masterDataOk={masterDataOk}
            userServiceOk={userServiceOk}
            harvestServiceOk={harvestServiceOk}
          />
        </div>

        {/* Recent Activities */}
        <div className="grid gap-4 md:grid-cols-3">
          <RecentActivitiesWidget activities={activities} />
          
          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Aksi Cepat</CardTitle>
              <CardDescription>Tugas manajemen perusahaan yang sering dipakai</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button className="w-full justify-start" variant="outline" asChild>
                <a href="/estates">
                <MapPin className="h-4 w-4 mr-2" />
                Tambah Estate Baru
                </a>
              </Button>
              <Button className="w-full justify-start" variant="outline" asChild>
                <a href="/divisions">
                <Building2 className="h-4 w-4 mr-2" />
                Buat Divisi
                </a>
              </Button>
              <Button className="w-full justify-start" variant="outline" asChild>
                <a href="/users">
                <Users className="h-4 w-4 mr-2" />
                Kelola Karyawan
                </a>
              </Button>
              <Button className="w-full justify-start" variant="outline" asChild>
                <a href="/approvals">
                <UserCheck className="h-4 w-4 mr-2" />
                Persetujuan Pengguna
                </a>
              </Button>
              <Button className="w-full justify-start" variant="outline" asChild>
                <a href="/reports">
                <FileText className="h-4 w-4 mr-2" />
                Buat Laporan
                </a>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </CompanyAdminDashboardLayout>
  );
}

export default CompanyAdminDashboard;
