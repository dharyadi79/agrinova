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
  AlertTriangle,
  CheckCircle,
  Clock,
  MapPin,
  Activity,
  Zap,
  Target
} from 'lucide-react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { PERMISSIONS } from '@/types/auth';
import { formatWeight, formatCurrency, formatDate } from '@/lib/utils';
import { AssignedAreaManager } from '@/components/dashboard/assigned-area-manager';
import { useAuth } from '@/hooks/use-auth';

// Strategic overview data - focusing on high-level insights and trends
const mockStrategicData = {
  divisionTrends: {
    weeklyProgress: [
      { week: 'Minggu 1', divisiA: 95, divisiB: 87, divisiC: 91, divisiD: 78 },
      { week: 'Minggu 2', divisiA: 93, divisiB: 89, divisiC: 88, divisiD: 80 },
      { week: 'Minggu 3', divisiA: 97, divisiB: 85, divisiC: 92, divisiD: 75 },
      { week: 'Minggu 4', divisiA: 92, divisiB: 88, divisiC: 89, divisiD: 82 },
    ],
    monthlyTargets: {
      achieved: 87.2,
      target: 90,
      improvement: 2.3,
    },
  },
  crossDivisionInsights: [
    {
      id: '1',
      title: 'Best Practice Sharing Opportunity',
      description: 'Divisi A berhasil meningkatkan efisiensi 5% dengan rotasi mandor. Dapat diterapkan ke Divisi D.',
      impact: 'high',
      departments: ['Divisi A', 'Divisi D'],
      type: 'opportunity',
      timeframe: '2 minggu',
    },
    {
      id: '2',
      title: 'Resource Rebalancing Required',
      description: 'Ketidakseimbangan beban kerja: Divisi A (15:1) vs Divisi C (21:1) worker-mandor ratio.',
      impact: 'medium',
      departments: ['Divisi A', 'Divisi C'],
      type: 'optimization',
      timeframe: '1 bulan',
    },
    {
      id: '3',
      title: 'Quality Training Initiative',
      description: 'Divisi B dan D memerlukan training kualitas untuk mengurangi Grade C dari 10%+ menjadi <8%.',
      impact: 'high',
      departments: ['Divisi B', 'Divisi D'],
      type: 'improvement',
      timeframe: '3 minggu',
    },
  ],
  strategicKPIs: {
    overallEfficiency: 87,
    qualityIndex: 4.1,
    costPerKg: 1650,
    workerProductivity: 175,
    mandorUtilization: 89,
    blockCompletionRate: 85.7,
  },
  forecastingData: {
    nextWeekProjection: {
      expectedHarvest: 33500,
      confidence: 92,
      riskFactors: ['Cuaca hujan 40%', 'Kekurangan 2 karyawan Divisi D'],
    },
    monthEndProjection: {
      targetAchievement: 91,
      revenue: 2650000000,
      qualityDistribution: { gradeA: 62, gradeB: 28, gradeC: 10 },
    },
  },
  competitiveAnalysis: {
    industryBenchmark: {
      efficiency: 82,
      qualityIndex: 3.9,
      costPerKg: 1720,
    },
    performance: 'above_average', // above_average, average, below_average
    strengths: ['Efisiensi tinggi', 'Kualitas baik', 'Cost effective'],
    improvements: ['Standardisasi proses', 'Training mandor'],
  },
};

function ManagerOverviewContent() {
  const { user } = useAuth();
  
  const strategicMetrics = [
    {
      title: 'Efisiensi Keseluruhan',
      value: `${mockStrategicData.strategicKPIs.overallEfficiency}%`,
      benchmark: '82%',
      icon: TrendingUp,
      color: 'text-green-600 bg-green-100 dark:bg-green-900/20 dark:text-green-400',
      change: '+5% vs industri',
      changeType: 'increase' as const,
    },
    {
      title: 'Indeks Kualitas',
      value: mockStrategicData.strategicKPIs.qualityIndex.toString(),
      benchmark: '3.9',
      icon: Activity,
      color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400',
      change: '+0.2 vs benchmark',
      changeType: 'increase' as const,
    },
    {
      title: 'Cost per Kg',
      value: `Rp ${mockStrategicData.strategicKPIs.costPerKg.toLocaleString()}`,
      benchmark: `Rp ${mockStrategicData.competitiveAnalysis.industryBenchmark.costPerKg.toLocaleString()}`,
      icon: Target,
      color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400',
      change: 'Rp 70 lebih efisien',
      changeType: 'increase' as const,
    },
    {
      title: 'Target Achievement',
      value: `${mockStrategicData.divisionTrends.monthlyTargets.achieved}%`,
      benchmark: '90%',
      icon: Zap,
      color: 'text-orange-600 bg-orange-100 dark:bg-orange-900/20 dark:text-orange-400',
      change: `+${mockStrategicData.divisionTrends.monthlyTargets.improvement}% bulan ini`,
      changeType: 'increase' as const,
    },
  ];

  const getInsightColor = (type: string) => {
    switch (type) {
      case 'opportunity':
        return 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20';
      case 'optimization':
        return 'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/20';
      case 'improvement':
        return 'border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-900/20';
      default:
        return 'border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900/20';
    }
  };

  const getInsightIcon = (type: string) => {
    switch (type) {
      case 'opportunity':
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'optimization':
        return <Target className="h-4 w-4 text-blue-500" />;
      case 'improvement':
        return <Zap className="h-4 w-4 text-yellow-500" />;
      default:
        return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high':
        return 'bg-red-600';
      case 'medium':
        return 'bg-yellow-600';
      case 'low':
        return 'bg-green-600';
      default:
        return 'bg-gray-600';
    }
  };

  return (
    <div className="space-y-6">
      {/* Strategic KPI Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {strategicMetrics.map((metric, index) => (
          <motion.div
            key={metric.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
          >
            <Card className="hover:shadow-lg transition-shadow duration-300">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{metric.title}</p>
                    <p className="text-2xl font-bold text-foreground">{metric.value}</p>
                    <div className="flex items-center space-x-2 mt-1">
                      <p className="text-xs text-muted-foreground">vs {metric.benchmark}</p>
                      <p className={`text-xs font-medium ${
                        metric.changeType === 'increase' ? 'text-green-600 dark:text-green-400' : 
                        'text-red-600 dark:text-red-400'
                      }`}>
                        {metric.change}
                      </p>
                    </div>
                  </div>
                  <div className={`p-3 rounded-full ${metric.color}`}>
                    <metric.icon className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Division Performance Trends */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.5 }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <BarChart3 className="h-5 w-5" />
              <span>Tren Performa Divisi (4 Minggu Terakhir)</span>
            </CardTitle>
            <CardDescription>
              Monitoring efisiensi operasional antar divisi dalam tren bulanan
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-4 gap-4 mb-6">
              {['Divisi A', 'Divisi B', 'Divisi C', 'Divisi D'].map((division, index) => {
                const latestWeek = mockStrategicData.divisionTrends.weeklyProgress[3];
                const previousWeek = mockStrategicData.divisionTrends.weeklyProgress[2];
                const divisionKey = `divisi${String.fromCharCode(65 + index)}` as keyof typeof latestWeek;
                const currentValue = Number(latestWeek[divisionKey]) || 0;
                const previousValue = Number(previousWeek[divisionKey]) || 0;
                const change = currentValue - previousValue;
                
                return (
                  <div key={division} className="text-center p-4 bg-muted/50 rounded-lg">
                    <h4 className="font-semibold text-foreground">{division}</h4>
                    <div className="text-2xl font-bold text-foreground mt-2">{currentValue}%</div>
                    <div className={`text-sm mt-1 ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {change >= 0 ? '+' : ''}{change}% minggu ini
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Cross-Division Strategic Insights */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.6 }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Zap className="h-5 w-5" />
              <span>Strategic Insights & Initiatives</span>
            </CardTitle>
            <CardDescription>
              Peluang optimisasi dan inisiatif lintas divisi untuk peningkatan performa
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {mockStrategicData.crossDivisionInsights.map((insight, index) => (
                <motion.div
                  key={insight.id}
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
                          <Badge className={getImpactColor(insight.impact)}>
                            {insight.impact.charAt(0).toUpperCase() + insight.impact.slice(1)} Impact
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">{insight.description}</p>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            {insight.departments.map((dept) => (
                              <Badge key={dept} variant="outline" className="text-xs">
                                {dept}
                              </Badge>
                            ))}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Timeline: {insight.timeframe}
                          </div>
                        </div>
                      </div>
                    </div>
                    <Button size="sm" variant="outline">
                      <Eye className="h-3 w-3 mr-1" />
                      Plan Initiative
                    </Button>
                  </div>
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Forecasting & Projections */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.7 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5" />
                <span>Proyeksi & Forecasting</span>
              </CardTitle>
              <CardDescription>
                Prediksi performa dan pencapaian target berdasarkan data historis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Next Week Projection */}
              <div>
                <h4 className="font-medium text-foreground mb-3">Proyeksi Minggu Depan</h4>
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-muted-foreground">Expected Harvest</span>
                    <span className="font-semibold">{formatWeight(mockStrategicData.forecastingData.nextWeekProjection.expectedHarvest)}</span>
                  </div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm text-muted-foreground">Confidence Level</span>
                    <Badge variant="outline">{mockStrategicData.forecastingData.nextWeekProjection.confidence}%</Badge>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">Risk Factors:</p>
                    <div className="space-y-1">
                      {mockStrategicData.forecastingData.nextWeekProjection.riskFactors.map((risk, index) => (
                        <div key={index} className="text-xs bg-white dark:bg-gray-800 p-2 rounded border">
                          {risk}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Month End Projection */}
              <div>
                <h4 className="font-medium text-foreground mb-3">Proyeksi Akhir Bulan</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                    <div className="text-xl font-bold text-green-600 dark:text-green-400">
                      {mockStrategicData.forecastingData.monthEndProjection.targetAchievement}%
                    </div>
                    <div className="text-xs text-muted-foreground">Target Achievement</div>
                  </div>
                  <div className="text-center p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                    <div className="text-xl font-bold text-purple-600 dark:text-purple-400">
                      {formatCurrency(mockStrategicData.forecastingData.monthEndProjection.revenue)}
                    </div>
                    <div className="text-xs text-muted-foreground">Projected Revenue</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Competitive Analysis */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.8 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Target className="h-5 w-5" />
                <span>Competitive Analysis</span>
              </CardTitle>
              <CardDescription>
                Perbandingan performa dengan benchmark industri
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Industry Comparison */}
              <div>
                <h4 className="font-medium text-foreground mb-3">vs Industry Benchmark</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <span className="text-sm text-muted-foreground">Efisiensi</span>
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold">{mockStrategicData.strategicKPIs.overallEfficiency}%</span>
                      <Badge variant="outline" className="text-green-600 dark:text-green-400">
                        +{mockStrategicData.strategicKPIs.overallEfficiency - mockStrategicData.competitiveAnalysis.industryBenchmark.efficiency}%
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <span className="text-sm text-muted-foreground">Quality Index</span>
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold">{mockStrategicData.strategicKPIs.qualityIndex}</span>
                      <Badge variant="outline" className="text-green-600 dark:text-green-400">
                        +{(mockStrategicData.strategicKPIs.qualityIndex - mockStrategicData.competitiveAnalysis.industryBenchmark.qualityIndex).toFixed(1)}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <span className="text-sm text-muted-foreground">Cost per Kg</span>
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold">Rp {mockStrategicData.strategicKPIs.costPerKg.toLocaleString()}</span>
                      <Badge variant="outline" className="text-green-600 dark:text-green-400">
                        -Rp {(mockStrategicData.competitiveAnalysis.industryBenchmark.costPerKg - mockStrategicData.strategicKPIs.costPerKg).toLocaleString()}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>

              {/* Strengths & Improvements */}
              <div>
                <h4 className="font-medium text-foreground mb-3">Competitive Position</h4>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Keunggulan:</p>
                    <div className="flex flex-wrap gap-2">
                      {mockStrategicData.competitiveAnalysis.strengths.map((strength, index) => (
                        <Badge key={index} variant="outline" className="text-green-600 dark:text-green-400">
                          {strength}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Area Perbaikan:</p>
                    <div className="flex flex-wrap gap-2">
                      {mockStrategicData.competitiveAnalysis.improvements.map((improvement, index) => (
                        <Badge key={index} variant="outline" className="text-yellow-600 dark:text-yellow-400">
                          {improvement}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Strategic Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.9 }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Strategic Actions</CardTitle>
            <CardDescription>
              Aksi strategis untuk optimisasi performa divisi dan pencapaian target
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Button className="h-20 flex flex-col space-y-2 bg-blue-600 hover:bg-blue-700">
                <TrendingUp className="h-6 w-6" />
                <span>Strategic Planning</span>
              </Button>
              <Button variant="outline" className="h-20 flex flex-col space-y-2">
                <Target className="h-6 w-6" />
                <span>Benchmark Analysis</span>
              </Button>
              <Button variant="outline" className="h-20 flex flex-col space-y-2">
                <Zap className="h-6 w-6" />
                <span>Initiative Tracker</span>
              </Button>
              <Button variant="outline" className="h-20 flex flex-col space-y-2">
                <BarChart3 className="h-6 w-6" />
                <span>Forecasting Model</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

export default function ManagerOverviewPage() {
  return (
    <ProtectedRoute
      allowedRoles={['manager']}
      requiredPermissions={[PERMISSIONS.REPORT_VIEW]}
    >
      <DashboardLayout
        title="Strategic Overview"
        description="Insights strategis, forecasting, dan competitive analysis untuk optimisasi divisi"
        breadcrumbItems={[
          { label: 'Manager', href: '/dashboard/manager' },
          { label: 'Strategic Overview' }
        ]}
      >
        <ManagerOverviewContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}