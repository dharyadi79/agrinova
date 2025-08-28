'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Building2, 
  TrendingUp, 
  TrendingDown,
  BarChart3,
  PieChart,
  Activity,
  Target,
  Award,
  Users,
  MapPin,
  Calendar,
  Filter,
  Download,
  Settings,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Eye,
  RefreshCw,
  Zap,
  Globe,
  Factory,
  CheckCircle,
  AlertTriangle,
  Clock
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PERMISSIONS } from '@/types/auth';
import { formatWeight, formatCurrency, formatNumber } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';

// Enhanced mock data for company comparison
const companyComparisonData = {
  timeRange: '30d',
  lastUpdate: new Date(),
  companies: [
    {
      id: 'ksk_1',
      name: 'PT. KALIMANTAN SAWIT KUSUMA',
      code: 'KSK',
      location: 'Kalimantan',
      color: 'from-blue-500 to-blue-600',
      metrics: {
        totalHarvest: 425000,
        totalRevenue: 725000000,
        avgEfficiency: 89,
        qualityScore: 91,
        sustainability: 87,
        workers: 1050,
        estates: 5,
        managers: 2,
        monthlyGrowth: 8.5,
        costPerKg: 1706,
        productivity: 404, // kg per worker
        equipmentUtilization: 92,
        safetyScore: 88
      },
      trends: {
        harvest: 'up',
        efficiency: 'up', 
        quality: 'up',
        cost: 'down'
      },
      estates: [
        { name: 'Estate Kalimantan Prima', harvest: 125000, workers: 240, efficiency: 87 },
        { name: 'Estate Borneo Jaya', harvest: 118000, workers: 220, efficiency: 91 },
        { name: 'Estate Sawit Sejahtera', harvest: 98000, workers: 195, efficiency: 85 },
        { name: 'Estate Prima Lestari', harvest: 84000, workers: 195, efficiency: 92 }
      ]
    },
    {
      id: 'fsl_1', 
      name: 'PT. FAJAR SAUDARA LESTARI',
      code: 'FSL',
      location: 'Sumatera',
      color: 'from-green-500 to-green-600',
      metrics: {
        totalHarvest: 325000,
        totalRevenue: 525000000,
        avgEfficiency: 92,
        qualityScore: 94,
        sustainability: 90,
        workers: 800,
        estates: 3,
        managers: 2,
        monthlyGrowth: 12.3,
        costPerKg: 1615,
        productivity: 406, // kg per worker
        equipmentUtilization: 88,
        safetyScore: 95
      },
      trends: {
        harvest: 'up',
        efficiency: 'up',
        quality: 'up', 
        cost: 'stable'
      },
      estates: [
        { name: 'Estate Fajar Utama', harvest: 125000, workers: 280, efficiency: 94 },
        { name: 'Estate Saudara Lestari', harvest: 105000, workers: 260, efficiency: 90 },
        { name: 'Estate Fajar Sejahtera', harvest: 95000, workers: 260, efficiency: 92 }
      ]
    }
  ],
  benchmarks: {
    industryAverage: {
      efficiency: 85,
      qualityScore: 87,
      sustainability: 82,
      productivity: 380
    }
  }
};

function ComparisonDashboardContent() {
  const { user } = useAuth();
  const [timeRange, setTimeRange] = React.useState('30d');
  const [comparisonMode, setComparisonMode] = React.useState<'overview' | 'detailed' | 'estates'>('overview');
  const [selectedMetric, setSelectedMetric] = React.useState('efficiency');
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const handleRefresh = React.useCallback(async () => {
    setIsRefreshing(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setIsRefreshing(false);
  }, []);

  const getCompanyPerformanceRating = (company: any) => {
    const score = (company.metrics.avgEfficiency + company.metrics.qualityScore + company.metrics.sustainability) / 3;
    if (score >= 90) return { rating: 'Excellent', color: 'text-green-600', bgColor: 'bg-green-100' };
    if (score >= 85) return { rating: 'Good', color: 'text-blue-600', bgColor: 'bg-blue-100' };
    if (score >= 80) return { rating: 'Fair', color: 'text-yellow-600', bgColor: 'bg-yellow-100' };
    return { rating: 'Needs Improvement', color: 'text-red-600', bgColor: 'bg-red-100' };
  };

  const getBenchmarkComparison = (value: number, benchmark: number) => {
    const percentage = ((value - benchmark) / benchmark) * 100;
    return {
      percentage: percentage.toFixed(1),
      status: percentage > 0 ? 'above' : percentage < 0 ? 'below' : 'equal',
      color: percentage > 0 ? 'text-green-600' : percentage < 0 ? 'text-red-600' : 'text-gray-600'
    };
  };

  return (
    <div className="p-6 space-y-6 max-w-[1800px] mx-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-50 via-purple-50 to-indigo-50 border border-purple-100 rounded-xl p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 via-indigo-600 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
              <BarChart3 className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-1">Multi-Company Comparison</h2>
              <p className="text-gray-600">Detailed performance analysis across assigned companies</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <Badge variant="outline" className="text-purple-600 border-purple-300 bg-purple-50">
              <Activity className="h-3 w-3 mr-1" />
              Real-time Analysis
            </Badge>
            <div className="text-sm text-gray-500">
              Last updated: {companyComparisonData.lastUpdate.toLocaleTimeString()}
            </div>
          </div>
        </div>
      </div>

      {/* Controls & Tabs */}
      <Tabs value={comparisonMode} onValueChange={(value: any) => setComparisonMode(value)} className="space-y-6">
        <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center space-x-4">
            {/* Time Range */}
            <div className="flex items-center space-x-2">
              <Calendar className="h-4 w-4 text-gray-500" />
              <Select value={timeRange} onValueChange={setTimeRange}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="90d">Last 90 days</SelectItem>
                  <SelectItem value="1y">Last year</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Comparison Mode */}
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="detailed">Detailed</TabsTrigger>
              <TabsTrigger value="estates">By Estate</TabsTrigger>
            </TabsList>
          </div>

          <div className="flex items-center space-x-3">
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw className={cn("h-4 w-4 mr-2", isRefreshing && "animate-spin")} />
              Refresh
            </Button>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </div>

        <TabsContent value="overview" className="mt-6">
        {/* Key Metrics Comparison */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {companyComparisonData.companies.map((company, index) => (
            <motion.div
              key={company.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.2 }}
            >
              <Card className="border-0 shadow-xl">
                <CardHeader className={`bg-gradient-to-r ${company.color} text-white rounded-t-lg`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                        <Factory className="h-6 w-6" />
                      </div>
                      <div>
                        <CardTitle className="text-white text-lg">{company.name}</CardTitle>
                        <div className="flex items-center space-x-2 text-white/80 text-sm">
                          <MapPin className="h-3 w-3" />
                          <span>{company.location}</span>
                          <Badge className="bg-white/20 text-white border-white/30 text-xs">
                            {company.code}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      {(() => {
                        const rating = getCompanyPerformanceRating(company);
                        return (
                          <Badge className={`${rating.bgColor} ${rating.color} border-0`}>
                            {rating.rating}
                          </Badge>
                        );
                      })()}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-2 gap-6">
                    {/* Key Performance Indicators */}
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-gray-600">Total Harvest</span>
                          <div className="flex items-center space-x-1">
                            {company.trends.harvest === 'up' && <ArrowUpRight className="h-3 w-3 text-green-500" />}
                            <span className="text-lg font-bold">{formatWeight(company.metrics.totalHarvest)}</span>
                          </div>
                        </div>
                        <div className="text-xs text-gray-500">
                          Productivity: {company.metrics.productivity} kg/worker
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-gray-600">Revenue</span>
                          <span className="text-lg font-bold">{formatCurrency(company.metrics.totalRevenue)}</span>
                        </div>
                        <div className="text-xs text-gray-500">
                          Cost per kg: {formatCurrency(company.metrics.costPerKg)}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-gray-600">Growth Rate</span>
                          <div className="flex items-center space-x-1">
                            <ArrowUpRight className="h-3 w-3 text-green-500" />
                            <span className="text-lg font-bold text-green-600">+{company.metrics.monthlyGrowth}%</span>
                          </div>
                        </div>
                        <div className="text-xs text-gray-500">vs previous month</div>
                      </div>
                    </div>

                    {/* Performance Metrics */}
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-gray-600">Efficiency</span>
                          <span className="text-lg font-bold">{company.metrics.avgEfficiency}%</span>
                        </div>
                        <Progress value={company.metrics.avgEfficiency} className="h-2" />
                        <div className="text-xs text-gray-500 mt-1">
                          {(() => {
                            const benchmark = getBenchmarkComparison(company.metrics.avgEfficiency, companyComparisonData.benchmarks.industryAverage.efficiency);
                            return (
                              <span className={benchmark.color}>
                                {benchmark.percentage}% {benchmark.status} industry avg
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-gray-600">Quality Score</span>
                          <span className="text-lg font-bold">{company.metrics.qualityScore}%</span>
                        </div>
                        <Progress value={company.metrics.qualityScore} className="h-2" />
                        <div className="text-xs text-gray-500 mt-1">
                          {(() => {
                            const benchmark = getBenchmarkComparison(company.metrics.qualityScore, companyComparisonData.benchmarks.industryAverage.qualityScore);
                            return (
                              <span className={benchmark.color}>
                                {benchmark.percentage}% {benchmark.status} industry avg
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-gray-600">Sustainability</span>
                          <span className="text-lg font-bold">{company.metrics.sustainability}%</span>
                        </div>
                        <Progress value={company.metrics.sustainability} className="h-2" />
                        <div className="text-xs text-gray-500 mt-1">
                          {(() => {
                            const benchmark = getBenchmarkComparison(company.metrics.sustainability, companyComparisonData.benchmarks.industryAverage.sustainability);
                            return (
                              <span className={benchmark.color}>
                                {benchmark.percentage}% {benchmark.status} industry avg
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Resources Summary */}
                  <Separator className="my-6" />
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-2xl font-bold text-blue-600">{company.metrics.estates}</div>
                      <div className="text-sm text-gray-600">Estates</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-green-600">{formatNumber(company.metrics.workers)}</div>
                      <div className="text-sm text-gray-600">Workers</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-purple-600">{company.metrics.managers}</div>
                      <div className="text-sm text-gray-600">Managers</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Side-by-Side Comparison */}
        <Card className="border-0 shadow-xl">
          <CardHeader className="bg-gradient-to-r from-gray-100 to-gray-200 border-b">
            <CardTitle className="text-xl text-gray-900">Side-by-Side Performance Analysis</CardTitle>
            <CardDescription>Direct comparison of key performance indicators</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {[
                { label: 'Efficiency', key: 'avgEfficiency', unit: '%', icon: Target },
                { label: 'Quality Score', key: 'qualityScore', unit: '%', icon: Award },
                { label: 'Sustainability', key: 'sustainability', unit: '%', icon: Activity },
                { label: 'Productivity', key: 'productivity', unit: 'kg/worker', icon: TrendingUp }
              ].map((metric, index) => (
                <div key={metric.key} className="space-y-4">
                  <div className="flex items-center space-x-2 mb-4">
                    <metric.icon className="h-5 w-5 text-gray-600" />
                    <span className="font-semibold text-gray-800">{metric.label}</span>
                  </div>
                  
                  {companyComparisonData.companies.map((company) => (
                    <div key={company.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                      <div className="flex items-center space-x-2">
                        <div className={`w-3 h-3 rounded-full bg-gradient-to-r ${company.color}`} />
                        <span className="text-sm font-medium">{company.code}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-gray-900">
                          {company.metrics[metric.key as keyof typeof company.metrics]}{metric.unit}
                        </div>
                        {metric.key === 'avgEfficiency' && (
                          <div className="text-xs text-gray-500">
                            vs industry: {getBenchmarkComparison(
                              company.metrics.avgEfficiency, 
                              companyComparisonData.benchmarks.industryAverage.efficiency
                            ).percentage}%
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </TabsContent>

        <TabsContent value="detailed" className="mt-6">
        {/* Detailed Metrics Cards */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {companyComparisonData.companies.map((company) => (
            <Card key={company.id} className="border-0 shadow-xl">
              <CardHeader className={`bg-gradient-to-r ${company.color} text-white`}>
                <CardTitle className="flex items-center space-x-3">
                  <Factory className="h-6 w-6" />
                  <span>{company.name}</span>
                </CardTitle>
                <CardDescription className="text-white/80">
                  Comprehensive performance metrics
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-2 gap-6">
                  {/* Operational Metrics */}
                  <div className="space-y-4">
                    <h4 className="font-semibold text-gray-800 border-b pb-2">Operational</h4>
                    
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Equipment Utilization</span>
                        <span className="font-semibold">{company.metrics.equipmentUtilization}%</span>
                      </div>
                      
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Safety Score</span>
                        <span className="font-semibold">{company.metrics.safetyScore}%</span>
                      </div>
                      
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Cost Efficiency</span>
                        <span className="font-semibold">{formatCurrency(company.metrics.costPerKg)}/kg</span>
                      </div>
                    </div>
                  </div>

                  {/* Performance Indicators */}
                  <div className="space-y-4">
                    <h4 className="font-semibold text-gray-800 border-b pb-2">Performance</h4>
                    
                    <div className="space-y-3">
                      {[
                        { label: 'Efficiency', value: company.metrics.avgEfficiency, target: 85 },
                        { label: 'Quality', value: company.metrics.qualityScore, target: 90 },
                        { label: 'Sustainability', value: company.metrics.sustainability, target: 85 }
                      ].map((item) => (
                        <div key={item.label} className="space-y-1">
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">{item.label}</span>
                            <span className="font-semibold">{item.value}%</span>
                          </div>
                          <Progress value={item.value} className="h-2" />
                          <div className="text-xs text-gray-500">
                            Target: {item.target}% | 
                            <span className={item.value >= item.target ? 'text-green-600' : 'text-red-600'}>
                              {' '}{item.value >= item.target ? 'Achieved' : 'Below Target'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Estate Breakdown */}
                <Separator className="my-6" />
                <div>
                  <h4 className="font-semibold text-gray-800 mb-4">Estate Performance</h4>
                  <div className="grid grid-cols-1 gap-3">
                    {company.estates.map((estate, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div>
                          <div className="font-medium text-sm">{estate.name}</div>
                          <div className="text-xs text-gray-500">{estate.workers} workers</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-sm">{formatWeight(estate.harvest)}</div>
                          <div className="text-xs text-gray-500">{estate.efficiency}% efficiency</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>

        <TabsContent value="estates" className="mt-6">
        {/* Estate-level Comparison */}
        <div className="space-y-8">
          {companyComparisonData.companies.map((company) => (
            <Card key={company.id} className="border-0 shadow-xl">
              <CardHeader className={`bg-gradient-to-r ${company.color} text-white`}>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Building2 className="h-6 w-6" />
                    <span>{company.name} - Estate Analysis</span>
                  </div>
                  <Badge className="bg-white/20 text-white border-white/30">
                    {company.estates.length} Estates
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                  {company.estates.map((estate, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.1 }}
                      className="bg-gradient-to-br from-white to-gray-50 p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center space-x-2">
                          <div className="w-3 h-3 bg-green-500 rounded-full" />
                          <span className="font-semibold text-gray-800">{estate.name}</span>
                        </div>
                        <Badge variant="outline" className={
                          estate.efficiency >= 90 ? 'border-green-300 text-green-700' :
                          estate.efficiency >= 85 ? 'border-blue-300 text-blue-700' :
                          'border-yellow-300 text-yellow-700'
                        }>
                          {estate.efficiency}%
                        </Badge>
                      </div>
                      
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600">Total Harvest</span>
                          <span className="font-bold">{formatWeight(estate.harvest)}</span>
                        </div>
                        
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600">Workforce</span>
                          <span className="font-bold">{estate.workers} workers</span>
                        </div>
                        
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600">Productivity</span>
                          <span className="font-bold">{Math.round(estate.harvest / estate.workers)} kg/worker</span>
                        </div>
                        
                        <Separator />
                        
                        <div>
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-sm text-gray-600">Efficiency Score</span>
                            <span className="font-bold">{estate.efficiency}%</span>
                          </div>
                          <Progress value={estate.efficiency} className="h-2" />
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function AreaManagerComparisonPage() {
  return (
    <ProtectedRoute
      allowedRoles={['area_manager']}
      requiredPermissions={[PERMISSIONS.REPORT_VIEW]}
    >
      <DashboardLayout
        title="Multi-Company Comparison"
        description="Advanced performance analysis and benchmarking across assigned companies"
        breadcrumbItems={[
          { label: 'Area Manager', href: '/dashboard/area-manager' },
          { label: 'Company Comparison' }
        ]}
      >
        <ComparisonDashboardContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}