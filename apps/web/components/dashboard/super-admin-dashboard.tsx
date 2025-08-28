'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Activity,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  Users,
  Building,
  GitBranch,
  RefreshCw,
  BarChart3,
  PieChart,
  Clock,
  Shield
} from 'lucide-react';
import { motion } from 'framer-motion';

// Import our components
import { SuperAdminStatistics, SystemStatistics as LocalSystemStatistics } from './super-admin-statistics';
import { GlobalSearch, SearchResult } from './global-search';
import { MultiAssignmentAnalytics as MultiAssignmentAnalyticsComponent, MultiAssignmentData } from './multi-assignment-analytics';

// Import types and API services
import { User, Company, Estate, Divisi, Block } from '@/types/auth';
import { 
  SuperAdminAPI, 
  SystemStatistics, 
  MultiAssignmentAnalytics, 
  SystemActivity 
} from '@/lib/api/super-admin-api';

export function SuperAdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Data states
  const [companies, setCompanies] = useState<Company[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [activities, setActivities] = useState<SystemActivity[]>([]);
  
  // Statistics and system data
  const [systemStats, setSystemStats] = useState<SystemStatistics | null>(null);
  const [multiAssignmentData, setMultiAssignmentData] = useState<MultiAssignmentAnalytics | null>(null);
  
  // Error handling
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Load data from real API endpoints in parallel
      const [
        companiesData, 
        usersResponse, 
        systemStatsData, 
        multiAssignmentAnalyticsData,
        activitiesResponse
      ] = await Promise.all([
        SuperAdminAPI.getAllCompanies(),
        SuperAdminAPI.getAllUsers({ limit: 100 }), // Respect API limit constraints
        SuperAdminAPI.getSystemStatistics(),
        SuperAdminAPI.getMultiAssignmentAnalytics(),
        SuperAdminAPI.getSystemActivities(1, 10) // Get recent 10 activities
      ]);
      
      setCompanies(companiesData);
      setUsers(usersResponse.data);
      setSystemStats(systemStatsData);
      setMultiAssignmentData(multiAssignmentAnalyticsData);
      setActivities(activitiesResponse.data);
      
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      setError('Failed to load dashboard data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setTimeout(() => setRefreshing(false), 1000);
  };

  const handleSearchResults = (results: SearchResult[]) => {
    console.log('Search results:', results);
    // You can add state to display search results if needed
  };

  const handleEntitySelect = (result: SearchResult) => {
    // Navigate to entity or show details
    console.log('Entity selected:', result);
  };

  const handleUserSelect = (user: User) => {
    // Navigate to user details or show user modal
    console.log('User selected:', user);
  };

  const handleOptimizeAssignments = async () => {
    try {
      const result = await SuperAdminAPI.optimizeAssignments({
        balanceWorkload: true,
        minimizeOverlaps: true,
        dryRun: false
      });
      console.log('Assignment optimization result:', result);
      // You can show a success message or refresh the data
      if (result.success) {
        await loadDashboardData(); // Refresh data to show changes
      }
    } catch (error) {
      console.error('Assignment optimization failed:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <AlertTriangle className="h-12 w-12 text-red-500" />
        <div className="text-center">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
            Error Loading Dashboard
          </h3>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button onClick={loadDashboardData} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Super Admin Dashboard
          </h1>
          <p className="text-muted-foreground mt-2 text-lg">
            Complete oversight and control of the Agrinova ecosystem
          </p>
        </div>
        <Button
          onClick={handleRefresh}
          disabled={refreshing}
          variant="outline"
          className="flex items-center gap-2 h-10 px-4 hover:bg-blue-50 dark:hover:bg-blue-950/20 border-blue-200 dark:border-blue-800"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Data
        </Button>
      </div>

      {/* Global Search */}
      <div className="max-w-3xl">
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 p-6 rounded-xl border border-blue-100 dark:border-blue-800/50">
          <div className="mb-3">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">
              Global Search
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Search across all companies, users, estates, and divisions in the system
            </p>
          </div>
          <GlobalSearch
            onSearchResults={handleSearchResults}
            onEntitySelect={handleEntitySelect}
            placeholder="Start typing to search..."
            className="w-full"
          />
        </div>
      </div>

      {/* Quick Stats Cards */}
      {systemStats && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              System Overview
            </h2>
            <Badge variant="secondary" className="px-3 py-1">
              Last updated: {systemStats.lastUpdated.toLocaleTimeString()}
            </Badge>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-blue-500 to-blue-600 text-white">
                <div className="absolute inset-0 bg-black/10"></div>
                <CardHeader className="relative flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-blue-50">Total Users</CardTitle>
                  <Users className="h-5 w-5 text-blue-100" />
                </CardHeader>
                <CardContent className="relative">
                  <div className="text-3xl font-bold mb-1">{systemStats.totalUsers.toLocaleString()}</div>
                  <p className="text-xs text-blue-100">
                    <span className="inline-flex items-center">
                      <TrendingUp className="h-3 w-3 mr-1" />
                      +{systemStats.trends.users}% from last month
                    </span>
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-green-500 to-green-600 text-white">
                <div className="absolute inset-0 bg-black/10"></div>
                <CardHeader className="relative flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-green-50">Active Companies</CardTitle>
                  <Building className="h-5 w-5 text-green-100" />
                </CardHeader>
                <CardContent className="relative">
                  <div className="text-3xl font-bold mb-1">{systemStats.activeCompanies.toLocaleString()}</div>
                  <p className="text-xs text-green-100">
                    <span className="inline-flex items-center">
                      <TrendingUp className="h-3 w-3 mr-1" />
                      +{systemStats.trends.companies}% from last month
                    </span>
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-orange-500 to-orange-600 text-white">
                <div className="absolute inset-0 bg-black/10"></div>
                <CardHeader className="relative flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-orange-50">Multi-Assignments</CardTitle>
                  <GitBranch className="h-5 w-5 text-orange-100" />
                </CardHeader>
                <CardContent className="relative">
                  <div className="text-3xl font-bold mb-1">
                    {(multiAssignmentData?.summary.totalMultiAssignedUsers || 0).toLocaleString()}
                  </div>
                  <p className="text-xs text-orange-100">
                    <span className="inline-flex items-center">
                      <TrendingUp className="h-3 w-3 mr-1" />
                      +{multiAssignmentData?.trends.multiAssignments.change || 0}% from last month
                    </span>
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-purple-500 to-purple-600 text-white">
                <div className="absolute inset-0 bg-black/10"></div>
                <CardHeader className="relative flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-purple-50">System Health</CardTitle>
                  {systemStats.systemHealth === 'healthy' ? (
                    <CheckCircle className="h-5 w-5 text-green-200" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-yellow-200" />
                  )}
                </CardHeader>
                <CardContent className="relative">
                  <div className="text-3xl font-bold mb-1 capitalize">{systemStats.systemHealth}</div>
                  <p className="text-xs text-purple-100">
                    Uptime: {systemStats.systemUptime}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      )}

      {/* Main Statistics */}
      {systemStats && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <SuperAdminStatistics
            data={systemStats}
            loading={refreshing}
            onRefresh={handleRefresh}
          />
        </motion.div>
      )}

      {/* Multi-Assignment Analytics */}
      {multiAssignmentData && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.7 }}
        >
          <MultiAssignmentAnalyticsComponent
            data={multiAssignmentData as MultiAssignmentData}
            users={users}
            onUserSelect={handleUserSelect}
            onOptimizationRequest={handleOptimizeAssignments}
          />
        </motion.div>
      )}

      {/* Recent Activities */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.9 }}
      >
        <Card className="shadow-lg border-0 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-3 text-xl">
              <div className="p-2 bg-blue-500 rounded-lg">
                <Activity className="h-5 w-5 text-white" />
              </div>
              Recent System Activities
            </CardTitle>
            <CardDescription className="text-base">
              Latest events and important system changes across the platform
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {activities.length > 0 ? (
              activities.map((activity) => {
                const getSeverityColor = (severity: string) => {
                  switch (severity) {
                    case 'error': return 'bg-red-500';
                    case 'warning': return 'bg-yellow-500';
                    case 'success': return 'bg-green-500';
                    default: return 'bg-blue-500';
                  }
                };

                const getTimeAgo = (timestamp: Date) => {
                  const now = new Date();
                  const diff = now.getTime() - timestamp.getTime();
                  const minutes = Math.floor(diff / (1000 * 60));
                  const hours = Math.floor(diff / (1000 * 60 * 60));
                  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

                  if (days > 0) return `${days}d ago`;
                  if (hours > 0) return `${hours}h ago`;
                  if (minutes > 0) return `${minutes}m ago`;
                  return 'Just now';
                };

                return (
                  <div key={activity.id} className="flex items-center justify-between py-3 px-4 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
                    <div className="flex items-center gap-4">
                      <div className={`h-3 w-3 ${getSeverityColor(activity.severity)} rounded-full ${activity.severity === 'success' ? 'animate-pulse' : ''}`}></div>
                      <div>
                        <span className="text-sm font-medium">{activity.title}</span>
                        <p className="text-xs text-muted-foreground">{activity.description}</p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {getTimeAgo(activity.timestamp)}
                    </Badge>
                  </div>
                );
              })
            ) : (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <div className="text-center">
                  <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No recent activities</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}