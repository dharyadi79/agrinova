'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Building2, 
  TrendingUp, 
  BarChart3,
  Users,
  Target,
  Award,
  AlertTriangle,
  ChevronRight,
  MapPin,
  Activity,
  Calendar,
  Filter,
  Download,
  Settings,
  Bell,
  Globe,
  Zap,
  TrendingDown,
  CheckCircle,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Plus,
  Search,
  MoreHorizontal,
  RefreshCw,
  Eye,
  PieChart,
  BarChart,
  LineChart,
  Layers,
  Grid3x3,
  Building,
  Factory,
  WifiOff
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PERMISSIONS } from '@/types/auth';
import { formatWeight, formatCurrency, formatNumber } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { DirectReportsManager } from '@/components/dashboard/direct-reports-manager';
import { useAuth } from '@/hooks/use-auth';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useRoleDashboardPerformance } from '@/hooks/use-role-dashboard-performance';

// Enhanced mock data for redesigned Area Manager dashboard
// Multi-company metrics with detailed breakdowns
// Real-time data simulation with trends and forecasting
// Cross-company benchmarking and performance analytics
const mockData = {
  multiCompanyOverview: {
    totalCompanies: 2,
    totalEstates: 8,
    totalHarvestMonth: 750000,
    totalHarvestWages: 1250000000,
    totalWorkers: 1850,
    totalManagers: 4,
    avgEfficiency: 90.5,
    monthlyGrowth: 8.5,
    qualityScore: 94.2,
    sustainabilityIndex: 87,
    activeAlerts: 3,
    pendingActions: 7,
    lastSyncTime: new Date(),
    operationalStatus: 'excellent'
  },
  
  realTimeMetrics: {
    currentHarvestRate: 125.8, // kg per hour across all companies
    activeWorkers: 1654,
    trucksInTransit: 23,
    processingCapacity: 89.4, // percentage
    weatherConditions: 'optimal',
    systemHealth: 98.7
  },
  companyComparison: [
    {
      id: 'ksk_1',
      name: 'PT. KALIMANTAN SAWIT KUSUMA',
      code: 'KSK',
      description: 'Leading palm oil company in Kalimantan',
      totalEstates: 5,
      totalHarvest: 425000,
      totalHarvestWages: 725000000, // Total upah panen KSK per bulan
      totalWorkers: 1050,
      totalManagers: 2,
      efficiency: 89,
      trend: 'up',
      status: 'excellent',
      location: 'Kalimantan',
      estates: [
        { name: 'Estate Kalimantan Prima', harvest: 125000, workers: 240 },
        { name: 'Estate Borneo Jaya', harvest: 118000, workers: 220 },
        { name: 'Estate Sawit Sejahtera', harvest: 98000, workers: 195 },
        { name: 'Estate Prima Lestari', harvest: 84000, workers: 195 }
      ]
    },
    {
      id: 'fsl_1',
      name: 'PT. FAJAR SAUDARA LESTARI',
      code: 'FSL',
      description: 'Sustainable palm oil production company',
      totalEstates: 3,
      totalHarvest: 325000,
      totalHarvestWages: 525000000, // Total upah panen FSL per bulan  
      totalWorkers: 800,
      totalManagers: 2,
      efficiency: 92,
      trend: 'up',
      status: 'excellent',
      location: 'Sumatra',
      estates: [
        { name: 'Estate Fajar Utama', harvest: 125000, workers: 280 },
        { name: 'Estate Saudara Lestari', harvest: 105000, workers: 260 },
        { name: 'Estate Fajar Sejahtera', harvest: 95000, workers: 260 }
      ]
    },
  ],
  alerts: [
    { id: '1', type: 'critical', message: 'KSK: Estate Sawit Sejahtera produktivitas turun 12%', time: '2 jam lalu' },
    { id: '2', type: 'warning', message: 'FSL: Manager Heriyadi memerlukan review kinerja', time: '4 jam lalu' },
    { id: '3', type: 'info', message: 'KSK: Laporan sustainability tersedia untuk review', time: '1 hari lalu' },
  ],
  recentActivities: [
    { id: '1', action: 'Manager Rudi (KSK) submitted monthly estate report', time: '30 menit lalu' },
    { id: '2', action: 'FSL quarterly performance review completed', time: '2 jam lalu' },
    { id: '3', action: 'New multi-company KPI standards implemented', time: '1 hari lalu' },
  ],
};

function AreaManagerDashboardContent() {
  const { user } = useAuth();
  const [selectedCompany, setSelectedCompany] = React.useState<string>('all');
  const [timeRange, setTimeRange] = React.useState<string>('30d');
  const [viewMode, setViewMode] = React.useState<'overview' | 'detailed' | 'comparison'>('overview');
  
  // Enhanced dashboard data loader with performance tracking
  const loadDashboardData = React.useCallback(async () => {
    // Simulate loading multi-company data
    await new Promise(resolve => setTimeout(resolve, 800));
    
    // In a real application, this would load:
    // - Multi-company performance metrics
    // - Direct reports data
    // - Cross-company analytics
    // - Real-time operational status
  }, []);

  // Use enhanced dashboard performance hook
  const dashboard = useRoleDashboardPerformance(loadDashboardData, {
    role: 'area_manager',
    pollingInterval: 90000, // 1.5 minutes for strategic overview
    websocketChannels: ['WEB_DASHBOARD', 'AREA_MANAGER', 'MULTI_COMPANY', 'REPORTING'],
    enableRealTimeUpdates: true,
    maxRetries: 3,
    performanceLogging: true,
  });
  
  const handleRefresh = React.useCallback(async () => {
    await dashboard.refresh();
  }, [dashboard]);
  
  const overviewStats = [
    {
      title: 'Total Companies',
      value: mockData.multiCompanyOverview.totalCompanies.toString(),
      icon: Building2,
      color: 'from-blue-500 to-blue-600',
      change: 'Multi-company oversight',
      changeType: 'positive' as const,
      subtitle: 'Active Operations',
      trend: '+0% vs last month',
      description: 'Companies under management'
    },
    {
      title: 'Operational Efficiency',
      value: `${mockData.multiCompanyOverview.avgEfficiency}%`,
      icon: Target,
      color: 'from-emerald-500 to-emerald-600',
      change: '+2.3% vs last month',
      changeType: 'positive' as const,
      subtitle: 'Cross-Company Average',
      trend: 'Trending up',
      description: 'Overall operational performance'
    },
    {
      title: 'Quality Score',
      value: `${mockData.multiCompanyOverview.qualityScore}%`,
      icon: Award,
      color: 'from-violet-500 to-violet-600',
      change: '+1.2% vs last month',
      changeType: 'positive' as const,
      subtitle: 'Grade A Standard',
      trend: 'Excellent',
      description: 'Product quality metrics'
    },
    {
      title: 'Monthly Harvest',
      value: formatWeight(mockData.multiCompanyOverview.totalHarvestMonth),
      icon: TrendingUp,
      color: 'from-green-500 to-green-600',
      change: '+8.5% vs last month',
      changeType: 'positive' as const,
      subtitle: 'All Companies Combined',
      trend: `${mockData.realTimeMetrics.currentHarvestRate} kg/hr current`,
      description: 'Total harvest production'
    },
    {
      title: 'Revenue Generated',
      value: formatCurrency(mockData.multiCompanyOverview.totalHarvestWages),
      icon: BarChart3,
      color: 'from-purple-500 to-purple-600',
      change: '+8.1% vs last month',
      changeType: 'positive' as const,
      subtitle: 'Harvest Wages Total',
      trend: 'Strong growth',
      description: 'Total compensation paid'
    },
    {
      title: 'Active Workforce',
      value: formatNumber(mockData.realTimeMetrics.activeWorkers),
      icon: Users,
      color: 'from-orange-500 to-orange-600',
      change: `${mockData.multiCompanyOverview.totalEstates} estates`,
      changeType: 'positive' as const,
      subtitle: 'Currently Working',
      trend: `${mockData.multiCompanyOverview.totalManagers} managers`,
      description: 'Personnel across all operations'
    },
    {
      title: 'System Health',
      value: `${mockData.realTimeMetrics.systemHealth}%`,
      icon: Activity,
      color: 'from-teal-500 to-teal-600',
      change: 'All systems operational',
      changeType: 'positive' as const,
      subtitle: 'Infrastructure Status',
      trend: 'Stable',
      description: 'Technology and equipment status'
    },
  ];

  const getCompanyStatusColor = (status: string) => {
    switch (status) {
      case 'excellent':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'good':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'needs-attention':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getCompanyStatusText = (status: string) => {
    switch (status) {
      case 'excellent':
        return 'Excellent';
      case 'good':
        return 'Good';
      case 'needs-attention':
        return 'Needs Attention';
      default:
        return 'Unknown';
    }
  };

  const getAlertColor = (type: string) => {
    switch (type) {
      case 'critical':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'warning':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'info':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-[1800px] mx-auto">
      {/* Enhanced Multi-Company Header */}
      <div className="bg-gradient-to-r from-slate-50 via-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
              <Globe className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-1">Multi-Company Operations Center</h2>
              {user?.assignedCompanyNames && user.assignedCompanyNames.length > 0 && (
                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2">
                    {user.assignedCompanyNames.map((companyName, index) => (
                      <Badge key={index} variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200 font-medium">
                        {companyName}
                      </Badge>
                    ))}
                    {user.assignedCompanyNames.length > 1 && (
                      <Badge variant="outline" className="text-blue-600 border-blue-300 font-medium">
                        <Building2 className="h-3 w-3 mr-1" />
                        Multi-Company Access
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center text-sm text-gray-500">
                      <Clock className="h-4 w-4 mr-1" />
                      Last sync: {dashboard.lastUpdate?.toLocaleTimeString() || mockData.multiCompanyOverview.lastSyncTime.toLocaleTimeString()}
                    </div>
                    {dashboard.isWebSocketConnected ? (
                      <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                        <Activity className="h-3 w-3 mr-1" />
                        Live Updates
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50">
                        <WifiOff className="h-3 w-3 mr-1" />
                        Offline Mode
                      </Badge>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          
          {/* Real-time Status Indicators */}
          <div className="flex items-center space-x-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-emerald-600">{mockData.realTimeMetrics.activeWorkers}</div>
              <div className="text-xs text-gray-500 uppercase tracking-wide">Active Workers</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{mockData.realTimeMetrics.trucksInTransit}</div>
              <div className="text-xs text-gray-500 uppercase tracking-wide">Trucks in Transit</div>
            </div>
            <div className="flex items-center space-x-2">
              <div className={cn(
                "w-3 h-3 rounded-full",
                mockData.multiCompanyOverview.operationalStatus === 'excellent' ? 'bg-green-500' :
                mockData.multiCompanyOverview.operationalStatus === 'good' ? 'bg-yellow-500' : 'bg-red-500'
              )}></div>
              <span className="text-sm font-medium text-gray-700">
                {mockData.multiCompanyOverview.operationalStatus === 'excellent' ? 'All Systems Operational' :
                 mockData.multiCompanyOverview.operationalStatus === 'good' ? 'Minor Issues' : 'Attention Needed'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Control Panel */}
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div className="flex items-center space-x-4">
          {/* Company Selector */}
          <div className="flex items-center space-x-2">
            <Building2 className="h-4 w-4 text-gray-500" />
            <Select value={selectedCompany} onValueChange={setSelectedCompany}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select Company" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  <div className="flex items-center space-x-2">
                    <Globe className="h-4 w-4" />
                    <span>All Companies</span>
                  </div>
                </SelectItem>
                {user?.assignedCompanyNames?.map((company, index) => (
                  <SelectItem key={index} value={company.toLowerCase().replace(/\s+/g, '_')}>
                    <div className="flex items-center space-x-2">
                      <Building className="h-4 w-4" />
                      <span>{company}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Time Range Selector */}
          <div className="flex items-center space-x-2">
            <Calendar className="h-4 w-4 text-gray-500" />
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24h">Last 24h</SelectItem>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
                <SelectItem value="90d">Last 90 days</SelectItem>
                <SelectItem value="1y">Last year</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* View Mode Tabs */}
          <Tabs value={viewMode} onValueChange={(value: any) => setViewMode(value)} className="">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="overview" className="text-xs">Overview</TabsTrigger>
              <TabsTrigger value="detailed" className="text-xs">Detailed</TabsTrigger>
              <TabsTrigger value="comparison" className="text-xs">Compare</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        
        <div className="flex items-center space-x-3">
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleRefresh}
            disabled={dashboard.refreshing}
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", dashboard.refreshing && "animate-spin")} />
            Refresh
          </Button>
          <Button variant="outline" size="sm">
            <Filter className="h-4 w-4 mr-2" />
            Filters
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export All
          </Button>
          <Button variant="outline" size="sm">
            <Settings className="h-4 w-4 mr-2" />
            Settings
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

      {/* Enhanced KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {overviewStats.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            whileHover={{ y: -2, transition: { duration: 0.2 } }}
          >
            <Card className="overflow-hidden border-0 shadow-md hover:shadow-xl transition-all duration-300">
              <CardContent className="p-0">
                <div className={`bg-gradient-to-br ${stat.color} p-6 text-white relative`}>
                  <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -mr-10 -mt-10" />
                  <div className="relative">
                    <div className="flex items-start justify-between mb-4">
                      <div className="bg-white/20 p-2.5 rounded-lg backdrop-blur-sm">
                        <stat.icon className="h-5 w-5" />
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-white/80 uppercase tracking-wide font-medium">{stat.subtitle}</div>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-medium text-white/90">{stat.title}</h3>
                      <div className="text-2xl font-bold">{stat.value}</div>
                      <div className="text-xs text-white/80">{stat.description}</div>
                    </div>
                  </div>
                </div>
                <div className="p-4 bg-white">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      {stat.changeType === 'positive' ? (
                        <div className="flex items-center text-emerald-600">
                          <ArrowUpRight className="h-3 w-3 mr-1" />
                          <span className="text-xs font-medium">{stat.change}</span>
                        </div>
                      ) : stat.changeType === 'negative' ? (
                        <div className="flex items-center text-red-600">
                          <ArrowDownRight className="h-3 w-3 mr-1" />
                          <span className="text-xs font-medium">{stat.change}</span>
                        </div>
                      ) : (
                        <div className="flex items-center text-gray-500">
                          <Minus className="h-3 w-3 mr-1" />
                          <span className="text-xs font-medium">{stat.change}</span>
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-500">{stat.trend}</div>
                    </div>
                  </div>
                  <div className="mt-2">
                    <div className="w-full bg-gray-100 rounded-full h-1.5">
                      <div 
                        className={cn(
                          "h-1.5 rounded-full transition-all duration-1000 ease-out",
                          stat.changeType === 'positive' ? 'bg-emerald-500' :
                          stat.changeType === 'negative' ? 'bg-red-500' : 'bg-gray-400'
                        )}
                        style={{ 
                          width: `${Math.min(100, Math.max(10, 
                            stat.title.includes('Efficiency') ? mockData.multiCompanyOverview.avgEfficiency :
                            stat.title.includes('Quality') ? mockData.multiCompanyOverview.qualityScore :
                            stat.title.includes('Health') ? mockData.realTimeMetrics.systemHealth :
                            75
                          ))}%` 
                        }}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-8">
        {/* Main Content */}
        <div className="lg:col-span-8 space-y-6">
          {/* Enhanced Company Performance Comparison */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Card className="border-0 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 border-b">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl text-gray-900">Multi-Company Performance Analytics</CardTitle>
                    <CardDescription className="text-gray-600 mt-1">
                      Real-time comparison and benchmarking across assigned companies
                    </CardDescription>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50">
                      <Activity className="h-3 w-3 mr-1" />
                      Live Data
                    </Badge>
                    <Button variant="outline" size="sm" className="bg-white">
                      <BarChart className="h-4 w-4 mr-2" />
                      Detailed Analytics
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-6">
                  {mockData.companyComparison.map((company, index) => (
                    <motion.div 
                      key={company.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.4, delay: index * 0.2 }}
                      whileHover={{ scale: 1.02, transition: { duration: 0.2 } }}
                      className="relative p-8 bg-gradient-to-br from-white via-gray-50 to-white rounded-2xl border border-gray-200 hover:border-blue-300 hover:shadow-2xl transition-all duration-300 cursor-pointer group"
                    >
                      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-100/20 to-purple-100/20 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-500" />
                      <div className="relative">
                        <div className="flex items-start justify-between mb-6">
                          <div className="flex items-start space-x-5">
                            <div className="relative">
                              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 via-purple-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-xl">
                                <Factory className="h-8 w-8 text-white" />
                              </div>
                              <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-2 border-white flex items-center justify-center">
                                <CheckCircle className="h-3 w-3 text-white" />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-center space-x-3">
                                <h4 className="font-bold text-gray-900 text-2xl">{company.name}</h4>
                                <Badge className="bg-gradient-to-r from-blue-100 to-purple-100 text-blue-800 border-blue-200 font-semibold px-3 py-1">
                                  {company.code}
                                </Badge>
                              </div>
                              <div className="flex items-center space-x-6 text-sm">
                                <div className="flex items-center space-x-2 text-gray-600">
                                  <MapPin className="h-4 w-4 text-blue-500" />
                                  <span className="font-medium">{company.location}</span>
                                </div>
                                <div className="flex items-center space-x-2 text-gray-600">
                                  <Building2 className="h-4 w-4 text-green-500" />
                                  <span className="font-medium">{company.totalEstates} estates</span>
                                </div>
                                <div className="flex items-center space-x-2 text-gray-600">
                                  <Users className="h-4 w-4 text-orange-500" />
                                  <span className="font-medium">{formatNumber(company.totalWorkers)} workers</span>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          <div className="text-right space-y-3">
                            <div className="flex items-center space-x-2">
                              <Badge className={cn('px-4 py-2 font-bold text-sm', getCompanyStatusColor(company.status))}>
                                {getCompanyStatusText(company.status)}
                              </Badge>
                            </div>
                            <div className="flex items-center justify-end space-x-2">
                              {company.trend === 'up' && (
                                <div className="flex items-center space-x-1 bg-green-50 px-3 py-1 rounded-full">
                                  <TrendingUp className="h-4 w-4 text-green-600" />
                                  <span className="text-sm text-green-700 font-semibold">Trending Up</span>
                                </div>
                              )}
                              {company.trend === 'down' && (
                                <div className="flex items-center space-x-1 bg-red-50 px-3 py-1 rounded-full">
                                  <TrendingDown className="h-4 w-4 text-red-600" />
                                  <span className="text-sm text-red-700 font-semibold">Trending Down</span>
                                </div>
                              )}
                              {company.trend === 'stable' && (
                                <div className="flex items-center space-x-1 bg-gray-50 px-3 py-1 rounded-full">
                                  <Activity className="h-4 w-4 text-gray-600" />
                                  <span className="text-sm text-gray-700 font-semibold">Stable</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                          <motion.div 
                            whileHover={{ scale: 1.05 }}
                            className="bg-gradient-to-br from-emerald-500 to-green-600 p-4 rounded-xl text-white shadow-lg"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="bg-white/20 p-2 rounded-lg">
                                <TrendingUp className="h-5 w-5" />
                              </div>
                              <div className="text-right">
                                <div className="text-xs opacity-90 uppercase tracking-wide">Harvest</div>
                              </div>
                            </div>
                            <div className="text-2xl font-bold mb-1">{formatWeight(company.totalHarvest)}</div>
                            <div className="text-xs opacity-80">All estates combined</div>
                          </motion.div>
                          
                          <motion.div 
                            whileHover={{ scale: 1.05 }}
                            className="bg-gradient-to-br from-purple-500 to-violet-600 p-4 rounded-xl text-white shadow-lg"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="bg-white/20 p-2 rounded-lg">
                                <BarChart3 className="h-5 w-5" />
                              </div>
                              <div className="text-right">
                                <div className="text-xs opacity-90 uppercase tracking-wide">Revenue</div>
                              </div>
                            </div>
                            <div className="text-2xl font-bold mb-1">{formatCurrency(company.totalHarvestWages)}</div>
                            <div className="text-xs opacity-80">Monthly wages</div>
                          </motion.div>
                          
                          <motion.div 
                            whileHover={{ scale: 1.05 }}
                            className="bg-gradient-to-br from-blue-500 to-cyan-600 p-4 rounded-xl text-white shadow-lg"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="bg-white/20 p-2 rounded-lg">
                                <Target className="h-5 w-5" />
                              </div>
                              <div className="text-right">
                                <div className="text-xs opacity-90 uppercase tracking-wide">Efficiency</div>
                              </div>
                            </div>
                            <div className="text-2xl font-bold mb-2">{company.efficiency}%</div>
                            <div className="w-full bg-white/20 rounded-full h-2">
                              <div 
                                className="bg-white h-2 rounded-full transition-all duration-1000 ease-out"
                                style={{ width: `${company.efficiency}%` }}
                              />
                            </div>
                          </motion.div>
                          
                          <motion.div 
                            whileHover={{ scale: 1.05 }}
                            className="bg-gradient-to-br from-orange-500 to-red-500 p-4 rounded-xl text-white shadow-lg"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="bg-white/20 p-2 rounded-lg">
                                <Users className="h-5 w-5" />
                              </div>
                              <div className="text-right">
                                <div className="text-xs opacity-90 uppercase tracking-wide">Team</div>
                              </div>
                            </div>
                            <div className="text-2xl font-bold mb-1">{company.totalManagers}</div>
                            <div className="text-xs opacity-80">{formatNumber(company.totalWorkers)} total workers</div>
                          </motion.div>
                        </div>
                        
                        {/* Enhanced Estates Overview */}
                        <div className="bg-gradient-to-r from-gray-50 to-blue-50 p-5 rounded-xl border border-gray-200">
                          <div className="flex items-center justify-between mb-4">
                            <h5 className="text-lg font-bold text-gray-800 flex items-center">
                              <Building2 className="h-5 w-5 mr-2 text-blue-600" />
                              Estates Performance
                            </h5>
                            <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">
                              {company.estates.length} Active
                            </Badge>
                          </div>
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {company.estates.map((estate, estateIndex) => (
                              <motion.div 
                                key={estateIndex} 
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: estateIndex * 0.1 }}
                                whileHover={{ scale: 1.02 }}
                                className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all duration-200"
                              >
                                <div className="flex items-center justify-between mb-3">
                                  <div className="flex items-center space-x-2">
                                    <div className="w-3 h-3 bg-green-500 rounded-full" />
                                    <h6 className="font-semibold text-gray-800 text-sm">{estate.name}</h6>
                                  </div>
                                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-gray-400 hover:text-blue-600">
                                    <Eye className="h-3 w-3" />
                                  </Button>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                  <div className="text-center bg-green-50 p-2 rounded-lg">
                                    <div className="text-sm font-bold text-green-700">{formatWeight(estate.harvest)}</div>
                                    <div className="text-xs text-green-600">Harvest</div>
                                  </div>
                                  <div className="text-center bg-blue-50 p-2 rounded-lg">
                                    <div className="text-sm font-bold text-blue-700">{estate.workers}</div>
                                    <div className="text-xs text-blue-600">Workers</div>
                                  </div>
                                </div>
                                <div className="mt-3">
                                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                                    <span>Productivity</span>
                                    <span>{Math.floor(estate.harvest / estate.workers)} kg/worker</span>
                                  </div>
                                  <Progress 
                                    value={Math.min(100, (estate.harvest / estate.workers) / 100 * 100)} 
                                    className="h-1.5"
                                  />
                                </div>
                              </motion.div>
                            ))}
                          </div>
                        </div>
                        
                        {/* Enhanced Action Footer */}
                        <div className="flex items-center justify-between pt-5 mt-5 border-t border-gray-200">
                          <div className="flex items-center space-x-6">
                            <div className="flex items-center space-x-2">
                              <div className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse" />
                              <span className="text-sm font-medium text-gray-700">Live Monitoring Active</span>
                            </div>
                            <div className="flex items-center space-x-2 text-sm text-gray-500">
                              <Clock className="h-4 w-4" />
                              <span>Last updated: 2 minutes ago</span>
                            </div>
                            <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                              <Zap className="h-3 w-3 mr-1" />
                              Real-time
                            </Badge>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button variant="outline" size="sm" className="text-sm">
                              <PieChart className="h-4 w-4 mr-2" />
                              Analytics
                            </Button>
                            <Button variant="default" size="sm" className="text-sm bg-blue-600 hover:bg-blue-700">
                              <Eye className="h-4 w-4 mr-2" />
                              Detailed View
                              <ChevronRight className="h-3 w-3 ml-1" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                  
                  {/* Cross-Company Summary */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6 }}
                    className="mt-6 p-6 bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl text-white"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                          <Globe className="h-6 w-6" />
                        </div>
                        <div>
                          <h3 className="text-xl font-bold">Multi-Company Summary</h3>
                          <p className="text-white/80 text-sm">Consolidated performance metrics</p>
                        </div>
                      </div>
                      <Button variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20">
                        <BarChart className="h-4 w-4 mr-2" />
                        Export Report
                      </Button>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                      <div className="text-center">
                        <div className="text-3xl font-bold mb-1">{formatWeight(mockData.multiCompanyOverview.totalHarvestMonth)}</div>
                        <div className="text-white/80 text-sm">Total Harvest</div>
                      </div>
                      <div className="text-center">
                        <div className="text-3xl font-bold mb-1">{mockData.multiCompanyOverview.avgEfficiency}%</div>
                        <div className="text-white/80 text-sm">Avg. Efficiency</div>
                      </div>
                      <div className="text-center">
                        <div className="text-3xl font-bold mb-1">{formatNumber(mockData.multiCompanyOverview.totalWorkers)}</div>
                        <div className="text-white/80 text-sm">Total Workers</div>
                      </div>
                      <div className="text-center">
                        <div className="text-3xl font-bold mb-1">{mockData.multiCompanyOverview.totalEstates}</div>
                        <div className="text-white/80 text-sm">Active Estates</div>
                      </div>
                    </div>
                  </motion.div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Direct Report Managers */}
          {user && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
            >
              <DirectReportsManager 
                areaManagerId={user.id} 
              />
            </motion.div>
          )}

          {/* Advanced Analytics & KPI Dashboard */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
          >
            <Card className="border-0 shadow-xl bg-gradient-to-br from-white to-gray-50">
              <CardHeader className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-t-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                      <BarChart3 className="h-6 w-6" />
                    </div>
                    <div>
                      <CardTitle className="text-white text-2xl">Advanced KPI Analytics</CardTitle>
                      <CardDescription className="text-white/80">
                        Real-time performance indicators across all assigned companies
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge className="bg-white/20 text-white border-white/30">
                      <Activity className="h-3 w-3 mr-1" />
                      Live
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                  <motion.div 
                    className="relative overflow-hidden bg-gradient-to-br from-emerald-500 via-green-500 to-teal-600 rounded-2xl p-8 text-white shadow-2xl"
                    whileHover={{ scale: 1.05, rotateY: 5 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -mr-12 -mt-12" />
                    <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/5 rounded-full -ml-8 -mb-8" />
                    <div className="relative">
                      <div className="flex items-center justify-between mb-6">
                        <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center shadow-lg backdrop-blur-sm">
                          <TrendingUp className="h-7 w-7" />
                        </div>
                        <div className="flex items-center space-x-1 bg-white/20 px-3 py-1 rounded-full">
                          <ArrowUpRight className="h-3 w-3" />
                          <span className="text-xs font-bold">+2.1%</span>
                        </div>
                      </div>
                      <div className="space-y-2 mb-4">
                        <div className="text-4xl font-black">8.5%</div>
                        <div className="text-lg font-semibold opacity-90">Multi-Company Growth</div>
                        <div className="text-sm opacity-75">vs last quarter</div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm opacity-80">
                          <span>Target: 7.5%</span>
                          <span className="font-semibold">113% achieved</span>
                        </div>
                        <div className="w-full bg-white/20 rounded-full h-3 backdrop-blur-sm">
                          <motion.div 
                            className="bg-white h-3 rounded-full shadow-sm"
                            initial={{ width: 0 }}
                            animate={{ width: '85%' }}
                            transition={{ duration: 2, delay: 0.5 }}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                  
                  <motion.div 
                    className="relative overflow-hidden bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 rounded-2xl p-8 text-white shadow-2xl"
                    whileHover={{ scale: 1.05, rotateY: -5 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="absolute top-0 left-0 w-20 h-20 bg-white/10 rounded-full -ml-10 -mt-10" />
                    <div className="absolute bottom-0 right-0 w-28 h-28 bg-white/5 rounded-full -mr-14 -mb-14" />
                    <div className="relative">
                      <div className="flex items-center justify-between mb-6">
                        <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center shadow-lg backdrop-blur-sm">
                          <Award className="h-7 w-7" />
                        </div>
                        <div className="flex items-center space-x-1 bg-white/20 px-3 py-1 rounded-full">
                          <ArrowUpRight className="h-3 w-3" />
                          <span className="text-xs font-bold">+3.2%</span>
                        </div>
                      </div>
                      <div className="space-y-2 mb-4">
                        <div className="text-4xl font-black">89%</div>
                        <div className="text-lg font-semibold opacity-90">Quality Index</div>
                        <div className="text-sm opacity-75">Grade A standard</div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm opacity-80">
                          <span>Target: 85%</span>
                          <span className="font-semibold">105% achieved</span>
                        </div>
                        <div className="w-full bg-white/20 rounded-full h-3 backdrop-blur-sm">
                          <motion.div 
                            className="bg-white h-3 rounded-full shadow-sm"
                            initial={{ width: 0 }}
                            animate={{ width: '89%' }}
                            transition={{ duration: 2, delay: 0.7 }}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                  
                  <motion.div 
                    className="relative overflow-hidden bg-gradient-to-br from-purple-500 via-violet-500 to-fuchsia-600 rounded-2xl p-8 text-white shadow-2xl"
                    whileHover={{ scale: 1.05, rotateY: 5 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
                    <div className="absolute bottom-0 left-0 w-12 h-12 bg-white/5 rounded-full -ml-6 -mb-6" />
                    <div className="relative">
                      <div className="flex items-center justify-between mb-6">
                        <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center shadow-lg backdrop-blur-sm">
                          <Target className="h-7 w-7" />
                        </div>
                        <div className="flex items-center space-x-1 bg-white/20 px-3 py-1 rounded-full">
                          <ArrowUpRight className="h-3 w-3" />
                          <span className="text-xs font-bold">+5.8%</span>
                        </div>
                      </div>
                      <div className="space-y-2 mb-4">
                        <div className="text-4xl font-black">92%</div>
                        <div className="text-lg font-semibold opacity-90">Cross-Company Efficiency</div>
                        <div className="text-sm opacity-75">operational optimization</div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm opacity-80">
                          <span>Target: 88%</span>
                          <span className="font-semibold">105% achieved</span>
                        </div>
                        <div className="w-full bg-white/20 rounded-full h-3 backdrop-blur-sm">
                          <motion.div 
                            className="bg-white h-3 rounded-full shadow-sm"
                            initial={{ width: 0 }}
                            animate={{ width: '92%' }}
                            transition={{ duration: 2, delay: 0.9 }}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                  
                  <motion.div 
                    className="relative overflow-hidden bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-500 rounded-2xl p-8 text-white shadow-2xl"
                    whileHover={{ scale: 1.05, rotateY: -5 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="absolute top-0 left-0 w-24 h-24 bg-white/10 rounded-full -ml-12 -mt-12" />
                    <div className="absolute bottom-0 right-0 w-20 h-20 bg-white/5 rounded-full -mr-10 -mb-10" />
                    <div className="relative">
                      <div className="flex items-center justify-between mb-6">
                        <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center shadow-lg backdrop-blur-sm">
                          <Activity className="h-7 w-7" />
                        </div>
                        <div className="flex items-center space-x-1 bg-white/20 px-3 py-1 rounded-full">
                          <Minus className="h-3 w-3" />
                          <span className="text-xs font-bold">stable</span>
                        </div>
                      </div>
                      <div className="space-y-2 mb-4">
                        <div className="text-4xl font-black">85%</div>
                        <div className="text-lg font-semibold opacity-90">Sustainability Index</div>
                        <div className="text-sm opacity-75">environmental compliance</div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm opacity-80">
                          <span>Target: 80%</span>
                          <span className="font-semibold">106% achieved</span>
                        </div>
                        <div className="w-full bg-white/20 rounded-full h-3 backdrop-blur-sm">
                          <motion.div 
                            className="bg-white h-3 rounded-full shadow-sm"
                            initial={{ width: 0 }}
                            animate={{ width: '85%' }}
                            transition={{ duration: 2, delay: 1.1 }}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Enhanced Sidebar */}
        <div className="lg:col-span-4 space-y-6">
          {/* Smart Alerts Panel */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.6 }}
          >
            <Card className="border-0 shadow-xl bg-gradient-to-br from-white to-red-50">
              <CardHeader className="bg-gradient-to-r from-red-500 to-orange-500 text-white rounded-t-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                      <AlertTriangle className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-white">Smart Alerts</CardTitle>
                      <div className="text-white/80 text-sm">Real-time monitoring</div>
                    </div>
                  </div>
                  <Badge className="bg-white/20 text-white border-white/30">
                    {mockData.multiCompanyOverview.activeAlerts}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-4">
                  {mockData.alerts.map((alert, index) => (
                    <motion.div 
                      key={alert.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className={cn(
                        'p-4 rounded-xl border-l-4 transition-all duration-200 hover:shadow-md cursor-pointer',
                        alert.type === 'critical' ? 'bg-red-50 border-l-red-500 border-red-200' :
                        alert.type === 'warning' ? 'bg-yellow-50 border-l-yellow-500 border-yellow-200' :
                        'bg-blue-50 border-l-blue-500 border-blue-200'
                      )}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-gray-800 mb-1">{alert.message}</p>
                          <div className="flex items-center space-x-2 text-xs text-gray-500">
                            <Clock className="h-3 w-3" />
                            <span>{alert.time}</span>
                          </div>
                        </div>
                        <div className={cn(
                          'w-3 h-3 rounded-full',
                          alert.type === 'critical' ? 'bg-red-500 animate-pulse' :
                          alert.type === 'warning' ? 'bg-yellow-500' : 'bg-blue-500'
                        )} />
                      </div>
                    </motion.div>
                  ))}
                </div>
                <div className="flex space-x-2 mt-4">
                  <Button variant="outline" className="flex-1 text-sm">
                    <Eye className="h-4 w-4 mr-2" />
                    View All
                  </Button>
                  <Button variant="outline" size="sm">
                    <Settings className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Activity Timeline */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.7 }}
          >
            <Card className="border-0 shadow-xl bg-gradient-to-br from-white to-blue-50">
              <CardHeader className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-t-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                      <Activity className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-white">Activity Timeline</CardTitle>
                      <div className="text-white/80 text-sm">Recent operations</div>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" className="text-white hover:bg-white/20">
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                <div className="relative">
                  <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-300 to-indigo-300" />
                  <div className="space-y-6">
                    {mockData.recentActivities.map((activity, index) => (
                      <motion.div 
                        key={activity.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.15 }}
                        className="relative flex items-start space-x-4"
                      >
                        <div className="relative z-10 w-3 h-3 bg-blue-500 rounded-full shadow-lg" />
                        <div className="flex-1 bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="text-sm font-medium text-gray-900 mb-1">{activity.action}</p>
                              <div className="flex items-center space-x-2 text-xs text-gray-500">
                                <Clock className="h-3 w-3" />
                                <span>{activity.time}</span>
                              </div>
                            </div>
                            <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-gray-400 hover:text-blue-600">
                              <ChevronRight className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
                <Button variant="outline" className="w-full mt-6 text-sm">
                  <Eye className="h-4 w-4 mr-2" />
                  View Complete Timeline
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* Advanced Action Center */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.8 }}
          >
            <Card className="border-0 shadow-xl bg-gradient-to-br from-white to-purple-50">
              <CardHeader className="bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-t-lg">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                    <Zap className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-white">Command Center</CardTitle>
                    <div className="text-white/80 text-sm">Quick multi-company actions</div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid grid-cols-2 gap-4">
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button className="w-full h-20 flex flex-col space-y-2 bg-gradient-to-br from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 shadow-lg">
                      <BarChart className="h-6 w-6" />
                      <span className="text-xs font-semibold">Analytics</span>
                    </Button>
                  </motion.div>
                  
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button variant="outline" className="w-full h-20 flex flex-col space-y-2 border-2 hover:bg-blue-50 hover:border-blue-300 shadow-sm">
                      <PieChart className="h-6 w-6 text-blue-600" />
                      <span className="text-xs font-semibold text-blue-600">Compare</span>
                    </Button>
                  </motion.div>
                  
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button variant="outline" className="w-full h-20 flex flex-col space-y-2 border-2 hover:bg-green-50 hover:border-green-300 shadow-sm">
                      <Download className="h-6 w-6 text-green-600" />
                      <span className="text-xs font-semibold text-green-600">Export</span>
                    </Button>
                  </motion.div>
                  
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button variant="outline" className="w-full h-20 flex flex-col space-y-2 border-2 hover:bg-orange-50 hover:border-orange-300 shadow-sm">
                      <Users className="h-6 w-6 text-orange-600" />
                      <span className="text-xs font-semibold text-orange-600">Teams</span>
                    </Button>
                  </motion.div>
                </div>
                
                {/* Additional Quick Actions */}
                <Separator className="my-4" />
                <div className="space-y-3">
                  <Button variant="ghost" className="w-full justify-start text-sm hover:bg-purple-50">
                    <Globe className="h-4 w-4 mr-3 text-purple-600" />
                    Switch Company Context
                  </Button>
                  <Button variant="ghost" className="w-full justify-start text-sm hover:bg-purple-50">
                    <Settings className="h-4 w-4 mr-3 text-purple-600" />
                    Dashboard Settings
                  </Button>
                  <Button variant="ghost" className="w-full justify-start text-sm hover:bg-purple-50">
                    <Bell className="h-4 w-4 mr-3 text-purple-600" />
                    Notification Center
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export default function AreaManagerDashboardPage() {
  return (
    <ProtectedRoute
      allowedRoles={['area_manager']}
      requiredPermissions={[PERMISSIONS.REPORT_VIEW]}
    >
      <DashboardLayout
        title="Multi-Company Dashboard"
        description="Overview dan analisis performa lintas perusahaan"
        breadcrumbItems={[
          { label: 'Area Manager', href: '/dashboard/area-manager' },
          { label: 'Multi-Company Overview' }
        ]}
      >
        <AreaManagerDashboardContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}