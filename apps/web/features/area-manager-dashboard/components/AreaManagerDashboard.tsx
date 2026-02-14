'use client';

import React from 'react';
import { RoleDashboardProps } from '@/features/dashboard/types/dashboard';
import { AreaManagerDashboardLayout } from '@/components/layouts/role-layouts/AreaManagerDashboardLayout';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Building, 
  Users, 
  Activity, 
  TrendingUp, 
  MapPin,
  BarChart3,
  Globe,
  Target,
  FileText,
  AlertTriangle
} from 'lucide-react';

// Area Manager Dashboard Widgets
function CompanyOverviewWidget() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Multi-Company Overview</CardTitle>
        <Globe className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">15</div>
        <p className="text-xs text-muted-foreground">
          Companies under supervision
        </p>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-lg font-semibold text-purple-600">45</div>
            <div className="text-xs text-gray-600">Total Estates</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-blue-600">1,247</div>
            <div className="text-xs text-gray-600">Total Users</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function RegionalPerformanceWidget() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Regional Performance</CardTitle>
        <TrendingUp className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">8,450 tons</div>
        <p className="text-xs text-muted-foreground">
          Total regional production this month
        </p>
        <div className="mt-4 space-y-2">
          <div className="flex items-center text-sm">
            <Activity className="h-3 w-3 text-green-500 mr-2" />
            <span>Average: 281 tons/day</span>
          </div>
          <div className="flex items-center text-sm">
            <TrendingUp className="h-3 w-3 text-blue-500 mr-2" />
            <span>Growth: +18.5% YoY</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CompanyStatusWidget() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Company Status</CardTitle>
        <Building className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">Excellent Performance</span>
            <Badge variant="outline" className="bg-green-50 text-green-700">8</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Good Performance</span>
            <Badge variant="outline" className="bg-blue-50 text-blue-700">5</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Needs Attention</span>
            <Badge variant="outline" className="bg-yellow-50 text-yellow-700">2</Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function KPIWidget() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Regional KPIs</CardTitle>
        <Target className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">Production Target</span>
            <Badge variant="outline" className="bg-green-50 text-green-700">105%</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Quality Score</span>
            <Badge variant="outline" className="bg-blue-50 text-blue-700">94.2%</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Efficiency Rate</span>
            <Badge variant="outline" className="bg-purple-50 text-purple-700">91.8%</Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function RegionalActivitiesWidget() {
  const activities = [
    {
      id: '1',
      title: 'New Estate Added',
      description: 'PT Sawit Nusantara added Estate Riau III',
      time: '2 hours ago',
      type: 'expansion',
      icon: Building,
    },
    {
      id: '2',
      title: 'Production Milestone',
      description: 'Regional production exceeded monthly target',
      time: '4 hours ago',
      type: 'achievement',
      icon: TrendingUp,
    },
    {
      id: '3',
      title: 'Manager Promotion',
      description: 'New Estate Manager assigned to PT Agro Jaya',
      time: '1 day ago',
      type: 'hr',
      icon: Users,
    },
    {
      id: '4',
      title: 'Quality Certification',
      description: 'PT Sawit Makmur received RSPO certification',
      time: '2 days ago',
      type: 'certification',
      icon: Target,
    },
  ];

  return (
    <Card className="col-span-2">
      <CardHeader>
        <CardTitle>Regional Activities</CardTitle>
        <CardDescription>Latest activities across all supervised companies</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {activities.map((activity) => (
            <div key={activity.id} className="flex items-start space-x-4">
              <div className="rounded-full p-2 bg-purple-100">
                <activity.icon className="h-4 w-4 text-purple-600" />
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
          ))}
        </div>
        <div className="mt-4 pt-4 border-t">
          <Button variant="outline" className="w-full">
            View All Regional Activities
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function AreaManagerDashboard({ role }: RoleDashboardProps) {
  const { config, metrics, loading, refreshMetrics } = useDashboard();

  if (loading) {
    return (
      <AreaManagerDashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
        </div>
      </AreaManagerDashboardLayout>
    );
  }

  return (
    <AreaManagerDashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Regional Dashboard</h1>
            <p className="text-muted-foreground">
              Multi-company oversight and regional performance management
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Button onClick={refreshMetrics} variant="outline">
              <BarChart3 className="h-4 w-4 mr-2" />
              Refresh Data
            </Button>
            <Button>
              <FileText className="h-4 w-4 mr-2" />
              Generate Regional Report
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <CompanyOverviewWidget />
          <RegionalPerformanceWidget />
          <CompanyStatusWidget />
          <KPIWidget />
        </div>

        {/* Regional Activities */}
        <div className="grid gap-4 md:grid-cols-3">
          <RegionalActivitiesWidget />
          
          {/* Executive Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Executive Actions</CardTitle>
              <CardDescription>Strategic decisions and oversight tasks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button className="w-full justify-start" variant="outline">
                <Globe className="h-4 w-4 mr-2" />
                Regional Analytics
              </Button>
              <Button className="w-full justify-start" variant="outline">
                <Building className="h-4 w-4 mr-2" />
                Company Comparison
              </Button>
              <Button className="w-full justify-start" variant="outline">
                <Users className="h-4 w-4 mr-2" />
                Manager Oversight
              </Button>
              <Button className="w-full justify-start" variant="outline">
                <Target className="h-4 w-4 mr-2" />
                Strategic Planning
              </Button>
              <Button className="w-full justify-start" variant="outline">
                <FileText className="h-4 w-4 mr-2" />
                Board Presentation
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </AreaManagerDashboardLayout>
  );
}

export default AreaManagerDashboard;