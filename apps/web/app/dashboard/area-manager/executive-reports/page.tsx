'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileText,
  TrendingUp, 
  TrendingDown,
  BarChart3,
  PieChart,
  Activity,
  Target,
  Award,
  Users,
  DollarSign,
  Calendar,
  Filter,
  Download,
  Settings,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Eye,
  RefreshCw,
  Globe,
  Building2,
  AlertTriangle,
  CheckCircle,
  Clock,
  Zap,
  Shield,
  TrendingUp as Growth,
  BarChart,
  LineChart,
  Briefcase,
  Star,
  Flag,
  AlertCircle,
  Info,
  Plus,
  Share,
  Printer,
  Mail,
  BookOpen,
  Gauge,
  Layers,
  Grid3x3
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

// Executive-level mock data for comprehensive reporting
const executiveReportsData = {
  reportingPeriod: 'Q3 2024',
  generatedAt: new Date(),
  
  // Executive Summary KPIs
  executiveSummary: {
    totalRevenue: 15750000000, // 15.75B IDR
    revenueGrowth: 12.8,
    operationalProfit: 4725000000, // 4.725B IDR  
    profitMargin: 30.0,
    totalHarvest: 1750000, // 1.75M kg
    harvestGrowth: 8.5,
    overallEfficiency: 91.2,
    sustainabilityScore: 88.5,
    riskScore: 'Low',
    complianceStatus: 98.7
  },

  // Financial Performance Metrics
  financialMetrics: {
    quarterlyRevenue: [
      { quarter: 'Q1 2024', revenue: 3450000000, profit: 1035000000 },
      { quarter: 'Q2 2024', revenue: 3890000000, profit: 1167000000 },
      { quarter: 'Q3 2024', revenue: 4250000000, profit: 1275000000 },
      { quarter: 'Q4 2024*', revenue: 4160000000, profit: 1248000000, projected: true }
    ],
    costAnalysis: {
      operationalCosts: 7875000000,
      laborCosts: 3937500000,
      equipmentCosts: 1575000000,
      sustainabilityCosts: 787500000,
      otherCosts: 1575000000
    },
    profitabilityByCompany: [
      { company: 'KSK', revenue: 8750000000, profit: 2625000000, margin: 30.0 },
      { company: 'FSL', revenue: 7000000000, profit: 2100000000, margin: 30.0 }
    ]
  },

  // Operational Excellence Metrics  
  operationalMetrics: {
    harvestEfficiency: {
      target: 85,
      actual: 91.2,
      trend: 'increasing',
      monthlyData: [87.5, 88.2, 89.1, 90.3, 90.8, 91.2]
    },
    qualityMetrics: {
      gradeAPercentage: 94.2,
      customerSatisfaction: 96.5,
      defectRate: 0.8,
      certificationCompliance: 99.2
    },
    sustainabilityKPIs: {
      carbonFootprint: 2.3, // tons CO2/ton output
      waterEfficiency: 88.5,
      wasteReduction: 92.1,
      renewableEnergy: 35.8
    },
    workforceMetrics: {
      totalEmployees: 1850,
      retentionRate: 94.2,
      safetyScore: 97.8,
      trainingCompliance: 96.5,
      productivityIndex: 108.5
    }
  },

  // Strategic Initiatives Tracking
  strategicInitiatives: [
    {
      id: 1,
      title: 'Digital Transformation Program',
      category: 'Technology',
      progress: 78,
      status: 'on_track',
      budget: 2500000000,
      spent: 1950000000,
      expectedCompletion: '2024-12-15',
      impact: 'high',
      description: 'Comprehensive digitalization of operations and reporting systems'
    },
    {
      id: 2, 
      title: 'Sustainability Certification Expansion',
      category: 'ESG',
      progress: 85,
      status: 'ahead',
      budget: 1200000000,
      spent: 900000000,
      expectedCompletion: '2024-11-30',
      impact: 'high',
      description: 'Achieve RSPO certification across all estates'
    },
    {
      id: 3,
      title: 'Market Expansion Initiative',
      category: 'Growth',
      progress: 45,
      status: 'at_risk',
      budget: 5000000000,
      spent: 1875000000,
      expectedCompletion: '2025-06-30',
      impact: 'critical',
      description: 'Expansion into European and North American markets'
    },
    {
      id: 4,
      title: 'Operational Excellence Program',
      category: 'Operations',
      progress: 92,
      status: 'ahead',
      budget: 1800000000,
      spent: 1440000000,
      expectedCompletion: '2024-10-31',
      impact: 'high',
      description: 'Lean manufacturing and continuous improvement implementation'
    }
  ],

  // Risk Assessment & Compliance
  riskCompliance: {
    overallRiskScore: 'Low',
    riskCategories: [
      { category: 'Operational Risk', score: 'Low', trend: 'stable', mitigation: 95 },
      { category: 'Financial Risk', score: 'Medium', trend: 'decreasing', mitigation: 88 },
      { category: 'Environmental Risk', score: 'Low', trend: 'decreasing', mitigation: 97 },
      { category: 'Regulatory Risk', score: 'Low', trend: 'stable', mitigation: 94 },
      { category: 'Market Risk', score: 'Medium', trend: 'stable', mitigation: 85 }
    ],
    complianceAreas: [
      { area: 'Environmental Regulations', score: 99.2, status: 'compliant' },
      { area: 'Labor Standards', score: 98.8, status: 'compliant' },
      { area: 'Food Safety Standards', score: 97.5, status: 'compliant' },
      { area: 'Financial Reporting', score: 100.0, status: 'compliant' },
      { area: 'Sustainability Certifications', score: 96.3, status: 'compliant' }
    ]
  },

  // Comparative Analysis Data
  benchmarkData: {
    industryAverages: {
      efficiency: 82.5,
      profitMargin: 25.2,
      sustainabilityScore: 78.3,
      qualityScore: 88.1
    },
    competitorComparison: {
      marketPosition: 2, // 2nd in market
      performanceVsTop: 94.8, // % of top performer
      growthRank: 3
    }
  }
};

function ExecutiveReportsDashboardContent() {
  const { user } = useAuth();
  const [selectedPeriod, setSelectedPeriod] = React.useState('Q3 2024');
  const [selectedCompany, setSelectedCompany] = React.useState('all');
  const [activeReport, setActiveReport] = React.useState<'summary' | 'financial' | 'operational' | 'strategic' | 'risk'>('summary');
  const [isGeneratingReport, setIsGeneratingReport] = React.useState(false);

  const handleGenerateReport = React.useCallback(async (format: 'pdf' | 'excel') => {
    setIsGeneratingReport(true);
    // Simulate report generation
    await new Promise(resolve => setTimeout(resolve, 2000));
    setIsGeneratingReport(false);
    
    // In real implementation, this would trigger actual report generation
    console.log(`Generating ${format} report for ${selectedPeriod}`);
  }, [selectedPeriod]);

  const getInitiativeStatusColor = (status: string) => {
    switch (status) {
      case 'ahead': return 'text-green-600 bg-green-100 border-green-300';
      case 'on_track': return 'text-blue-600 bg-blue-100 border-blue-300';
      case 'at_risk': return 'text-yellow-600 bg-yellow-100 border-yellow-300';
      case 'delayed': return 'text-red-600 bg-red-100 border-red-300';
      default: return 'text-gray-600 bg-gray-100 border-gray-300';
    }
  };

  const getInitiativeStatusIcon = (status: string) => {
    switch (status) {
      case 'ahead': return CheckCircle;
      case 'on_track': return Activity;
      case 'at_risk': return AlertCircle;
      case 'delayed': return AlertTriangle;
      default: return Clock;
    }
  };

  const getRiskScoreColor = (score: string) => {
    switch (score.toLowerCase()) {
      case 'low': return 'text-green-600 bg-green-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'high': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-[1800px] mx-auto">
      {/* Executive Header */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 text-white rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <div className="w-16 h-16 bg-gradient-to-br from-gold-400 to-yellow-500 rounded-2xl flex items-center justify-center shadow-xl">
              <Briefcase className="h-8 w-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold mb-2">Executive Performance Report</h1>
              <div className="flex items-center space-x-6 text-white/80">
                <div className="flex items-center space-x-2">
                  <Calendar className="h-4 w-4" />
                  <span>Reporting Period: {executiveReportsData.reportingPeriod}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Clock className="h-4 w-4" />
                  <span>Generated: {executiveReportsData.generatedAt.toLocaleString()}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Globe className="h-4 w-4" />
                  <span>Multi-Company Consolidated</span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <Badge className="bg-green-500/20 text-green-300 border-green-400 px-4 py-2">
              <CheckCircle className="h-4 w-4 mr-2" />
              Operational Excellence
            </Badge>
            <Badge className="bg-blue-500/20 text-blue-300 border-blue-400 px-4 py-2">
              <TrendingUp className="h-4 w-4 mr-2" />
              Strong Growth
            </Badge>
          </div>
        </div>
      </div>

      {/* Control Panel */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            {/* Period Selector */}
            <div className="flex items-center space-x-2">
              <Calendar className="h-5 w-5 text-gray-600" />
              <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Q1 2024">Q1 2024</SelectItem>
                  <SelectItem value="Q2 2024">Q2 2024</SelectItem>
                  <SelectItem value="Q3 2024">Q3 2024</SelectItem>
                  <SelectItem value="Q4 2024">Q4 2024 (Projected)</SelectItem>
                  <SelectItem value="YTD 2024">Year to Date 2024</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Company Filter */}
            <div className="flex items-center space-x-2">
              <Building2 className="h-5 w-5 text-gray-600" />
              <Select value={selectedCompany} onValueChange={setSelectedCompany}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Companies</SelectItem>
                  <SelectItem value="ksk">PT. Kalimantan Sawit Kusuma</SelectItem>
                  <SelectItem value="fsl">PT. Fajar Saudara Lestari</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Report Type Navigation */}
            <Tabs value={activeReport} onValueChange={(value: any) => setActiveReport(value)}>
              <TabsList className="h-12">
                <TabsTrigger value="summary" className="px-6">
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Summary
                </TabsTrigger>
                <TabsTrigger value="financial" className="px-6">
                  <DollarSign className="h-4 w-4 mr-2" />
                  Financial
                </TabsTrigger>
                <TabsTrigger value="operational" className="px-6">
                  <Gauge className="h-4 w-4 mr-2" />
                  Operations
                </TabsTrigger>
                <TabsTrigger value="strategic" className="px-6">
                  <Flag className="h-4 w-4 mr-2" />
                  Strategic
                </TabsTrigger>
                <TabsTrigger value="risk" className="px-6">
                  <Shield className="h-4 w-4 mr-2" />
                  Risk
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-3">
            <Button 
              variant="outline" 
              onClick={() => handleGenerateReport('excel')}
              disabled={isGeneratingReport}
              className="bg-green-50 border-green-300 text-green-700 hover:bg-green-100"
            >
              <Download className="h-4 w-4 mr-2" />
              Export Excel
            </Button>
            <Button 
              onClick={() => handleGenerateReport('pdf')}
              disabled={isGeneratingReport}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {isGeneratingReport ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4 mr-2" />
                  Generate PDF
                </>
              )}
            </Button>
            <Button variant="outline" className="px-3">
              <Share className="h-4 w-4" />
            </Button>
            <Button variant="outline" className="px-3">
              <Printer className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <Tabs value={activeReport} onValueChange={(value: any) => setActiveReport(value)}>
        {/* Executive Summary */}
        <TabsContent value="summary" className="space-y-6">
          {/* Key Performance Indicators */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                title: 'Total Revenue',
                value: formatCurrency(executiveReportsData.executiveSummary.totalRevenue),
                change: `+${executiveReportsData.executiveSummary.revenueGrowth}%`,
                trend: 'up',
                icon: DollarSign,
                color: 'from-green-500 to-emerald-600',
                description: 'Quarterly consolidated revenue'
              },
              {
                title: 'Profit Margin',
                value: `${executiveReportsData.executiveSummary.profitMargin}%`,
                change: '+2.1%',
                trend: 'up',
                icon: TrendingUp,
                color: 'from-blue-500 to-cyan-600',
                description: 'Operating profit margin'
              },
              {
                title: 'Operational Efficiency',
                value: `${executiveReportsData.executiveSummary.overallEfficiency}%`,
                change: '+3.8%',
                trend: 'up',
                icon: Target,
                color: 'from-purple-500 to-violet-600',
                description: 'Overall operational efficiency'
              },
              {
                title: 'Sustainability Score',
                value: `${executiveReportsData.executiveSummary.sustainabilityScore}%`,
                change: '+5.2%',
                trend: 'up',
                icon: Award,
                color: 'from-orange-500 to-red-500',
                description: 'ESG compliance and sustainability'
              }
            ].map((kpi, index) => (
              <motion.div
                key={kpi.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                whileHover={{ scale: 1.02 }}
              >
                <Card className="overflow-hidden border-0 shadow-xl">
                  <CardContent className="p-0">
                    <div className={`bg-gradient-to-br ${kpi.color} p-6 text-white`}>
                      <div className="flex items-center justify-between mb-4">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                          <kpi.icon className="h-6 w-6" />
                        </div>
                        <div className="flex items-center space-x-1 bg-white/20 px-3 py-1 rounded-full">
                          <ArrowUpRight className="h-3 w-3" />
                          <span className="text-xs font-bold">{kpi.change}</span>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-white/90 text-sm font-medium">{kpi.title}</h3>
                        <div className="text-3xl font-black">{kpi.value}</div>
                        <p className="text-white/70 text-xs">{kpi.description}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Performance Dashboard */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Revenue Trend */}
            <Card className="lg:col-span-2 border-0 shadow-xl">
              <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100">
                <CardTitle className="flex items-center">
                  <LineChart className="h-5 w-5 mr-2 text-blue-600" />
                  Quarterly Revenue Performance
                </CardTitle>
                <CardDescription>Revenue and profit trends across reporting periods</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {executiveReportsData.financialMetrics.quarterlyRevenue.map((quarter, index) => (
                    <div key={quarter.quarter} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                          <BarChart className="h-6 w-6 text-blue-600" />
                        </div>
                        <div>
                          <div className="font-semibold">{quarter.quarter}</div>
                          <div className="text-sm text-gray-600">
                            {quarter.projected ? 'Projected' : 'Actual'} Performance
                          </div>
                        </div>
                      </div>
                      <div className="text-right space-y-1">
                        <div className="font-bold text-lg">{formatCurrency(quarter.revenue)}</div>
                        <div className="text-sm text-gray-600">
                          Profit: {formatCurrency(quarter.profit)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Risk & Compliance Summary */}
            <Card className="border-0 shadow-xl">
              <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
                <CardTitle className="flex items-center">
                  <Shield className="h-5 w-5 mr-2 text-green-600" />
                  Risk & Compliance
                </CardTitle>
                <CardDescription>Current risk assessment and compliance status</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-6">
                  {/* Overall Risk Score */}
                  <div className="text-center">
                    <div className={cn('inline-flex items-center px-6 py-3 rounded-full text-lg font-bold', 
                      getRiskScoreColor(executiveReportsData.riskCompliance.overallRiskScore))}>
                      <Shield className="h-5 w-5 mr-2" />
                      {executiveReportsData.riskCompliance.overallRiskScore} Risk
                    </div>
                  </div>

                  {/* Compliance Score */}
                  <div className="text-center">
                    <div className="text-3xl font-black text-green-600 mb-2">
                      {executiveReportsData.executiveSummary.complianceStatus}%
                    </div>
                    <div className="text-sm text-gray-600">Overall Compliance</div>
                    <Progress value={executiveReportsData.executiveSummary.complianceStatus} className="mt-3 h-2" />
                  </div>

                  {/* Key Risk Areas */}
                  <div className="space-y-3">
                    <h4 className="font-semibold text-gray-800 text-sm">Risk Categories</h4>
                    {executiveReportsData.riskCompliance.riskCategories.slice(0, 3).map((risk, index) => (
                      <div key={risk.category} className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">{risk.category}</span>
                        <Badge variant="outline" className={cn(
                          risk.score === 'Low' ? 'border-green-300 text-green-700' :
                          risk.score === 'Medium' ? 'border-yellow-300 text-yellow-700' :
                          'border-red-300 text-red-700'
                        )}>
                          {risk.score}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Financial Performance */}
        <TabsContent value="financial" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Profitability Analysis */}
            <Card className="border-0 shadow-xl">
              <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
                <CardTitle className="flex items-center">
                  <DollarSign className="h-5 w-5 mr-2 text-green-600" />
                  Profitability by Company
                </CardTitle>
                <CardDescription>Revenue and profit margin analysis</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-6">
                  {executiveReportsData.financialMetrics.profitabilityByCompany.map((company, index) => (
                    <motion.div 
                      key={company.company}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.2 }}
                      className="p-5 bg-gradient-to-r from-white to-gray-50 rounded-xl border border-gray-200"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                            <Building2 className="h-5 w-5 text-green-600" />
                          </div>
                          <div>
                            <div className="font-bold text-lg">{company.company}</div>
                            <div className="text-sm text-gray-600">Quarterly Performance</div>
                          </div>
                        </div>
                        <Badge className="bg-green-100 text-green-800 border-green-300">
                          {company.margin}% Margin
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="text-center p-3 bg-blue-50 rounded-lg">
                          <div className="text-xl font-bold text-blue-600">
                            {formatCurrency(company.revenue)}
                          </div>
                          <div className="text-xs text-blue-700">Total Revenue</div>
                        </div>
                        <div className="text-center p-3 bg-green-50 rounded-lg">
                          <div className="text-xl font-bold text-green-600">
                            {formatCurrency(company.profit)}
                          </div>
                          <div className="text-xs text-green-700">Net Profit</div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Cost Structure Analysis */}
            <Card className="border-0 shadow-xl">
              <CardHeader className="bg-gradient-to-r from-purple-50 to-violet-50">
                <CardTitle className="flex items-center">
                  <PieChart className="h-5 w-5 mr-2 text-purple-600" />
                  Cost Structure Analysis
                </CardTitle>
                <CardDescription>Operational cost breakdown and efficiency</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {[
                    { label: 'Labor Costs', amount: executiveReportsData.financialMetrics.costAnalysis.laborCosts, color: 'bg-blue-500', percentage: 50 },
                    { label: 'Equipment & Maintenance', amount: executiveReportsData.financialMetrics.costAnalysis.equipmentCosts, color: 'bg-green-500', percentage: 20 },
                    { label: 'Sustainability Programs', amount: executiveReportsData.financialMetrics.costAnalysis.sustainabilityCosts, color: 'bg-purple-500', percentage: 10 },
                    { label: 'Other Operations', amount: executiveReportsData.financialMetrics.costAnalysis.otherCosts, color: 'bg-orange-500', percentage: 20 }
                  ].map((cost, index) => (
                    <div key={cost.label} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={cn('w-4 h-4 rounded-full', cost.color)} />
                          <span className="font-medium">{cost.label}</span>
                        </div>
                        <span className="font-bold">{formatCurrency(cost.amount)}</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <motion.div 
                          className={cn('h-2 rounded-full', cost.color)}
                          initial={{ width: 0 }}
                          animate={{ width: `${cost.percentage}%` }}
                          transition={{ duration: 1, delay: index * 0.2 }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <Separator className="my-6" />
                
                <div className="bg-gradient-to-r from-gray-50 to-gray-100 p-4 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Total Operational Costs</span>
                    <span className="text-xl font-bold">
                      {formatCurrency(executiveReportsData.financialMetrics.costAnalysis.operationalCosts)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Operational Excellence */}
        <TabsContent value="operational" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Operational KPIs */}
            <div className="lg:col-span-8 space-y-6">
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-cyan-50">
                  <CardTitle className="flex items-center">
                    <Gauge className="h-5 w-5 mr-2 text-blue-600" />
                    Operational Performance Metrics
                  </CardTitle>
                  <CardDescription>Key operational efficiency and quality indicators</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {[
                      {
                        label: 'Harvest Efficiency',
                        current: executiveReportsData.operationalMetrics.harvestEfficiency.actual,
                        target: executiveReportsData.operationalMetrics.harvestEfficiency.target,
                        unit: '%',
                        trend: 'up',
                        color: 'text-green-600'
                      },
                      {
                        label: 'Quality Score (Grade A)',
                        current: executiveReportsData.operationalMetrics.qualityMetrics.gradeAPercentage,
                        target: 90,
                        unit: '%',
                        trend: 'up',
                        color: 'text-blue-600'
                      },
                      {
                        label: 'Customer Satisfaction',
                        current: executiveReportsData.operationalMetrics.qualityMetrics.customerSatisfaction,
                        target: 95,
                        unit: '%',
                        trend: 'up',
                        color: 'text-purple-600'
                      },
                      {
                        label: 'Safety Score',
                        current: executiveReportsData.operationalMetrics.workforceMetrics.safetyScore,
                        target: 95,
                        unit: '%',
                        trend: 'stable',
                        color: 'text-orange-600'
                      }
                    ].map((metric, index) => (
                      <motion.div 
                        key={metric.label}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="bg-gradient-to-br from-white to-gray-50 p-6 rounded-xl border border-gray-200"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="font-semibold text-gray-800">{metric.label}</h4>
                          <div className="flex items-center space-x-1">
                            {metric.trend === 'up' && <TrendingUp className="h-4 w-4 text-green-500" />}
                            {metric.trend === 'stable' && <Activity className="h-4 w-4 text-blue-500" />}
                          </div>
                        </div>
                        
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className={cn('text-3xl font-bold', metric.color)}>
                              {metric.current}{metric.unit}
                            </span>
                            <span className="text-sm text-gray-500">
                              Target: {metric.target}{metric.unit}
                            </span>
                          </div>
                          <Progress value={(metric.current / metric.target) * 100} className="h-2" />
                          <div className="text-xs text-gray-500">
                            Performance: {((metric.current / metric.target) * 100).toFixed(1)}% of target
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Sustainability Metrics */}
            <div className="lg:col-span-4">
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
                  <CardTitle className="flex items-center">
                    <Layers className="h-5 w-5 mr-2 text-green-600" />
                    Sustainability KPIs
                  </CardTitle>
                  <CardDescription>Environmental and ESG performance</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-6">
                    {[
                      { label: 'Water Efficiency', value: executiveReportsData.operationalMetrics.sustainabilityKPIs.waterEfficiency, unit: '%' },
                      { label: 'Waste Reduction', value: executiveReportsData.operationalMetrics.sustainabilityKPIs.wasteReduction, unit: '%' },
                      { label: 'Renewable Energy', value: executiveReportsData.operationalMetrics.sustainabilityKPIs.renewableEnergy, unit: '%' }
                    ].map((metric, index) => (
                      <div key={metric.label} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-gray-700">{metric.label}</span>
                          <span className="font-bold text-green-600">{metric.value}{metric.unit}</span>
                        </div>
                        <Progress value={metric.value} className="h-2" />
                      </div>
                    ))}

                    <Separator className="my-4" />
                    
                    <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                      <div className="text-center">
                        <div className="text-sm text-green-700 mb-1">Carbon Footprint</div>
                        <div className="text-2xl font-bold text-green-800">
                          {executiveReportsData.operationalMetrics.sustainabilityKPIs.carbonFootprint} tons CO₂
                        </div>
                        <div className="text-xs text-green-600">per ton output</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Strategic Initiatives */}
        <TabsContent value="strategic" className="space-y-6">
          <div className="space-y-6">
            {executiveReportsData.strategicInitiatives.map((initiative, index) => {
              const StatusIcon = getInitiativeStatusIcon(initiative.status);
              return (
                <motion.div
                  key={initiative.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className="border-0 shadow-xl hover:shadow-2xl transition-shadow">
                    <CardContent className="p-8">
                      <div className="flex items-start justify-between mb-6">
                        <div className="flex items-start space-x-4">
                          <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center shadow-lg',
                            initiative.impact === 'critical' ? 'bg-red-100' :
                            initiative.impact === 'high' ? 'bg-blue-100' : 'bg-gray-100'
                          )}>
                            <Flag className={cn('h-6 w-6',
                              initiative.impact === 'critical' ? 'text-red-600' :
                              initiative.impact === 'high' ? 'text-blue-600' : 'text-gray-600'
                            )} />
                          </div>
                          <div>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">{initiative.title}</h3>
                            <p className="text-gray-600 max-w-2xl">{initiative.description}</p>
                            <div className="flex items-center space-x-4 mt-3">
                              <Badge variant="outline" className="border-gray-300">
                                {initiative.category}
                              </Badge>
                              <Badge className={cn('border', getInitiativeStatusColor(initiative.status))}>
                                <StatusIcon className="h-3 w-3 mr-1" />
                                {initiative.status.replace('_', ' ').toUpperCase()}
                              </Badge>
                              <Badge variant="outline" className={cn(
                                initiative.impact === 'critical' ? 'border-red-300 text-red-700' :
                                initiative.impact === 'high' ? 'border-blue-300 text-blue-700' :
                                'border-gray-300'
                              )}>
                                {initiative.impact.toUpperCase()} IMPACT
                              </Badge>
                            </div>
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <div className="text-3xl font-bold text-blue-600 mb-1">
                            {initiative.progress}%
                          </div>
                          <div className="text-sm text-gray-500">Complete</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                        <div className="bg-blue-50 p-4 rounded-lg">
                          <div className="text-sm text-blue-700 mb-1">Total Budget</div>
                          <div className="text-xl font-bold text-blue-800">
                            {formatCurrency(initiative.budget)}
                          </div>
                        </div>
                        <div className="bg-green-50 p-4 rounded-lg">
                          <div className="text-sm text-green-700 mb-1">Amount Spent</div>
                          <div className="text-xl font-bold text-green-800">
                            {formatCurrency(initiative.spent)}
                          </div>
                        </div>
                        <div className="bg-purple-50 p-4 rounded-lg">
                          <div className="text-sm text-purple-700 mb-1">Expected Completion</div>
                          <div className="text-lg font-bold text-purple-800">
                            {new Date(initiative.expectedCompletion).toLocaleDateString()}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium text-gray-600">Progress</span>
                          <span className="text-sm font-bold text-gray-800">{initiative.progress}%</span>
                        </div>
                        <Progress value={initiative.progress} className="h-3" />
                        <div className="flex justify-between items-center text-xs text-gray-500">
                          <span>Budget Utilization: {((initiative.spent / initiative.budget) * 100).toFixed(1)}%</span>
                          <span>Remaining: {formatCurrency(initiative.budget - initiative.spent)}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </TabsContent>

        {/* Risk & Compliance */}
        <TabsContent value="risk" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Risk Categories */}
            <Card className="border-0 shadow-xl">
              <CardHeader className="bg-gradient-to-r from-red-50 to-orange-50">
                <CardTitle className="flex items-center">
                  <AlertTriangle className="h-5 w-5 mr-2 text-red-600" />
                  Risk Assessment by Category
                </CardTitle>
                <CardDescription>Current risk levels and mitigation strategies</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-6">
                  {executiveReportsData.riskCompliance.riskCategories.map((risk, index) => (
                    <motion.div 
                      key={risk.category}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="p-4 bg-gradient-to-r from-white to-gray-50 rounded-lg border border-gray-200"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-semibold text-gray-800">{risk.category}</h4>
                        <div className="flex items-center space-x-2">
                          <Badge className={cn('border', getRiskScoreColor(risk.score))}>
                            {risk.score}
                          </Badge>
                          <div className="flex items-center text-xs text-gray-500">
                            {risk.trend === 'decreasing' && <TrendingDown className="h-3 w-3 text-green-500 mr-1" />}
                            {risk.trend === 'stable' && <Activity className="h-3 w-3 text-blue-500 mr-1" />}
                            {risk.trend === 'increasing' && <TrendingUp className="h-3 w-3 text-red-500 mr-1" />}
                            {risk.trend}
                          </div>
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-gray-600">Mitigation Effectiveness</span>
                          <span className="font-semibold">{risk.mitigation}%</span>
                        </div>
                        <Progress value={risk.mitigation} className="h-2" />
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Compliance Status */}
            <Card className="border-0 shadow-xl">
              <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
                <CardTitle className="flex items-center">
                  <CheckCircle className="h-5 w-5 mr-2 text-green-600" />
                  Compliance Status
                </CardTitle>
                <CardDescription>Regulatory and certification compliance levels</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-6">
                  {/* Overall Compliance Score */}
                  <div className="text-center bg-green-50 p-6 rounded-xl border border-green-200">
                    <div className="text-4xl font-black text-green-600 mb-2">
                      {executiveReportsData.executiveSummary.complianceStatus}%
                    </div>
                    <div className="text-green-700 font-semibold">Overall Compliance Score</div>
                    <Progress value={executiveReportsData.executiveSummary.complianceStatus} className="mt-4 h-3" />
                  </div>

                  {/* Compliance Areas */}
                  <div className="space-y-4">
                    <h4 className="font-semibold text-gray-800">Compliance Areas</h4>
                    {executiveReportsData.riskCompliance.complianceAreas.map((area, index) => (
                      <div key={area.area} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center space-x-3">
                          <div className="w-2 h-2 bg-green-500 rounded-full" />
                          <span className="font-medium text-sm">{area.area}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-green-600">{area.score}%</span>
                          <Badge className="bg-green-100 text-green-800 border-green-300 text-xs">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            {area.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ExecutiveReportsPage() {
  return (
    <ProtectedRoute
      allowedRoles={['area_manager']}
      requiredPermissions={[PERMISSIONS.REPORT_VIEW]}
    >
      <DashboardLayout
        title="Executive Performance Reports"
        description="Comprehensive strategic reporting and analysis for executive stakeholders"
        breadcrumbItems={[
          { label: 'Area Manager', href: '/dashboard/area-manager' },
          { label: 'Executive Reports' }
        ]}
      >
        <ExecutiveReportsDashboardContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}