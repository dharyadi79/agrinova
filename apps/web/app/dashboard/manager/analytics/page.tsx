'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { 
  BarChart3,
  LineChart,
  PieChart,
  TrendingUp,
  TrendingDown,
  Download,
  Filter,
  Calendar,
  MapPin,
  Users,
  Target,
  Zap,
  Activity,
  FileText,
  Eye,
  RefreshCw
} from 'lucide-react';
import {
  LineChart as RechartsLine,
  Line,
  BarChart as RechartsBar,
  Bar,
  PieChart as RechartsPie,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart
} from 'recharts';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PERMISSIONS } from '@/types/auth';
import { formatWeight, formatCurrency, formatDate, formatNumber } from '@/lib/utils';

// Mock analytics data with division focus
const mockAnalyticsData = {
  timeRanges: ['7D', '30D', '90D', '1Y'],
  selectedTimeRange: '30D',
  
  // Harvest trends per division
  divisionHarvestTrends: [
    { date: '2024-07-25', divisiA: 8500, divisiB: 7200, divisiC: 6800, divisiD: 5900, total: 28400 },
    { date: '2024-07-26', divisiA: 8800, divisiB: 7400, divisiC: 7100, divisiD: 6200, total: 29500 },
    { date: '2024-07-27', divisiA: 8300, divisiB: 6900, divisiC: 6600, divisiD: 5800, total: 27600 },
    { date: '2024-07-28', divisiA: 9100, divisiB: 7600, divisiC: 7200, divisiD: 6400, total: 30300 },
    { date: '2024-07-29', divisiA: 8700, divisiB: 7300, divisiC: 6900, divisiD: 6100, total: 29000 },
    { date: '2024-07-30', divisiA: 9000, divisiB: 7800, divisiC: 7300, divisiD: 6500, total: 30600 },
    { date: '2024-08-01', divisiA: 9200, divisiB: 8100, divisiC: 7500, divisiD: 6800, total: 31600 },
  ],

  // Division comparison metrics
  divisionComparison: [
    {
      name: 'Divisi A',
      totalHarvest: 267000,
      efficiency: 92,
      revenue: 5340000000,
      workers: 45,
      avgQuality: 4.3,
      blocks: 28,
      mandors: 3,
      estate: 'Estate Sumber Jaya',
      color: '#10b981'
    },
    {
      name: 'Divisi B',
      totalHarvest: 235000,
      efficiency: 85,
      revenue: 4700000000,
      workers: 38,
      avgQuality: 4.0,
      blocks: 24,
      mandors: 3,
      estate: 'Estate Sumber Jaya',
      color: '#f59e0b'
    },
    {
      name: 'Divisi C',
      totalHarvest: 218000,
      efficiency: 88,
      revenue: 4360000000,
      workers: 42,
      avgQuality: 4.1,
      blocks: 22,
      mandors: 2,
      estate: 'Estate Makmur',
      color: '#3b82f6'
    },
    {
      name: 'Divisi D',
      totalHarvest: 195000,
      efficiency: 82,
      revenue: 3900000000,
      workers: 35,
      avgQuality: 3.9,
      blocks: 20,
      mandors: 2,
      estate: 'Estate Sejahtera',
      color: '#8b5cf6'
    },
  ],

  // Performance metrics over time
  performanceMetrics: [
    { month: 'Jan', efficiency: 82, quality: 4.1, onTime: 88, revenue: 1960000000 },
    { month: 'Feb', efficiency: 85, quality: 4.2, onTime: 91, revenue: 2040000000 },
    { month: 'Mar', efficiency: 83, quality: 4.0, onTime: 89, revenue: 2160000000 },
    { month: 'Apr', efficiency: 87, quality: 4.3, onTime: 93, revenue: 2300000000 },
    { month: 'Mei', efficiency: 89, quality: 4.4, onTime: 95, revenue: 2400000000 },
    { month: 'Jun', efficiency: 91, quality: 4.5, onTime: 97, revenue: 2500000000 },
    { month: 'Jul', efficiency: 86, quality: 4.2, onTime: 94, revenue: 2450000000 },
  ],

  // Division detailed analysis
  divisionDetailedAnalysis: [
    { 
      division: 'Divisi A', 
      workers: 45, 
      mandors: 3,
      avgHarvestPerWorker: 180, 
      efficiency: 92, 
      topPerformer: 'Budi Mandor',
      blocks: 28,
      completedBlocks: 26,
      qualityGradeA: 68,
      qualityGradeB: 25,
      qualityGradeC: 7,
      avgApprovalTime: 12,
      rejectionRate: 3.2
    },
    { 
      division: 'Divisi B', 
      workers: 38, 
      mandors: 3,
      avgHarvestPerWorker: 165, 
      efficiency: 85, 
      topPerformer: 'Sari Mandor',
      blocks: 24,
      completedBlocks: 21,
      qualityGradeA: 58,
      qualityGradeB: 32,
      qualityGradeC: 10,
      avgApprovalTime: 18,
      rejectionRate: 8.1
    },
    { 
      division: 'Divisi C', 
      workers: 42, 
      mandors: 2,
      avgHarvestPerWorker: 172, 
      efficiency: 88, 
      topPerformer: 'Ahmad Mandor',
      blocks: 22,
      completedBlocks: 20,
      qualityGradeA: 62,
      qualityGradeB: 28,
      qualityGradeC: 10,
      avgApprovalTime: 15,
      rejectionRate: 5.4
    },
    { 
      division: 'Divisi D', 
      workers: 35, 
      mandors: 2,
      avgHarvestPerWorker: 158, 
      efficiency: 82, 
      topPerformer: 'Rina Mandor',
      blocks: 20,
      completedBlocks: 17,
      qualityGradeA: 52,
      qualityGradeB: 35,
      qualityGradeC: 13,
      avgApprovalTime: 22,
      rejectionRate: 12.3
    },
  ],

  // Quality distribution
  qualityDistribution: [
    { grade: 'Grade A', value: 45, color: '#10b981' },
    { grade: 'Grade B', value: 35, color: '#f59e0b' },
    { grade: 'Grade C', value: 15, color: '#ef4444' },
    { grade: 'Reject', value: 5, color: '#6b7280' },
  ],

  // Approval workflow analytics
  approvalAnalytics: {
    avgApprovalTime: 15, // minutes
    approvalRate: 92,
    totalProcessed: 1247,
    pendingCount: 23,
    byTimeOfDay: [
      { hour: '06:00', approved: 45, rejected: 2 },
      { hour: '08:00', approved: 78, rejected: 4 },
      { hour: '10:00', approved: 92, rejected: 3 },
      { hour: '12:00', approved: 67, rejected: 8 },
      { hour: '14:00', approved: 85, rejected: 5 },
      { hour: '16:00', approved: 123, rejected: 7 },
      { hour: '18:00', approved: 89, rejected: 6 },
    ]
  },

  // Gate check analytics
  gateCheckAnalytics: {
    totalTrucks: 342,
    avgWaitTime: 12, // minutes
    anomalies: 8,
    peakHours: [
      { time: '07:00', trucks: 25 },
      { time: '09:00', trucks: 35 },
      { time: '11:00', trucks: 28 },
      { time: '13:00', trucks: 22 },
      { time: '15:00', trucks: 42 },
      { time: '17:00', trucks: 38 },
    ]
  },

  // Division-focused insights and recommendations
  insights: [
    {
      type: 'positive',
      title: 'Divisi A Unggul dalam Efisiensi dan Kualitas',
      description: 'Divisi A mencapai 92% efisiensi dengan 68% Grade A dan rejection rate hanya 3.2%.',
      recommendation: 'Terapkan SOP dan best practices dari Divisi A ke divisi lainnya, khususnya sistem manajemen mandor.',
      impact: 'high',
      division: 'Divisi A'
    },
    {
      type: 'warning',
      title: 'Divisi D Memerlukan Perhatian Khusus',
      description: 'Divisi D memiliki efisiensi terendah (82%) dan rejection rate tertinggi (12.3%) dengan waktu approval terlama.',
      recommendation: 'Lakukan audit mendalam, tambah mandor, dan intensifkan training untuk meningkatkan kualitas panen.',
      impact: 'high',
      division: 'Divisi D'
    },
    {
      type: 'opportunity',
      title: 'Potensi Peningkatan Produktivitas Divisi B dan C',
      description: 'Divisi B dan C menunjukkan performa sedang dengan ruang perbaikan pada kualitas dan waktu approval.',
      recommendation: 'Implementasi peer learning session dengan Divisi A dan optimisasi proses approval workflow.',
      impact: 'medium',
      division: 'Divisi B, C'
    },
    {
      type: 'opportunity',
      title: 'Ketidakseimbangan Beban Kerja Antar Divisi',
      description: 'Rasio workers per mandor bervariasi: Divisi A (15:1) vs Divisi C (21:1) dan Divisi D (17.5:1).',
      recommendation: 'Redistributasi SDM atau penambahan mandor untuk mencapai rasio optimal 15-16 workers per mandor.',
      impact: 'medium',
      division: 'Semua Divisi'
    }
  ]
};

function ManagerAnalyticsContent() {
  const [timeRange, setTimeRange] = React.useState('30D');
  const [selectedEstate, setSelectedEstate] = React.useState('all');
  const [activeTab, setActiveTab] = React.useState('overview');

  const COLORS = ['#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#06b6d4'];

  const getInsightIcon = (type: string) => {
    switch (type) {
      case 'positive':
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'warning':
        return <TrendingDown className="h-4 w-4 text-yellow-500" />;
      case 'opportunity':
        return <Target className="h-4 w-4 text-blue-500" />;
      default:
        return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  const getInsightColor = (type: string) => {
    switch (type) {
      case 'positive':
        return 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20';
      case 'warning':
        return 'border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-900/20';
      case 'opportunity':
        return 'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/20';
      default:
        return 'border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900/20';
    }
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-gray-800 p-3 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: {typeof entry.value === 'number' && entry.name.includes('Revenue') 
                ? formatCurrency(entry.value)
                : typeof entry.value === 'number' && entry.name.includes('kg')
                ? formatWeight(entry.value)
                : formatNumber(entry.value)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Analytics Controls */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex flex-wrap gap-3">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Pilih periode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7D">7 Hari</SelectItem>
              <SelectItem value="30D">30 Hari</SelectItem>
              <SelectItem value="90D">90 Hari</SelectItem>
              <SelectItem value="1Y">1 Tahun</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedEstate} onValueChange={setSelectedEstate}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Pilih divisi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Divisi</SelectItem>
              <SelectItem value="divisiA">Divisi A</SelectItem>
              <SelectItem value="divisiB">Divisi B</SelectItem>
              <SelectItem value="divisiC">Divisi C</SelectItem>
              <SelectItem value="divisiD">Divisi D</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Analytics Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="operations">Operations</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Division Harvest Trends Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <LineChart className="h-5 w-5" />
                  <span>Tren Panen Per Divisi</span>
                </CardTitle>
                <CardDescription>
                  Perbandingan hasil panen harian antar divisi (kg)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={mockAnalyticsData.divisionHarvestTrends}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis 
                        dataKey="date" 
                        tickFormatter={(value) => formatDate(new Date(value), { dateStyle: 'short' })}
                      />
                      <YAxis tickFormatter={(value) => formatNumber(value / 1000) + 'k'} />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="divisiA"
                        stackId="1"
                        stroke="#10b981"
                        fill="#10b981"
                        name="Divisi A"
                      />
                      <Area
                        type="monotone"
                        dataKey="divisiB"
                        stackId="1"
                        stroke="#f59e0b"
                        fill="#f59e0b"
                        name="Divisi B"
                      />
                      <Area
                        type="monotone"
                        dataKey="divisiC"
                        stackId="1"
                        stroke="#3b82f6"
                        fill="#3b82f6"
                        name="Divisi C"
                      />
                      <Area
                        type="monotone"
                        dataKey="divisiD"
                        stackId="1"
                        stroke="#8b5cf6"
                        fill="#8b5cf6"
                        name="Divisi D"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Division Comparison */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="h-5 w-5" />
                  <span>Perbandingan Per Divisi</span>
                </CardTitle>
                <CardDescription>
                  Metrik kinerja komprehensif antar divisi yang dikelola
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-4">
                  {mockAnalyticsData.divisionComparison.map((division, index) => (
                    <motion.div
                      key={division.name}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                      className="p-4 border border-border rounded-lg hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h4 className="font-semibold text-foreground">{division.name}</h4>
                          <p className="text-xs text-muted-foreground">
                            {division.estate}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {division.blocks} blok • {division.mandors} mandor
                          </p>
                        </div>
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: division.color }} />
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-xs text-muted-foreground">Total Panen</span>
                          <span className="text-sm font-medium">{formatWeight(division.totalHarvest)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-muted-foreground">Revenue</span>
                          <span className="text-sm font-medium">{formatCurrency(division.revenue)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-muted-foreground">Efisiensi</span>
                          <Badge 
                            variant={division.efficiency >= 90 ? "default" : division.efficiency >= 80 ? "secondary" : "destructive"}
                          >
                            {division.efficiency}%
                          </Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-muted-foreground">Karyawan</span>
                          <span className="text-sm font-medium">{division.workers}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-muted-foreground">Kualitas</span>
                          <span className="text-sm font-medium">{division.avgQuality}/5.0</span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Performance Metrics Over Time */}
            <Card>
              <CardHeader>
                <CardTitle>Tren Performa KPI</CardTitle>
                <CardDescription>Efisiensi, kualitas, dan ketepatan waktu</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsLine data={mockAnalyticsData.performanceMetrics}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Line type="monotone" dataKey="efficiency" stroke="#10b981" name="Efisiensi (%)" />
                      <Line type="monotone" dataKey="quality" stroke="#3b82f6" name="Kualitas (1-5)" />
                      <Line type="monotone" dataKey="onTime" stroke="#f59e0b" name="Ketepatan Waktu (%)" />
                    </RechartsLine>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Quality Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Distribusi Kualitas TBS</CardTitle>
                <CardDescription>Persentase grade kualitas hasil panen</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPie data={mockAnalyticsData.qualityDistribution}>
                      <Tooltip 
                        formatter={(value) => [`${value}%`, 'Persentase']}
                        labelFormatter={(label) => `Grade: ${label}`}
                      />
                      <Legend />
                      <Pie
                        dataKey="value"
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${percent ? (percent * 100).toFixed(0) : 0}%`}
                        outerRadius={80}
                        fill="#8884d8"
                      >
                        {mockAnalyticsData.qualityDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                    </RechartsPie>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Division Detailed Analysis */}
          <Card>
            <CardHeader>
              <CardTitle>Analisis Detail Per Divisi</CardTitle>
              <CardDescription>Breakdown komprehensif kinerja, kualitas, dan workflow per divisi</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {mockAnalyticsData.divisionDetailedAnalysis.map((division, index) => (
                  <motion.div 
                    key={division.division} 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                    className="p-6 border border-border rounded-lg bg-card"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h4 className="text-lg font-semibold text-foreground">{division.division}</h4>
                        <p className="text-sm text-muted-foreground">Top Performer: {division.topPerformer}</p>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant={division.efficiency >= 90 ? "default" : division.efficiency >= 80 ? "secondary" : "destructive"}>
                          {division.efficiency}% Efisiensi
                        </Badge>
                        <Badge variant={division.rejectionRate <= 5 ? "default" : division.rejectionRate <= 10 ? "secondary" : "destructive"}>
                          {division.rejectionRate}% Reject
                        </Badge>
                      </div>
                    </div>

                    {/* Key Metrics Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                      <div className="text-center p-3 bg-muted/50 rounded-lg">
                        <div className="text-xl font-bold text-foreground">{division.workers}</div>
                        <div className="text-xs text-muted-foreground">Karyawan</div>
                      </div>
                      <div className="text-center p-3 bg-muted/50 rounded-lg">
                        <div className="text-xl font-bold text-foreground">{division.mandors}</div>
                        <div className="text-xs text-muted-foreground">Mandor</div>
                      </div>
                      <div className="text-center p-3 bg-muted/50 rounded-lg">
                        <div className="text-xl font-bold text-foreground">{division.completedBlocks}/{division.blocks}</div>
                        <div className="text-xs text-muted-foreground">Blok Selesai</div>
                      </div>
                      <div className="text-center p-3 bg-muted/50 rounded-lg">
                        <div className="text-xl font-bold text-foreground">{division.avgApprovalTime}m</div>
                        <div className="text-xs text-muted-foreground">Avg Approval</div>
                      </div>
                    </div>

                    {/* Quality Breakdown */}
                    <div className="mb-4">
                      <h5 className="text-sm font-medium text-foreground mb-2">Distribusi Kualitas</h5>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="flex items-center justify-between p-2 bg-green-50 dark:bg-green-900/20 rounded">
                          <span className="text-sm text-green-700 dark:text-green-400">Grade A</span>
                          <span className="font-semibold text-green-700 dark:text-green-400">{division.qualityGradeA}%</span>
                        </div>
                        <div className="flex items-center justify-between p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded">
                          <span className="text-sm text-yellow-700 dark:text-yellow-400">Grade B</span>
                          <span className="font-semibold text-yellow-700 dark:text-yellow-400">{division.qualityGradeB}%</span>
                        </div>
                        <div className="flex items-center justify-between p-2 bg-red-50 dark:bg-red-900/20 rounded">
                          <span className="text-sm text-red-700 dark:text-red-400">Grade C</span>
                          <span className="font-semibold text-red-700 dark:text-red-400">{division.qualityGradeC}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Performance Metrics */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Produktivitas per Karyawan</p>
                        <p className="text-lg font-semibold">{formatWeight(division.avgHarvestPerWorker)}/hari</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Rasio Karyawan per Mandor</p>
                        <p className="text-lg font-semibold">{Math.round(division.workers / division.mandors)}:1</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Progress Blok</p>
                        <div className="flex items-center space-x-2">
                          <div className="flex-1 bg-muted rounded-full h-2">
                            <div 
                              className="bg-primary h-2 rounded-full" 
                              style={{ width: `${(division.completedBlocks / division.blocks) * 100}%` }}
                            />
                          </div>
                          <span className="text-sm font-medium">{Math.round((division.completedBlocks / division.blocks) * 100)}%</span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Operations Tab */}
        <TabsContent value="operations" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Approval Analytics */}
            <Card>
              <CardHeader>
                <CardTitle>Analisis Workflow Approval</CardTitle>
                <CardDescription>Pola approval berdasarkan waktu</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                        {mockAnalyticsData.approvalAnalytics.avgApprovalTime}m
                      </div>
                      <div className="text-xs text-muted-foreground">Rata-rata Waktu Approval</div>
                    </div>
                    <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                      <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                        {mockAnalyticsData.approvalAnalytics.approvalRate}%
                      </div>
                      <div className="text-xs text-muted-foreground">Tingkat Approval</div>
                    </div>
                  </div>
                  
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsBar data={mockAnalyticsData.approvalAnalytics.byTimeOfDay}>
                        <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                        <XAxis dataKey="hour" />
                        <YAxis />
                        <Tooltip content={<CustomTooltip />} />
                        <Legend />
                        <Bar dataKey="approved" fill="#10b981" name="Approved" />
                        <Bar dataKey="rejected" fill="#ef4444" name="Rejected" />
                      </RechartsBar>
                    </ResponsiveContainer>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Gate Check Analytics */}
            <Card>
              <CardHeader>
                <CardTitle>Analisis Gate Check</CardTitle>
                <CardDescription>Pola traffic dan efisiensi gate</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                      <div className="text-xl font-bold text-purple-600 dark:text-purple-400">
                        {mockAnalyticsData.gateCheckAnalytics.totalTrucks}
                      </div>
                      <div className="text-xs text-muted-foreground">Total Truck</div>
                    </div>
                    <div className="text-center p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                      <div className="text-xl font-bold text-yellow-600 dark:text-yellow-400">
                        {mockAnalyticsData.gateCheckAnalytics.avgWaitTime}m
                      </div>
                      <div className="text-xs text-muted-foreground">Waktu Tunggu</div>
                    </div>
                    <div className="text-center p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                      <div className="text-xl font-bold text-red-600 dark:text-red-400">
                        {mockAnalyticsData.gateCheckAnalytics.anomalies}
                      </div>
                      <div className="text-xs text-muted-foreground">Anomali</div>
                    </div>
                  </div>
                  
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsBar data={mockAnalyticsData.gateCheckAnalytics.peakHours}>
                        <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                        <XAxis dataKey="time" />
                        <YAxis />
                        <Tooltip 
                          formatter={(value) => [`${value} truck`, 'Jumlah']}
                          labelFormatter={(label) => `Jam: ${label}`}
                        />
                        <Bar dataKey="trucks" fill="#8b5cf6" name="Truck per Jam" />
                      </RechartsBar>
                    </ResponsiveContainer>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Insights Tab */}
        <TabsContent value="insights" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Zap className="h-5 w-5" />
                <span>Key Insights & Rekomendasi</span>
              </CardTitle>
              <CardDescription>
                Analisis berbasis AI dan rekomendasi actionable
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {mockAnalyticsData.insights.map((insight, index) => (
                  <motion.div
                    key={insight.title}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                    className={`p-4 border rounded-lg ${getInsightColor(insight.type)}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3 flex-1">
                        {getInsightIcon(insight.type)}
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <h4 className="font-medium text-foreground">{insight.title}</h4>
                            <Badge variant={insight.impact === 'high' ? 'destructive' : insight.impact === 'medium' ? 'secondary' : 'outline'}>
                              {insight.impact === 'high' ? 'High Impact' : insight.impact === 'medium' ? 'Medium Impact' : 'Low Impact'}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {insight.division}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">{insight.description}</p>
                          <div className="p-2 bg-background/50 rounded border-l-2 border-primary">
                            <p className="text-sm font-medium text-foreground">Rekomendasi:</p>
                            <p className="text-sm text-muted-foreground">{insight.recommendation}</p>
                          </div>
                        </div>
                      </div>
                      <Button size="sm" variant="outline">
                        <FileText className="h-3 w-3 mr-1" />
                        Detail
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions for Insights */}
          <Card>
            <CardHeader>
              <CardTitle>Tindakan Berdasarkan Insights</CardTitle>
              <CardDescription>
                Aksi cepat untuk mengimplementasikan rekomendasi
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Button className="h-16 flex flex-col space-y-2" variant="outline">
                  <Users className="h-5 w-5" />
                  <span className="text-sm">Schedule Training</span>
                </Button>
                <Button className="h-16 flex flex-col space-y-2" variant="outline">
                  <Activity className="h-5 w-5" />
                  <span className="text-sm">Adjust Operations</span>
                </Button>
                <Button className="h-16 flex flex-col space-y-2" variant="outline">
                  <FileText className="h-5 w-5" />
                  <span className="text-sm">Generate Report</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ManagerAnalyticsPage() {
  return (
    <ProtectedRoute
      allowedRoles={['manager']}
      requiredPermissions={[PERMISSIONS.REPORT_VIEW]}
    >
      <DashboardLayout
        title="Manager Analytics"
        description="Analisis komprehensif dan insights berbasis data untuk optimasi operasional multi-estate"
        breadcrumbItems={[
          { label: 'Manager', href: '/dashboard/manager' },
          { label: 'Analytics' }
        ]}
      >
        <ManagerAnalyticsContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}