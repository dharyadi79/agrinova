'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BarChart3,
  LineChart,
  PieChart,
  TrendingUp, 
  TrendingDown,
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
  Brain,
  Lightbulb,
  Compass,
  Map,
  Layers,
  Grid3x3,
  Radar,
  Satellite,
  Navigation,
  MapPin,
  Gauge,
  Cpu,
  Database,
  Workflow,
  GitBranch,
  Telescope,
  Microscope,
  Calculator,
  Beaker,
  FlaskConical,
  BarChart,
  Network,
  Crown,
  ChartLine,
  Sparkles,
  Crosshair,
  Focus,
  Scan,
  Search,
  Maximize,
  Minimize,
  Play,
  Pause,
  SkipForward,
  Rewind,
  FastForward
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
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';

// Ultra-advanced analytics data with AI-powered insights
const regionalAnalyticsData = {
  timestamp: new Date(),
  analysisEngine: 'AgrInova AI Analytics v3.2',
  
  // Real-time Regional Performance Matrix
  regionalMatrix: {
    kalimantan: {
      region: 'Kalimantan',
      companies: ['KSK'],
      totalEstates: 5,
      coverage: 32500, // hectares
      performance: {
        efficiency: 91.2,
        growth: 12.8,
        quality: 94.2,
        sustainability: 88.5,
        marketShare: 15.8,
        competitiveIndex: 94.7
      },
      forecasting: {
        nextQuarter: { growth: 14.2, confidence: 89 },
        nextYear: { growth: 16.8, confidence: 82 },
        marketTrend: 'accelerating'
      },
      coordinates: { lat: -0.7893, lng: 113.9213 }
    },
    sumatera: {
      region: 'Sumatera', 
      companies: ['FSL'],
      totalEstates: 3,
      coverage: 28400, // hectares
      performance: {
        efficiency: 92.1,
        growth: 15.3,
        quality: 96.1,
        sustainability: 90.2,
        marketShare: 12.4,
        competitiveIndex: 96.8
      },
      forecasting: {
        nextQuarter: { growth: 16.8, confidence: 92 },
        nextYear: { growth: 18.5, confidence: 85 },
        marketTrend: 'breakout'
      },
      coordinates: { lat: -0.5897, lng: 101.3431 }
    }
  },

  // Predictive Analytics Engine
  predictiveModels: {
    harvestForecasting: {
      algorithm: 'LSTM Neural Network',
      accuracy: 94.8,
      predictions: [
        { period: '2024 Q4', predicted: 1850000, confidence: 91, factors: ['seasonal', 'weather', 'capacity'] },
        { period: '2025 Q1', predicted: 1920000, confidence: 87, factors: ['expansion', 'efficiency', 'market'] },
        { period: '2025 Q2', predicted: 2050000, confidence: 83, factors: ['new_estates', 'technology', 'demand'] },
        { period: '2025 Q3', predicted: 2180000, confidence: 79, factors: ['full_capacity', 'optimization', 'scale'] }
      ]
    },
    marketTrendAnalysis: {
      algorithm: 'Advanced Time Series + ML',
      trendStrength: 'Strong Bullish',
      momentum: 85.6,
      volatility: 12.3,
      supportLevel: 1650000,
      resistanceLevel: 2250000,
      breakoutProbability: 78.9
    },
    riskAssessment: {
      algorithm: 'Monte Carlo + Bayesian',
      overallRisk: 'Low-Medium',
      riskFactors: [
        { factor: 'Weather Impact', probability: 23, severity: 'Medium', mitigation: 87 },
        { factor: 'Market Volatility', probability: 31, severity: 'High', mitigation: 72 },
        { factor: 'Supply Chain', probability: 18, severity: 'Low', mitigation: 94 },
        { factor: 'Regulatory Changes', probability: 15, severity: 'Medium', mitigation: 89 },
        { factor: 'Competition', probability: 28, severity: 'High', mitigation: 81 }
      ]
    }
  },

  // Advanced Market Intelligence
  marketIntelligence: {
    industryBenchmarks: {
      efficiency: { industry: 82.5, topQuartile: 89.2, ourPosition: 91.6 },
      quality: { industry: 88.1, topQuartile: 93.5, ourPosition: 95.1 },
      sustainability: { industry: 78.3, topQuartile: 86.1, ourPosition: 89.3 },
      growth: { industry: 8.2, topQuartile: 12.8, ourPosition: 14.0 }
    },
    competitorAnalysis: [
      { name: 'Competitor A', marketShare: 18.2, efficiency: 87.5, trend: 'stable' },
      { name: 'Competitor B', marketShare: 16.8, efficiency: 84.2, trend: 'declining' },
      { name: 'Competitor C', marketShare: 14.3, efficiency: 89.1, trend: 'growing' },
      { name: 'AgrInova', marketShare: 28.2, efficiency: 91.6, trend: 'accelerating' }
    ],
    marketDynamics: {
      demandGrowth: 12.8,
      priceVolatility: 8.4,
      supplyConstraints: 'Moderate',
      regulatoryImpact: 'Positive',
      technologyAdoption: 'High'
    }
  },

  // Strategic Intelligence Platform
  strategicIntelligence: {
    opportunityMatrix: [
      {
        opportunity: 'Digital Agriculture Expansion',
        impact: 'Very High',
        feasibility: 'High',
        timeline: '6-12 months',
        investment: 2800000000,
        expectedROI: 285,
        riskLevel: 'Medium'
      },
      {
        opportunity: 'Sustainable Certification Premium',
        impact: 'High',
        feasibility: 'Very High', 
        timeline: '3-6 months',
        investment: 1200000000,
        expectedROI: 340,
        riskLevel: 'Low'
      },
      {
        opportunity: 'Regional Market Expansion',
        impact: 'Very High',
        feasibility: 'Medium',
        timeline: '12-18 months',
        investment: 5500000000,
        expectedROI: 225,
        riskLevel: 'High'
      },
      {
        opportunity: 'Supply Chain Optimization',
        impact: 'Medium',
        feasibility: 'Very High',
        timeline: '2-4 months',
        investment: 900000000,
        expectedROI: 180,
        riskLevel: 'Very Low'
      }
    ],
    scenarioModeling: {
      baseCase: { growth: 14.0, probability: 65 },
      bullCase: { growth: 22.5, probability: 20 },
      bearCase: { growth: 8.2, probability: 15 }
    }
  },

  // AI-Powered Insights & Recommendations
  aiInsights: [
    {
      type: 'strategic',
      priority: 'high',
      title: 'Optimal Expansion Window Detected',
      insight: 'Market conditions show 89% alignment for regional expansion. Sumatera region shows breakout potential with 96.8 competitive index.',
      recommendation: 'Accelerate FSL expansion timeline by 3 months to capture emerging market opportunities.',
      confidence: 94,
      impact: '$2.1B potential additional revenue',
      timeframe: '6-12 months'
    },
    {
      type: 'operational',
      priority: 'high',
      title: 'Efficiency Optimization Opportunity',
      insight: 'Cross-regional knowledge transfer could boost Kalimantan efficiency by 0.9% based on Sumatera best practices.',
      recommendation: 'Implement inter-regional best practice sharing program focusing on quality control processes.',
      confidence: 87,
      impact: '0.9% efficiency gain = $180M annual value',
      timeframe: '2-4 months'
    },
    {
      type: 'market',
      priority: 'medium',
      title: 'Premium Market Positioning',
      insight: 'Sustainability scores 11.7% above industry average create premium pricing opportunities.',
      recommendation: 'Launch sustainability-premium product line targeting high-value market segments.',
      confidence: 82,
      impact: '8-12% price premium potential',
      timeframe: '4-8 months'
    },
    {
      type: 'risk',
      priority: 'medium',
      title: 'Supply Chain Resilience Enhancement',
      insight: 'Current supply chain shows 18% vulnerability to weather disruption based on Monte Carlo analysis.',
      recommendation: 'Diversify logistics partnerships and implement predictive supply chain monitoring.',
      confidence: 91,
      impact: 'Reduce disruption risk by 65%',
      timeframe: '3-6 months'
    }
  ],

  // Real-time Performance Metrics
  realTimeMetrics: {
    currentHarvestRate: 158.7, // kg per hour
    activeOperations: 847,
    systemHealth: 98.9,
    dataQuality: 99.2,
    predictionAccuracy: 94.8,
    alertStatus: 'All Clear'
  }
};

function RegionalAnalyticsDashboardContent() {
  const { user } = useAuth();
  const [activeAnalysis, setActiveAnalysis] = React.useState<'overview' | 'predictive' | 'regional' | 'market' | 'strategic' | 'optimization'>('overview');
  const [timeHorizon, setTimeHorizon] = React.useState('12m');
  const [confidenceThreshold, setConfidenceThreshold] = React.useState([80]);
  const [realTimeMode, setRealTimeMode] = React.useState(true);
  const [selectedRegion, setSelectedRegion] = React.useState('all');
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);

  const handleAdvancedAnalysis = React.useCallback(async (analysisType: string) => {
    setIsAnalyzing(true);
    // Simulate advanced AI analysis
    await new Promise(resolve => setTimeout(resolve, 3000));
    setIsAnalyzing(false);
    console.log(`Running advanced ${analysisType} analysis...`);
  }, []);

  const getInsightPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200';
      case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'low': return 'text-green-600 bg-green-50 border-green-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getInsightTypeIcon = (type: string) => {
    switch (type) {
      case 'strategic': return Telescope;
      case 'operational': return Gauge;
      case 'market': return TrendingUp;
      case 'risk': return Shield;
      default: return Brain;
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-[1800px] mx-auto">
      {/* Advanced Analytics Command Center Header */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-900 to-indigo-900 text-white rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <div className="w-16 h-16 bg-gradient-to-br from-purple-400 to-blue-500 rounded-2xl flex items-center justify-center shadow-xl">
              <Brain className="h-8 w-8 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-3 mb-2">
                <h1 className="text-3xl font-bold">Regional Analytics Intelligence</h1>
                <Badge className="bg-purple-500/20 text-purple-300 border-purple-400">
                  <Sparkles className="h-3 w-3 mr-1" />
                  AI-Powered
                </Badge>
              </div>
              <div className="flex items-center space-x-6 text-white/80">
                <div className="flex items-center space-x-2">
                  <Cpu className="h-4 w-4" />
                  <span>Engine: {regionalAnalyticsData.analysisEngine}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Database className="h-4 w-4" />
                  <span>Accuracy: {regionalAnalyticsData.predictiveModels.harvestForecasting.accuracy}%</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Zap className="h-4 w-4" />
                  <span>Real-time Processing</span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <div className="text-right">
              <div className="text-2xl font-bold text-green-300">
                {regionalAnalyticsData.realTimeMetrics.systemHealth}%
              </div>
              <div className="text-purple-200 text-sm">System Health</div>
            </div>
            <div className="w-20 h-20 relative">
              <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 36 36">
                <path
                  d="m18,2.0845 a 15.9155,15.9155 0 0,1 0,31.831 a 15.9155,15.9155 0 0,1 0,-31.831"
                  fill="none"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="2"
                />
                <motion.path
                  d="m18,2.0845 a 15.9155,15.9155 0 0,1 0,31.831 a 15.9155,15.9155 0 0,1 0,-31.831"
                  fill="none"
                  stroke="rgb(34, 197, 94)"
                  strokeWidth="2"
                  strokeDasharray={`${regionalAnalyticsData.realTimeMetrics.systemHealth}, 100`}
                  initial={{ strokeDasharray: "0, 100" }}
                  animate={{ strokeDasharray: `${regionalAnalyticsData.realTimeMetrics.systemHealth}, 100` }}
                  transition={{ duration: 2, ease: "easeInOut" }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <Activity className="h-6 w-6 text-green-400" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Advanced Control Matrix */}
      <Card className="border-0 shadow-2xl bg-gradient-to-r from-gray-50 to-white">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-8">
              {/* Analysis Engine Selector */}
              <div className="flex items-center space-x-3">
                <Radar className="h-5 w-5 text-purple-600" />
                <Tabs value={activeAnalysis} onValueChange={(value: any) => setActiveAnalysis(value)}>
                  <TabsList className="h-12 bg-white shadow-md">
                    <TabsTrigger value="overview" className="px-4">
                      <BarChart3 className="h-4 w-4 mr-2" />
                      Overview
                    </TabsTrigger>
                    <TabsTrigger value="predictive" className="px-4">
                      <Brain className="h-4 w-4 mr-2" />
                      Predictive
                    </TabsTrigger>
                    <TabsTrigger value="regional" className="px-4">
                      <Map className="h-4 w-4 mr-2" />
                      Regional
                    </TabsTrigger>
                    <TabsTrigger value="market" className="px-4">
                      <TrendingUp className="h-4 w-4 mr-2" />
                      Market
                    </TabsTrigger>
                    <TabsTrigger value="strategic" className="px-4">
                      <Telescope className="h-4 w-4 mr-2" />
                      Strategic
                    </TabsTrigger>
                    <TabsTrigger value="optimization" className="px-4">
                      <Target className="h-4 w-4 mr-2" />
                      Optimize
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {/* Time Horizon Control */}
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-gray-600" />
                <Select value={timeHorizon} onValueChange={setTimeHorizon}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3m">3 Months</SelectItem>
                    <SelectItem value="6m">6 Months</SelectItem>
                    <SelectItem value="12m">12 Months</SelectItem>
                    <SelectItem value="24m">24 Months</SelectItem>
                    <SelectItem value="60m">5 Years</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Real-time Toggle */}
              <div className="flex items-center space-x-2">
                <Zap className="h-4 w-4 text-green-600" />
                <Switch checked={realTimeMode} onCheckedChange={setRealTimeMode} />
                <span className="text-sm font-medium">Real-time</span>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <Button 
                onClick={() => handleAdvancedAnalysis('deep')}
                disabled={isAnalyzing}
                className="bg-purple-600 hover:bg-purple-700"
              >
                {isAnalyzing ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Microscope className="h-4 w-4 mr-2" />
                    Deep Analysis
                  </>
                )}
              </Button>
              <Button variant="outline">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeAnalysis} onValueChange={(value: any) => setActiveAnalysis(value)}>
        {/* Analytics Overview Dashboard */}
        <TabsContent value="overview" className="space-y-6">
          {/* Real-time Intelligence Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                title: 'AI Prediction Accuracy',
                value: `${regionalAnalyticsData.predictiveModels.harvestForecasting.accuracy}%`,
                change: '+2.3%',
                trend: 'up',
                icon: Brain,
                color: 'from-purple-500 to-violet-600',
                description: 'Machine learning model performance'
              },
              {
                title: 'Market Momentum',
                value: `${regionalAnalyticsData.predictiveModels.marketTrendAnalysis.momentum}`,
                change: '+12.8%',
                trend: 'up',
                icon: Radar,
                color: 'from-blue-500 to-cyan-600',
                description: 'Trend strength indicator'
              },
              {
                title: 'Competitive Index',
                value: '95.7',
                change: '+3.2%',
                trend: 'up',
                icon: Target,
                color: 'from-green-500 to-emerald-600',
                description: 'Market position strength'
              },
              {
                title: 'Risk Mitigation',
                value: '84.5%',
                change: '+5.1%',
                trend: 'up',
                icon: Shield,
                color: 'from-orange-500 to-red-500',
                description: 'Overall risk management'
              }
            ].map((metric, index) => (
              <motion.div
                key={metric.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                whileHover={{ scale: 1.02, rotateY: 5 }}
              >
                <Card className="overflow-hidden border-0 shadow-xl">
                  <CardContent className="p-0">
                    <div className={`bg-gradient-to-br ${metric.color} p-6 text-white relative overflow-hidden`}>
                      <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -mr-12 -mt-12" />
                      <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/5 rounded-full -ml-8 -mb-8" />
                      <div className="relative">
                        <div className="flex items-center justify-between mb-4">
                          <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                            <metric.icon className="h-6 w-6" />
                          </div>
                          <div className="flex items-center space-x-1 bg-white/20 px-3 py-1 rounded-full">
                            <ArrowUpRight className="h-3 w-3" />
                            <span className="text-xs font-bold">{metric.change}</span>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <h3 className="text-white/90 text-sm font-medium">{metric.title}</h3>
                          <div className="text-3xl font-black">{metric.value}</div>
                          <p className="text-white/70 text-xs">{metric.description}</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* AI-Powered Insights Panel */}
          <Card className="border-0 shadow-2xl">
            <CardHeader className="bg-gradient-to-r from-purple-50 to-blue-50 border-b">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Lightbulb className="h-6 w-6 text-purple-600" />
                  </div>
                  <div>
                    <CardTitle className="text-xl">AI-Generated Strategic Insights</CardTitle>
                    <CardDescription>Machine learning analysis and recommendations</CardDescription>
                  </div>
                </div>
                <Badge className="bg-purple-100 text-purple-800 border-purple-300">
                  <Brain className="h-3 w-3 mr-1" />
                  4 Active Insights
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-6">
                {regionalAnalyticsData.aiInsights.map((insight, index) => {
                  const IconComponent = getInsightTypeIcon(insight.type);
                  return (
                    <motion.div
                      key={insight.title}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.2 }}
                      className="relative p-6 bg-gradient-to-r from-white to-gray-50 rounded-xl border border-gray-200 hover:shadow-lg transition-all duration-300"
                    >
                      <div className="flex items-start space-x-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-purple-100 to-blue-100 rounded-xl flex items-center justify-center shadow-md">
                          <IconComponent className="h-6 w-6 text-purple-600" />
                        </div>
                        
                        <div className="flex-1 space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-lg font-bold text-gray-900">{insight.title}</h4>
                            <div className="flex items-center space-x-2">
                              <Badge className={cn('border', getInsightPriorityColor(insight.priority))}>
                                {insight.priority.toUpperCase()}
                              </Badge>
                              <Badge variant="outline" className="border-purple-300 text-purple-700">
                                {insight.confidence}% confidence
                              </Badge>
                            </div>
                          </div>
                          
                          <p className="text-gray-700 leading-relaxed">{insight.insight}</p>
                          
                          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                            <div className="flex items-start space-x-2">
                              <Compass className="h-5 w-5 text-blue-600 mt-0.5" />
                              <div>
                                <div className="font-semibold text-blue-900 mb-1">Recommended Action</div>
                                <p className="text-blue-800 text-sm">{insight.recommendation}</p>
                              </div>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div className="flex items-center justify-between">
                              <span className="text-gray-600">Expected Impact:</span>
                              <span className="font-semibold text-green-600">{insight.impact}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-gray-600">Implementation:</span>
                              <span className="font-semibold text-blue-600">{insight.timeframe}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Predictive Analytics Engine */}
        <TabsContent value="predictive" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Harvest Forecasting Model */}
            <div className="lg:col-span-2">
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
                  <CardTitle className="flex items-center">
                    <ChartLine className="h-5 w-5 mr-2 text-green-600" />
                    AI Harvest Forecasting Engine
                  </CardTitle>
                  <CardDescription>
                    LSTM Neural Network - {regionalAnalyticsData.predictiveModels.harvestForecasting.accuracy}% accuracy
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-6">
                    {/* Model Performance Metrics */}
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg">
                        <div className="text-2xl font-bold text-blue-600">
                          {regionalAnalyticsData.predictiveModels.harvestForecasting.accuracy}%
                        </div>
                        <div className="text-sm text-blue-700">Model Accuracy</div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg">
                        <div className="text-2xl font-bold text-purple-600">LSTM</div>
                        <div className="text-sm text-purple-700">Algorithm Type</div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-lg">
                        <div className="text-2xl font-bold text-green-600">4</div>
                        <div className="text-sm text-green-700">Quarters Ahead</div>
                      </div>
                    </div>

                    {/* Forecast Timeline */}
                    <div className="space-y-4">
                      <h4 className="font-semibold text-gray-800">Predictive Harvest Timeline</h4>
                      {regionalAnalyticsData.predictiveModels.harvestForecasting.predictions.map((prediction, index) => (
                        <motion.div 
                          key={prediction.period}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.1 }}
                          className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                          <div className="flex items-center space-x-4">
                            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                              <TrendingUp className="h-6 w-6 text-green-600" />
                            </div>
                            <div>
                              <div className="font-semibold text-gray-900">{prediction.period}</div>
                              <div className="text-sm text-gray-600">
                                Factors: {prediction.factors.join(', ')}
                              </div>
                            </div>
                          </div>
                          <div className="text-right space-y-1">
                            <div className="text-xl font-bold text-green-600">
                              {formatWeight(prediction.predicted)}
                            </div>
                            <div className="text-sm text-gray-500">
                              {prediction.confidence}% confidence
                            </div>
                            <Progress value={prediction.confidence} className="w-20 h-1" />
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Market Trend Analysis */}
            <div className="space-y-6">
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-cyan-50">
                  <CardTitle className="flex items-center">
                    <Radar className="h-5 w-5 mr-2 text-blue-600" />
                    Market Trend Engine
                  </CardTitle>
                  <CardDescription>Advanced time series + ML analysis</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-6">
                    {/* Trend Strength Indicator */}
                    <div className="text-center">
                      <div className="text-3xl font-black text-blue-600 mb-2">
                        {regionalAnalyticsData.predictiveModels.marketTrendAnalysis.trendStrength}
                      </div>
                      <div className="text-blue-700 font-semibold">Market Trend</div>
                    </div>

                    {/* Market Metrics */}
                    <div className="space-y-4">
                      {[
                        { label: 'Momentum', value: regionalAnalyticsData.predictiveModels.marketTrendAnalysis.momentum, unit: '%' },
                        { label: 'Volatility', value: regionalAnalyticsData.predictiveModels.marketTrendAnalysis.volatility, unit: '%' },
                        { label: 'Breakout Probability', value: regionalAnalyticsData.predictiveModels.marketTrendAnalysis.breakoutProbability, unit: '%' }
                      ].map((metric) => (
                        <div key={metric.label} className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium text-gray-700">{metric.label}</span>
                            <span className="font-bold text-blue-600">{metric.value}{metric.unit}</span>
                          </div>
                          <Progress value={metric.value} className="h-2" />
                        </div>
                      ))}
                    </div>

                    {/* Support/Resistance Levels */}
                    <div className="bg-gradient-to-r from-gray-50 to-gray-100 p-4 rounded-lg">
                      <h5 className="font-semibold text-gray-800 mb-3">Key Levels</h5>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-red-600">Resistance:</span>
                          <span className="font-bold">{formatWeight(regionalAnalyticsData.predictiveModels.marketTrendAnalysis.resistanceLevel)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-green-600">Support:</span>
                          <span className="font-bold">{formatWeight(regionalAnalyticsData.predictiveModels.marketTrendAnalysis.supportLevel)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Risk Assessment Matrix */}
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-red-50 to-orange-50">
                  <CardTitle className="flex items-center">
                    <Shield className="h-5 w-5 mr-2 text-red-600" />
                    Risk Assessment AI
                  </CardTitle>
                  <CardDescription>Monte Carlo + Bayesian analysis</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {/* Overall Risk Level */}
                    <div className="text-center bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                      <div className="text-xl font-bold text-yellow-700">
                        {regionalAnalyticsData.predictiveModels.riskAssessment.overallRisk}
                      </div>
                      <div className="text-yellow-600 text-sm">Overall Risk Level</div>
                    </div>

                    {/* Risk Factors */}
                    <div className="space-y-3">
                      {regionalAnalyticsData.predictiveModels.riskAssessment.riskFactors.slice(0, 3).map((risk, index) => (
                        <div key={risk.factor} className="p-3 bg-gray-50 rounded-lg">
                          <div className="flex justify-between items-center mb-2">
                            <span className="font-medium text-sm">{risk.factor}</span>
                            <Badge variant="outline" className={cn(
                              risk.severity === 'High' ? 'border-red-300 text-red-700' :
                              risk.severity === 'Medium' ? 'border-yellow-300 text-yellow-700' :
                              'border-green-300 text-green-700'
                            )}>
                              {risk.severity}
                            </Badge>
                          </div>
                          <div className="flex justify-between items-center text-xs text-gray-600">
                            <span>Probability: {risk.probability}%</span>
                            <span>Mitigation: {risk.mitigation}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Regional Performance Matrix */}
        <TabsContent value="regional" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {Object.values(regionalAnalyticsData.regionalMatrix).map((region, index) => (
              <motion.div
                key={region.region}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.2 }}
              >
                <Card className="border-0 shadow-xl hover:shadow-2xl transition-all duration-300">
                  <CardHeader className="bg-gradient-to-r from-indigo-50 to-purple-50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                          <MapPin className="h-6 w-6 text-white" />
                        </div>
                        <div>
                          <CardTitle className="text-xl text-gray-900">{region.region} Region</CardTitle>
                          <CardDescription>{region.totalEstates} estates • {formatNumber(region.coverage)} hectares</CardDescription>
                        </div>
                      </div>
                      <Badge className={cn('border px-3 py-1',
                        region.forecasting.marketTrend === 'breakout' ? 'border-green-300 text-green-700 bg-green-50' :
                        region.forecasting.marketTrend === 'accelerating' ? 'border-blue-300 text-blue-700 bg-blue-50' :
                        'border-gray-300'
                      )}>
                        {region.forecasting.marketTrend.toUpperCase()}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-6">
                      {/* Performance Metrics Grid */}
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { label: 'Efficiency', value: region.performance.efficiency, unit: '%', color: 'text-green-600' },
                          { label: 'Growth Rate', value: region.performance.growth, unit: '%', color: 'text-blue-600' },
                          { label: 'Quality Score', value: region.performance.quality, unit: '%', color: 'text-purple-600' },
                          { label: 'Market Share', value: region.performance.marketShare, unit: '%', color: 'text-orange-600' }
                        ].map((metric) => (
                          <div key={metric.label} className="bg-gray-50 p-4 rounded-lg">
                            <div className="text-sm text-gray-600 mb-1">{metric.label}</div>
                            <div className={cn('text-2xl font-bold', metric.color)}>
                              {metric.value}{metric.unit}
                            </div>
                          </div>
                        ))}
                      </div>

                      <Separator />

                      {/* Forecasting Intelligence */}
                      <div className="space-y-4">
                        <h4 className="font-semibold text-gray-800 flex items-center">
                          <Brain className="h-4 w-4 mr-2 text-purple-600" />
                          AI Forecasting
                        </h4>
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                            <div className="text-sm text-blue-700 mb-1">Next Quarter</div>
                            <div className="text-xl font-bold text-blue-800">
                              +{region.forecasting.nextQuarter.growth}%
                            </div>
                            <div className="text-xs text-blue-600">
                              {region.forecasting.nextQuarter.confidence}% confidence
                            </div>
                          </div>
                          
                          <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                            <div className="text-sm text-green-700 mb-1">Next Year</div>
                            <div className="text-xl font-bold text-green-800">
                              +{region.forecasting.nextYear.growth}%
                            </div>
                            <div className="text-xs text-green-600">
                              {region.forecasting.nextYear.confidence}% confidence
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Competitive Intelligence */}
                      <div className="bg-gradient-to-r from-purple-50 to-indigo-50 p-4 rounded-lg border border-purple-200">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-sm text-purple-700 font-medium">Competitive Index</div>
                            <div className="text-2xl font-bold text-purple-800">
                              {region.performance.competitiveIndex}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm text-purple-600">Market Position</div>
                            <div className="text-lg font-bold text-purple-700">Leading</div>
                          </div>
                        </div>
                        <Progress value={region.performance.competitiveIndex} className="mt-3 h-2" />
                      </div>

                      {/* Company Information */}
                      <div className="flex items-center justify-between pt-2 border-t">
                        <div className="flex items-center space-x-2">
                          <div className="w-3 h-3 bg-green-500 rounded-full" />
                          <span className="text-sm text-gray-600">Companies: {region.companies.join(', ')}</span>
                        </div>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4 mr-1" />
                          Details
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </TabsContent>

        {/* Market Intelligence Platform */}
        <TabsContent value="market" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Industry Benchmarking */}
            <div className="lg:col-span-2">
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-cyan-50">
                  <CardTitle className="flex items-center">
                    <BarChart className="h-5 w-5 mr-2 text-blue-600" />
                    Industry Benchmarking Intelligence
                  </CardTitle>
                  <CardDescription>Comparative analysis against industry leaders</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-6">
                    {Object.entries(regionalAnalyticsData.marketIntelligence.industryBenchmarks).map(([key, benchmark]) => (
                      <div key={key} className="p-5 bg-gradient-to-r from-white to-gray-50 rounded-xl border border-gray-200">
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="font-semibold text-gray-800 capitalize">
                            {key.replace(/([A-Z])/g, ' $1').trim()}
                          </h4>
                          <Badge className={cn(
                            benchmark.ourPosition > benchmark.topQuartile ? 'bg-green-100 text-green-800 border-green-300' :
                            benchmark.ourPosition > benchmark.industry ? 'bg-blue-100 text-blue-800 border-blue-300' :
                            'bg-yellow-100 text-yellow-800 border-yellow-300'
                          )}>
                            {benchmark.ourPosition > benchmark.topQuartile ? 'Market Leader' :
                             benchmark.ourPosition > benchmark.industry ? 'Above Average' : 'Below Average'}
                          </Badge>
                        </div>
                        
                        <div className="grid grid-cols-3 gap-4 mb-4">
                          <div className="text-center p-3 bg-red-50 rounded-lg">
                            <div className="text-lg font-bold text-red-600">
                              {typeof benchmark.industry === 'number' ? benchmark.industry.toFixed(1) : benchmark.industry}
                            </div>
                            <div className="text-xs text-red-700">Industry Avg</div>
                          </div>
                          <div className="text-center p-3 bg-blue-50 rounded-lg">
                            <div className="text-lg font-bold text-blue-600">
                              {typeof benchmark.topQuartile === 'number' ? benchmark.topQuartile.toFixed(1) : benchmark.topQuartile}
                            </div>
                            <div className="text-xs text-blue-700">Top Quartile</div>
                          </div>
                          <div className="text-center p-3 bg-green-50 rounded-lg">
                            <div className="text-lg font-bold text-green-600">
                              {typeof benchmark.ourPosition === 'number' ? benchmark.ourPosition.toFixed(1) : benchmark.ourPosition}
                            </div>
                            <div className="text-xs text-green-700">Our Position</div>
                          </div>
                        </div>
                        
                        <Progress 
                          value={typeof benchmark.ourPosition === 'number' ? 
                            (benchmark.ourPosition / Math.max(benchmark.topQuartile, benchmark.ourPosition)) * 100 : 0} 
                          className="h-2" 
                        />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Competitive Landscape */}
            <div className="space-y-6">
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50">
                  <CardTitle className="flex items-center">
                    <Crosshair className="h-5 w-5 mr-2 text-purple-600" />
                    Competitive Analysis
                  </CardTitle>
                  <CardDescription>Market position and competitor tracking</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {regionalAnalyticsData.marketIntelligence.competitorAnalysis.map((competitor, index) => (
                      <motion.div
                        key={competitor.name}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className={cn('p-4 rounded-lg border', 
                          competitor.name === 'AgrInova' ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'
                        )}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-2">
                            {competitor.name === 'AgrInova' && <Crown className="h-4 w-4 text-green-600" />}
                            <span className={cn('font-semibold',
                              competitor.name === 'AgrInova' ? 'text-green-800' : 'text-gray-800'
                            )}>
                              {competitor.name}
                            </span>
                          </div>
                          <div className="flex items-center space-x-1">
                            {competitor.trend === 'accelerating' && <TrendingUp className="h-4 w-4 text-green-500" />}
                            {competitor.trend === 'growing' && <TrendingUp className="h-4 w-4 text-blue-500" />}
                            {competitor.trend === 'stable' && <Activity className="h-4 w-4 text-gray-500" />}
                            {competitor.trend === 'declining' && <TrendingDown className="h-4 w-4 text-red-500" />}
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div>
                            <span className="text-gray-600">Market Share:</span>
                            <div className="font-bold text-gray-900">{competitor.marketShare}%</div>
                          </div>
                          <div>
                            <span className="text-gray-600">Efficiency:</span>
                            <div className="font-bold text-gray-900">{competitor.efficiency}%</div>
                          </div>
                        </div>
                        
                        <Progress 
                          value={competitor.marketShare} 
                          className={cn('h-2 mt-2',
                            competitor.name === 'AgrInova' ? 'bg-green-100' : 'bg-gray-100'
                          )} 
                        />
                      </motion.div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Market Dynamics */}
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-orange-50 to-red-50">
                  <CardTitle className="flex items-center">
                    <Activity className="h-5 w-5 mr-2 text-orange-600" />
                    Market Dynamics
                  </CardTitle>
                  <CardDescription>Real-time market intelligence</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {[
                      { label: 'Demand Growth', value: regionalAnalyticsData.marketIntelligence.marketDynamics.demandGrowth, unit: '%' },
                      { label: 'Price Volatility', value: regionalAnalyticsData.marketIntelligence.marketDynamics.priceVolatility, unit: '%' }
                    ].map((metric) => (
                      <div key={metric.label} className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">{metric.label}</span>
                        <span className="font-bold text-orange-600">{metric.value}{metric.unit}</span>
                      </div>
                    ))}
                    
                    <Separator />
                    
                    {[
                      { label: 'Supply Constraints', value: regionalAnalyticsData.marketIntelligence.marketDynamics.supplyConstraints },
                      { label: 'Regulatory Impact', value: regionalAnalyticsData.marketIntelligence.marketDynamics.regulatoryImpact },
                      { label: 'Technology Adoption', value: regionalAnalyticsData.marketIntelligence.marketDynamics.technologyAdoption }
                    ].map((factor) => (
                      <div key={factor.label} className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">{factor.label}</span>
                        <Badge variant="outline" className={cn(
                          factor.value === 'High' || factor.value === 'Positive' ? 'border-green-300 text-green-700' :
                          factor.value === 'Moderate' ? 'border-yellow-300 text-yellow-700' :
                          'border-gray-300'
                        )}>
                          {factor.value}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Strategic Planning Intelligence */}
        <TabsContent value="strategic" className="space-y-6">
          <div className="space-y-8">
            {/* Opportunity Matrix */}
            <Card className="border-0 shadow-xl">
              <CardHeader className="bg-gradient-to-r from-indigo-50 to-purple-50">
                <CardTitle className="flex items-center">
                  <Telescope className="h-5 w-5 mr-2 text-indigo-600" />
                  Strategic Opportunity Matrix
                </CardTitle>
                <CardDescription>AI-identified growth opportunities with impact analysis</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {regionalAnalyticsData.strategicIntelligence.opportunityMatrix.map((opportunity, index) => (
                    <motion.div
                      key={opportunity.opportunity}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.1 }}
                      className="p-6 bg-gradient-to-br from-white to-gray-50 rounded-xl border border-gray-200 hover:shadow-lg transition-all duration-300"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h4 className="text-lg font-bold text-gray-900 mb-2">{opportunity.opportunity}</h4>
                          <div className="flex items-center space-x-3">
                            <Badge className={cn('border',
                              opportunity.impact === 'Very High' ? 'border-green-300 text-green-700 bg-green-50' :
                              opportunity.impact === 'High' ? 'border-blue-300 text-blue-700 bg-blue-50' :
                              'border-gray-300'
                            )}>
                              {opportunity.impact} Impact
                            </Badge>
                            <Badge variant="outline" className={cn(
                              opportunity.riskLevel === 'Very Low' || opportunity.riskLevel === 'Low' ? 'border-green-300 text-green-700' :
                              opportunity.riskLevel === 'Medium' ? 'border-yellow-300 text-yellow-700' :
                              'border-red-300 text-red-700'
                            )}>
                              {opportunity.riskLevel} Risk
                            </Badge>
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <div className="text-2xl font-bold text-green-600">{opportunity.expectedROI}%</div>
                          <div className="text-sm text-green-700">Expected ROI</div>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className="bg-blue-50 p-3 rounded-lg">
                          <div className="text-sm text-blue-700">Investment Required</div>
                          <div className="text-lg font-bold text-blue-800">
                            {formatCurrency(opportunity.investment)}
                          </div>
                        </div>
                        <div className="bg-purple-50 p-3 rounded-lg">
                          <div className="text-sm text-purple-700">Timeline</div>
                          <div className="text-lg font-bold text-purple-800">{opportunity.timeline}</div>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2 text-sm text-gray-600">
                          <Gauge className="h-4 w-4" />
                          <span>Feasibility: {opportunity.feasibility}</span>
                        </div>
                        <Button variant="outline" size="sm">
                          <Eye className="h-4 w-4 mr-1" />
                          Analyze
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Scenario Modeling */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
                  <CardTitle className="text-center">Base Case Scenario</CardTitle>
                  <CardDescription className="text-center">Most likely outcome</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="text-center space-y-4">
                    <div className="text-4xl font-black text-green-600">
                      +{regionalAnalyticsData.strategicIntelligence.scenarioModeling.baseCase.growth}%
                    </div>
                    <div className="text-green-700 font-semibold">Growth Rate</div>
                    <Progress value={regionalAnalyticsData.strategicIntelligence.scenarioModeling.baseCase.probability} className="h-3" />
                    <div className="text-sm text-gray-600">
                      {regionalAnalyticsData.strategicIntelligence.scenarioModeling.baseCase.probability}% probability
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-cyan-50">
                  <CardTitle className="text-center">Bull Case Scenario</CardTitle>
                  <CardDescription className="text-center">Optimistic outcome</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="text-center space-y-4">
                    <div className="text-4xl font-black text-blue-600">
                      +{regionalAnalyticsData.strategicIntelligence.scenarioModeling.bullCase.growth}%
                    </div>
                    <div className="text-blue-700 font-semibold">Growth Rate</div>
                    <Progress value={regionalAnalyticsData.strategicIntelligence.scenarioModeling.bullCase.probability} className="h-3" />
                    <div className="text-sm text-gray-600">
                      {regionalAnalyticsData.strategicIntelligence.scenarioModeling.bullCase.probability}% probability
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-red-50 to-orange-50">
                  <CardTitle className="text-center">Bear Case Scenario</CardTitle>
                  <CardDescription className="text-center">Conservative outcome</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="text-center space-y-4">
                    <div className="text-4xl font-black text-red-600">
                      +{regionalAnalyticsData.strategicIntelligence.scenarioModeling.bearCase.growth}%
                    </div>
                    <div className="text-red-700 font-semibold">Growth Rate</div>
                    <Progress value={regionalAnalyticsData.strategicIntelligence.scenarioModeling.bearCase.probability} className="h-3" />
                    <div className="text-sm text-gray-600">
                      {regionalAnalyticsData.strategicIntelligence.scenarioModeling.bearCase.probability}% probability
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Performance Optimization Engine */}
        <TabsContent value="optimization" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Optimization Controls */}
            <div className="lg:col-span-4">
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-purple-50 to-indigo-50">
                  <CardTitle className="flex items-center">
                    <Settings className="h-5 w-5 mr-2 text-purple-600" />
                    Optimization Controls
                  </CardTitle>
                  <CardDescription>Fine-tune analysis parameters</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-6">
                    {/* Confidence Threshold */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-gray-700">Confidence Threshold</label>
                        <span className="text-sm font-bold text-purple-600">{confidenceThreshold[0]}%</span>
                      </div>
                      <Slider
                        value={confidenceThreshold}
                        onValueChange={setConfidenceThreshold}
                        max={100}
                        step={5}
                        className="w-full"
                      />
                      <div className="text-xs text-gray-500">
                        Minimum confidence level for recommendations
                      </div>
                    </div>

                    {/* Regional Focus */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-700">Regional Focus</label>
                      <Select value={selectedRegion} onValueChange={setSelectedRegion}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Regions</SelectItem>
                          <SelectItem value="kalimantan">Kalimantan</SelectItem>
                          <SelectItem value="sumatera">Sumatera</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Analysis Controls */}
                    <div className="space-y-4">
                      <Button 
                        onClick={() => handleAdvancedAnalysis('optimization')}
                        className="w-full bg-purple-600 hover:bg-purple-700"
                        disabled={isAnalyzing}
                      >
                        {isAnalyzing ? (
                          <>
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                            Optimizing...
                          </>
                        ) : (
                          <>
                            <Target className="h-4 w-4 mr-2" />
                            Run Optimization
                          </>
                        )}
                      </Button>
                      
                      <Button variant="outline" className="w-full">
                        <Download className="h-4 w-4 mr-2" />
                        Export Results
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Optimization Results */}
            <div className="lg:col-span-8">
              <Card className="border-0 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
                  <CardTitle className="flex items-center">
                    <Target className="h-5 w-5 mr-2 text-green-600" />
                    Performance Optimization Results
                  </CardTitle>
                  <CardDescription>AI-generated optimization recommendations</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-6">
                    {/* Optimization Summary */}
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-lg">
                        <div className="text-3xl font-bold text-green-600">12.8%</div>
                        <div className="text-sm text-green-700">Potential Improvement</div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg">
                        <div className="text-3xl font-bold text-blue-600">₹2.1B</div>
                        <div className="text-sm text-blue-700">Value Creation</div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg">
                        <div className="text-3xl font-bold text-purple-600">6</div>
                        <div className="text-sm text-purple-700">Key Actions</div>
                      </div>
                    </div>

                    {/* Optimization Recommendations */}
                    <div className="space-y-4">
                      <h4 className="font-semibold text-gray-800">Priority Optimization Actions</h4>
                      {[
                        {
                          title: 'Cross-Regional Knowledge Transfer',
                          impact: 'High',
                          effort: 'Low',
                          timeline: '2-3 months',
                          value: '₹180M annually'
                        },
                        {
                          title: 'Predictive Maintenance Implementation',
                          impact: 'Very High',
                          effort: 'Medium',
                          timeline: '4-6 months',
                          value: '₹320M annually'
                        },
                        {
                          title: 'Supply Chain AI Optimization',
                          impact: 'High',
                          effort: 'High',
                          timeline: '8-12 months',
                          value: '₹450M annually'
                        }
                      ].map((action, index) => (
                        <motion.div
                          key={action.title}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.1 }}
                          className="p-4 bg-white border border-gray-200 rounded-lg hover:shadow-md transition-shadow"
                        >
                          <div className="flex items-center justify-between mb-3">
                            <h5 className="font-semibold text-gray-900">{action.title}</h5>
                            <div className="flex items-center space-x-2">
                              <Badge className={cn(
                                action.impact === 'Very High' ? 'bg-green-100 text-green-800 border-green-300' :
                                action.impact === 'High' ? 'bg-blue-100 text-blue-800 border-blue-300' :
                                'bg-gray-100 text-gray-800 border-gray-300'
                              )}>
                                {action.impact} Impact
                              </Badge>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-3 gap-4 text-sm">
                            <div>
                              <span className="text-gray-600">Effort Required:</span>
                              <div className="font-semibold">{action.effort}</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Timeline:</span>
                              <div className="font-semibold">{action.timeline}</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Expected Value:</span>
                              <div className="font-semibold text-green-600">{action.value}</div>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function RegionalAnalyticsPage() {
  return (
    <ProtectedRoute
      allowedRoles={['area_manager']}
      requiredPermissions={[PERMISSIONS.REPORT_VIEW]}
    >
      <DashboardLayout
        title="Regional Analytics Intelligence"
        description="AI-powered multi-company analytics and strategic intelligence platform"
        breadcrumbItems={[
          { label: 'Area Manager', href: '/dashboard/area-manager' },
          { label: 'Regional Analytics' }
        ]}
      >
        <RegionalAnalyticsDashboardContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}