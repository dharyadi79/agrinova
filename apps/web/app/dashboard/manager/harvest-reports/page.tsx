'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { 
  FileText, 
  Download, 
  Filter, 
  Calendar, 
  MapPin, 
  TrendingUp,
  BarChart3,
  Eye,
  Search,
  RefreshCw,
  Building2
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { DataTable } from '@/components/dashboard/data-table';
import { PERMISSIONS } from '@/types/auth';
import { formatWeight, formatCurrency, formatDate } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';

// Mock data for harvest reports
const mockHarvestReports = [
  {
    id: 'HR001',
    date: new Date('2024-08-22'),
    estate: 'Estate Sawit Jaya',
    divisi: 'Divisi A',
    mandor: 'Budi Mandor',
    blok: 'A001',
    totalTBS: 8500,
    totalWorkers: 25,
    avgProductivity: 340,
    qualityGrade: 'A',
    status: 'approved',
    approvedBy: 'Sari Asisten',
    approvedAt: new Date('2024-08-22T10:30:00'),
    revenue: 170000000,
    notes: 'Kualitas TBS sangat baik, cuaca mendukung',
  },
  {
    id: 'HR002',
    date: new Date('2024-08-21'),
    estate: 'Estate Sawit Makmur',
    divisi: 'Divisi B',
    mandor: 'Ahmad Mandor',
    blok: 'B002',
    totalTBS: 7200,
    totalWorkers: 20,
    avgProductivity: 360,
    qualityGrade: 'A',
    status: 'approved',
    approvedBy: 'Andi Asisten',
    approvedAt: new Date('2024-08-21T14:15:00'),
    revenue: 144000000,
    notes: 'Produktivitas tinggi, perlu maintenance alat',
  },
  {
    id: 'HR003',
    date: new Date('2024-08-20'),
    estate: 'Estate Sawit Jaya',
    divisi: 'Divisi C',
    mandor: 'Sari Mandor',
    blok: 'C003',
    totalTBS: 6800,
    totalWorkers: 18,
    avgProductivity: 378,
    qualityGrade: 'B+',
    status: 'pending',
    approvedBy: null,
    approvedAt: null,
    revenue: 136000000,
    notes: 'Menunggu verifikasi kualitas',
  },
  {
    id: 'HR004',
    date: new Date('2024-08-19'),
    estate: 'Estate Sawit Sejahtera',
    divisi: 'Divisi A',
    mandor: 'Dedi Mandor',
    blok: 'D001',
    totalTBS: 9100,
    totalWorkers: 28,
    avgProductivity: 325,
    qualityGrade: 'A+',
    status: 'approved',
    approvedBy: 'Maya Asisten',
    approvedAt: new Date('2024-08-19T16:45:00'),
    revenue: 182000000,
    notes: 'Hasil terbaik bulan ini',
  },
];

// Mock estates for multi-estate managers
const mockEstates = [
  { id: 'all', name: 'Semua Estate', count: 4 },
  { id: 'estate_1', name: 'Estate Sawit Jaya', count: 2 },
  { id: 'estate_2', name: 'Estate Sawit Makmur', count: 1 },
  { id: 'estate_3', name: 'Estate Sawit Sejahtera', count: 1 },
];

// Summary statistics
const generateSummaryStats = (reports: typeof mockHarvestReports, selectedEstate: string) => {
  const filteredReports = selectedEstate === 'all' 
    ? reports 
    : reports.filter(r => r.estate === mockEstates.find(e => e.id === selectedEstate)?.name);

  const totalReports = filteredReports.length;
  const totalTBS = filteredReports.reduce((sum, r) => sum + r.totalTBS, 0);
  const totalRevenue = filteredReports.reduce((sum, r) => sum + r.revenue, 0);
  const avgProductivity = filteredReports.length > 0 
    ? filteredReports.reduce((sum, r) => sum + r.avgProductivity, 0) / filteredReports.length 
    : 0;

  return {
    totalReports,
    totalTBS,
    totalRevenue,
    avgProductivity,
  };
};

function HarvestReportsContent() {
  const { user } = useAuth();
  const [selectedEstate, setSelectedEstate] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [searchTerm, setSearchTerm] = React.useState('');
  const [dateRange, setDateRange] = React.useState<{from: Date; to: Date}>({
    from: new Date(new Date().setDate(new Date().getDate() - 30)),
    to: new Date()
  });
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  // Filter reports based on selected filters
  const filteredReports = React.useMemo(() => {
    return mockHarvestReports.filter(report => {
      const matchesEstate = selectedEstate === 'all' || 
        report.estate === mockEstates.find(e => e.id === selectedEstate)?.name;
      
      const matchesStatus = statusFilter === 'all' || report.status === statusFilter;
      
      const matchesSearch = searchTerm === '' || 
        report.mandor.toLowerCase().includes(searchTerm.toLowerCase()) ||
        report.blok.toLowerCase().includes(searchTerm.toLowerCase()) ||
        report.divisi.toLowerCase().includes(searchTerm.toLowerCase()) ||
        report.id.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDateRange = (!dateRange.from || report.date >= dateRange.from) &&
        (!dateRange.to || report.date <= dateRange.to);

      return matchesEstate && matchesStatus && matchesSearch && matchesDateRange;
    });
  }, [selectedEstate, statusFilter, searchTerm, dateRange]);

  const summaryStats = generateSummaryStats(filteredReports, selectedEstate);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    setIsRefreshing(false);
  };

  const handleExportReports = () => {
    // Mock export functionality
    console.log('Exporting reports...', filteredReports);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-100 text-green-800">Disetujui</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
      case 'rejected':
        return <Badge className="bg-red-100 text-red-800">Ditolak</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>;
    }
  };

  const getQualityBadge = (grade: string) => {
    const colorMap: Record<string, string> = {
      'A+': 'bg-green-600 text-white',
      'A': 'bg-green-100 text-green-800',
      'B+': 'bg-yellow-100 text-yellow-800',
      'B': 'bg-orange-100 text-orange-800',
      'C': 'bg-red-100 text-red-800',
    };
    return <Badge className={colorMap[grade] || 'bg-gray-100 text-gray-800'}>{grade}</Badge>;
  };

  const columns = [
    {
      id: 'date',
      header: 'Tanggal',
      accessorFn: (row: typeof mockHarvestReports[0]) => formatDate(row.date, { dateStyle: 'short' }),
      cell: ({ row }: any) => (
        <div className="font-medium">
          {formatDate(row.original.date, { dateStyle: 'short' })}
        </div>
      ),
    },
    {
      id: 'reportId',
      header: 'ID Laporan',
      accessorKey: 'id',
      cell: ({ row }: any) => (
        <div className="font-mono text-sm">{row.original.id}</div>
      ),
    },
    {
      id: 'estate',
      header: 'Estate',
      accessorKey: 'estate',
      cell: ({ row }: any) => (
        <div className="flex items-center space-x-1">
          <Building2 className="h-4 w-4 text-gray-400" />
          <span className="font-medium">{row.original.estate}</span>
        </div>
      ),
    },
    {
      id: 'location',
      header: 'Lokasi',
      accessorFn: (row: typeof mockHarvestReports[0]) => `${row.divisi} - ${row.blok}`,
      cell: ({ row }: any) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.divisi}</span>
          <span className="text-sm text-gray-500">{row.original.blok}</span>
        </div>
      ),
    },
    {
      id: 'mandor',
      header: 'Mandor',
      accessorKey: 'mandor',
      cell: ({ row }: any) => (
        <div className="font-medium">{row.original.mandor}</div>
      ),
    },
    {
      id: 'harvest',
      header: 'Hasil Panen',
      accessorFn: (row: typeof mockHarvestReports[0]) => row.totalTBS,
      cell: ({ row }: any) => (
        <div className="text-right">
          <div className="font-bold text-green-600">
            {formatWeight(row.original.totalTBS)}
          </div>
          <div className="text-sm text-gray-500">
            {row.original.totalWorkers} pekerja
          </div>
        </div>
      ),
    },
    {
      id: 'productivity',
      header: 'Produktivitas',
      accessorKey: 'avgProductivity',
      cell: ({ row }: any) => (
        <div className="text-right">
          <div className="font-medium">
            {row.original.avgProductivity} kg/orang
          </div>
        </div>
      ),
    },
    {
      id: 'quality',
      header: 'Kualitas',
      accessorKey: 'qualityGrade',
      cell: ({ row }: any) => getQualityBadge(row.original.qualityGrade),
    },
    {
      id: 'revenue',
      header: 'Revenue',
      accessorFn: (row: typeof mockHarvestReports[0]) => row.revenue,
      cell: ({ row }: any) => (
        <div className="text-right font-medium">
          {formatCurrency(row.original.revenue)}
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }: any) => getStatusBadge(row.original.status),
    },
    {
      id: 'actions',
      header: 'Aksi',
      cell: ({ row }: any) => (
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm">
            <Eye className="h-3 w-3 mr-1" />
            Detail
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-3 w-3 mr-1" />
            Export
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header with Estate Selector */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Laporan Panen</h2>
          <p className="text-gray-600 mt-1">
            Monitoring dan analisis laporan panen dari semua estate yang ditugaskan
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <Select value={selectedEstate} onValueChange={setSelectedEstate}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Pilih Estate" />
            </SelectTrigger>
            <SelectContent>
              {mockEstates.map((estate) => (
                <SelectItem key={estate.id} value={estate.id}>
                  <div className="flex items-center justify-between w-full">
                    <span>{estate.name}</span>
                    <Badge variant="outline" className="ml-2">
                      {estate.count} laporan
                    </Badge>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleRefresh} disabled={isRefreshing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Laporan</p>
                  <p className="text-2xl font-bold text-gray-900">{summaryStats.totalReports}</p>
                </div>
                <div className="p-3 rounded-full bg-blue-100 text-blue-600">
                  <FileText className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total TBS</p>
                  <p className="text-2xl font-bold text-gray-900">{formatWeight(summaryStats.totalTBS)}</p>
                </div>
                <div className="p-3 rounded-full bg-green-100 text-green-600">
                  <TrendingUp className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                  <p className="text-2xl font-bold text-gray-900">{formatCurrency(summaryStats.totalRevenue)}</p>
                </div>
                <div className="p-3 rounded-full bg-purple-100 text-purple-600">
                  <BarChart3 className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Rata-rata Produktivitas</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {Math.round(summaryStats.avgProductivity)} <span className="text-sm text-gray-500">kg/orang</span>
                  </p>
                </div>
                <div className="p-3 rounded-full bg-orange-100 text-orange-600">
                  <TrendingUp className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filter & Pencarian</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">Pencarian</label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Cari mandor, blok, ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="approved">Disetujui</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="rejected">Ditolak</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 mb-2 block">Rentang Tanggal</label>
              <DatePickerWithRange
                value={dateRange}
                onChange={(range) => range && range.from && range.to && setDateRange({from: range.from, to: range.to})}
                placeholder="Pilih rentang tanggal..."
              />
            </div>
          </div>
          <div className="flex items-center justify-between mt-4 pt-4 border-t">
            <div className="text-sm text-gray-600">
              Menampilkan {filteredReports.length} dari {mockHarvestReports.length} laporan
            </div>
            <Button onClick={handleExportReports} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export Data
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Reports Table */}
      <Card>
        <CardHeader>
          <CardTitle>Data Laporan Panen</CardTitle>
          <CardDescription>
            Laporan panen terbaru dari estate {selectedEstate === 'all' ? 'yang ditugaskan' : mockEstates.find(e => e.id === selectedEstate)?.name}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            title="Laporan Panen"
            columns={columns}
            data={filteredReports}
            searchPlaceholder="Cari laporan..."
            showSearch={false} // We have custom search
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default function HarvestReportsPage() {
  return (
    <ProtectedRoute
      allowedRoles={['manager']}
      requiredPermissions={[PERMISSIONS.REPORT_VIEW]}
    >
      <DashboardLayout
        title="Laporan Panen"
        description="Monitoring dan analisis laporan panen estate"
        breadcrumbItems={[
          { label: 'Manager', href: '/dashboard/manager' },
          { label: 'Laporan Panen' }
        ]}
      >
        <HarvestReportsContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}