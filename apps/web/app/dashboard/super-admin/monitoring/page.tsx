'use client';

import React from 'react';
import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Activity,
  Globe,
  Users,
  Building,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Wifi,
  WifiOff,
  BarChart3,
  PieChart,
  MapPin,
  Truck,
  Leaf,
  Package,
  Calendar,
  RefreshCw,
  Play,
  Pause,
  Download,
  Filter,
  Search,
  Eye,
  Bell,
  Settings,
  Zap,
  Database,
  Server,
  Shield
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { PERMISSIONS } from '@/types/auth';
import { useToast } from '@/hooks/use-toast';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';

// Mock real-time data types
interface SystemMetrics {
  timestamp: Date;
  totalUsers: number;
  activeUsers: number;
  companies: number;
  estates: number;
  harvestRecords: number;
  gateCheckRecords: number;
  approvalsPending: number;
  systemHealth: 'healthy' | 'warning' | 'critical';
  serverLoad: number;
  dbConnections: number;
  memoryUsage: number;
  diskUsage: number;
}

interface RealtimeActivity {
  id: string;
  timestamp: Date;
  type: 'user_login' | 'harvest_created' | 'approval_processed' | 'gate_check' | 'system_alert' | 'data_sync';
  title: string;
  description: string;
  userId?: string;
  userName?: string;
  companyId?: string;
  companyName?: string;
  severity: 'info' | 'warning' | 'error' | 'success';
  metadata?: any;
}

interface ConnectionStatus {
  isConnected: boolean;
  lastHeartbeat: Date;
  reconnectAttempts: number;
  connectionQuality: 'excellent' | 'good' | 'poor' | 'disconnected';
}

// Mock data generators
const generateSystemMetrics = (): SystemMetrics => ({
  timestamp: new Date(),
  totalUsers: Math.floor(Math.random() * 50) + 200,
  activeUsers: Math.floor(Math.random() * 30) + 45,
  companies: 8,
  estates: 15,
  harvestRecords: Math.floor(Math.random() * 100) + 1200,
  gateCheckRecords: Math.floor(Math.random() * 50) + 300,
  approvalsPending: Math.floor(Math.random() * 10) + 5,
  systemHealth: Math.random() > 0.8 ? 'warning' : 'healthy',
  serverLoad: Math.floor(Math.random() * 30) + 20,
  dbConnections: Math.floor(Math.random() * 20) + 15,
  memoryUsage: Math.floor(Math.random() * 30) + 50,
  diskUsage: Math.floor(Math.random() * 20) + 40,
});

const generateRealtimeActivity = (): RealtimeActivity => {
  const types: RealtimeActivity['type'][] = ['user_login', 'harvest_created', 'approval_processed', 'gate_check', 'system_alert', 'data_sync'];
  const type = types[Math.floor(Math.random() * types.length)];
  
  const activities = {
    user_login: {
      title: 'User Login',
      description: 'Pengguna berhasil masuk sistem',
      severity: 'info' as const,
    },
    harvest_created: {
      title: 'Data Panen Baru',
      description: 'Mandor menambahkan data panen baru',
      severity: 'success' as const,
    },
    approval_processed: {
      title: 'Approval Diproses',
      description: 'Asisten memproses approval panen',
      severity: 'info' as const,
    },
    gate_check: {
      title: 'Gate Check',
      description: 'Satpam mencatat kendaraan masuk/keluar',
      severity: 'info' as const,
    },
    system_alert: {
      title: 'System Alert',
      description: 'Peringatan sistem terdeteksi',
      severity: 'warning' as const,
    },
    data_sync: {
      title: 'Data Sync',
      description: 'Sinkronisasi data mobile selesai',
      severity: 'success' as const,
    },
  };

  return {
    id: `activity_${Date.now()}_${Math.random()}`,
    timestamp: new Date(),
    type,
    ...activities[type],
    userName: `User ${Math.floor(Math.random() * 100)}`,
    companyName: `PT Company ${Math.floor(Math.random() * 5) + 1}`,
  };
};

function MonitoringDashboardContent() {
  const [systemMetrics, setSystemMetrics] = useState<SystemMetrics>(generateSystemMetrics());
  const [activities, setActivities] = useState<RealtimeActivity[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    isConnected: true,
    lastHeartbeat: new Date(),
    reconnectAttempts: 0,
    connectionQuality: 'excellent',
  });
  
  // Settings
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(5000); // 5 seconds
  const [selectedTimeRange, setSelectedTimeRange] = useState('1h');
  const [selectedCompany, setSelectedCompany] = useState('all');
  const [activityFilter, setActivityFilter] = useState<'all' | RealtimeActivity['type']>('all');
  
  // Refs
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const { toast } = useToast();

  // Simulate WebSocket connection
  useEffect(() => {
    // Mock WebSocket connection
    const simulateWebSocket = () => {
      if (autoRefresh) {
        intervalRef.current = setInterval(() => {
          // Update metrics
          setSystemMetrics(generateSystemMetrics());
          
          // Add new activity (randomly)
          if (Math.random() > 0.7) {
            const newActivity = generateRealtimeActivity();
            setActivities(prev => [newActivity, ...prev.slice(0, 49)]); // Keep last 50 activities
          }
          
          // Update connection status
          setConnectionStatus(prev => ({
            ...prev,
            lastHeartbeat: new Date(),
            connectionQuality: Math.random() > 0.9 ? 'good' : 'excellent',
          }));
        }, refreshInterval);
      }
    };

    simulateWebSocket();

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [autoRefresh, refreshInterval]);

  // Initialize with some activities
  useEffect(() => {
    const initialActivities = Array.from({ length: 20 }, () => generateRealtimeActivity());
    setActivities(initialActivities);
  }, []);

  const handleToggleAutoRefresh = (enabled: boolean) => {
    setAutoRefresh(enabled);
    toast({
      title: enabled ? 'Auto-refresh diaktifkan' : 'Auto-refresh dinonaktifkan',
      description: enabled ? `Update otomatis setiap ${refreshInterval / 1000} detik` : 'Monitoring berhenti',
    });
  };

  const handleManualRefresh = () => {
    setSystemMetrics(generateSystemMetrics());
    const newActivity = generateRealtimeActivity();
    setActivities(prev => [newActivity, ...prev]);
    
    toast({
      title: 'Data diperbarui',
      description: 'Monitoring dashboard telah di-refresh',
    });
  };

  const getHealthColor = (health: SystemMetrics['systemHealth']) => {
    switch (health) {
      case 'healthy':
        return 'text-green-600 bg-green-100';
      case 'warning':
        return 'text-yellow-600 bg-yellow-100';
      case 'critical':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getHealthIcon = (health: SystemMetrics['systemHealth']) => {
    switch (health) {
      case 'healthy':
        return CheckCircle;
      case 'warning':
        return AlertTriangle;
      case 'critical':
        return XCircle;
      default:
        return Activity;
    }
  };

  const getSeverityColor = (severity: RealtimeActivity['severity']) => {
    switch (severity) {
      case 'success':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'info':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'warning':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'error':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getActivityIcon = (type: RealtimeActivity['type']) => {
    switch (type) {
      case 'user_login':
        return Users;
      case 'harvest_created':
        return Leaf;
      case 'approval_processed':
        return CheckCircle;
      case 'gate_check':
        return Truck;
      case 'system_alert':
        return AlertTriangle;
      case 'data_sync':
        return Database;
      default:
        return Activity;
    }
  };

  const getConnectionIcon = (quality: ConnectionStatus['connectionQuality']) => {
    switch (quality) {
      case 'excellent':
      case 'good':
        return Wifi;
      case 'poor':
      case 'disconnected':
        return WifiOff;
      default:
        return Wifi;
    }
  };

  const filteredActivities = activities.filter(activity => {
    if (activityFilter === 'all') return true;
    return activity.type === activityFilter;
  });

  const HealthIcon = getHealthIcon(systemMetrics.systemHealth);
  const ConnectionIcon = getConnectionIcon(connectionStatus.connectionQuality);

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Global Monitoring</h1>
          <p className="text-gray-600 mt-1">
            Pantau seluruh sistem Agrinova secara real-time
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Connection Status */}
          <div className="flex items-center space-x-2 px-3 py-1 bg-gray-100 rounded-lg">
            <ConnectionIcon className={`h-4 w-4 ${connectionStatus.isConnected ? 'text-green-600' : 'text-red-600'}`} />
            <span className="text-sm font-medium">
              {connectionStatus.connectionQuality}
            </span>
          </div>
          
          {/* Auto-refresh Toggle */}
          <div className="flex items-center space-x-2">
            <Switch
              checked={autoRefresh}
              onCheckedChange={handleToggleAutoRefresh}
            />
            <Label className="text-sm">Auto-refresh</Label>
          </div>
          
          {/* Manual Refresh */}
          <Button variant="outline" size="sm" onClick={handleManualRefresh}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* System Health Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${getHealthColor(systemMetrics.systemHealth)}`}>
                <HealthIcon className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>System Health</CardTitle>
                <CardDescription>
                  Status: {systemMetrics.systemHealth.toUpperCase()} - 
                  Last update: {systemMetrics.timestamp.toLocaleTimeString()}
                </CardDescription>
              </div>
            </div>
            <Badge className={getHealthColor(systemMetrics.systemHealth)}>
              {systemMetrics.systemHealth === 'healthy' ? 'Sehat' : 
               systemMetrics.systemHealth === 'warning' ? 'Peringatan' : 'Kritis'}
            </Badge>
          </div>
        </CardHeader>
      </Card>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.totalUsers}</div>
            <p className="text-xs text-muted-foreground">
              {systemMetrics.activeUsers} online
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Companies</CardTitle>
            <Building className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.companies}</div>
            <p className="text-xs text-muted-foreground">
              {systemMetrics.estates} estates
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Harvest Records</CardTitle>
            <Leaf className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.harvestRecords}</div>
            <p className="text-xs text-muted-foreground">
              Today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gate Checks</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.gateCheckRecords}</div>
            <p className="text-xs text-muted-foreground">
              Today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{systemMetrics.approvalsPending}</div>
            <p className="text-xs text-muted-foreground">
              Needs attention
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Server Load</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.serverLoad}%</div>
            <p className="text-xs text-muted-foreground">
              CPU usage
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Memory</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.memoryUsage}%</div>
            <p className="text-xs text-muted-foreground">
              RAM usage
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">DB Connections</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{systemMetrics.dbConnections}</div>
            <p className="text-xs text-muted-foreground">
              Active
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="activity" className="space-y-6">
        <TabsList>
          <TabsTrigger value="activity">Real-time Activity</TabsTrigger>
          <TabsTrigger value="performance">System Performance</TabsTrigger>
          <TabsTrigger value="companies">Company Status</TabsTrigger>
          <TabsTrigger value="alerts">Alerts & Notifications</TabsTrigger>
        </TabsList>

        <TabsContent value="activity" className="space-y-6">
          {/* Activity Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Cari aktivitas..."
                    className="pl-10"
                  />
                </div>
                <div className="flex gap-2">
                  <Select value={activityFilter} onValueChange={(value) => setActivityFilter(value as any)}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter aktivitas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Aktivitas</SelectItem>
                      <SelectItem value="user_login">User Login</SelectItem>
                      <SelectItem value="harvest_created">Data Panen</SelectItem>
                      <SelectItem value="approval_processed">Approval</SelectItem>
                      <SelectItem value="gate_check">Gate Check</SelectItem>
                      <SelectItem value="system_alert">System Alert</SelectItem>
                      <SelectItem value="data_sync">Data Sync</SelectItem>
                    </SelectContent>
                  </Select>
                  
                  <Select value={selectedTimeRange} onValueChange={setSelectedTimeRange}>
                    <SelectTrigger className="w-32">
                      <SelectValue placeholder="Time range" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15m">15 menit</SelectItem>
                      <SelectItem value="1h">1 jam</SelectItem>
                      <SelectItem value="6h">6 jam</SelectItem>
                      <SelectItem value="24h">24 jam</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Real-time Activity Feed */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Activity className="h-5 w-5" />
                <span>Live Activity Feed ({filteredActivities.length})</span>
                {autoRefresh && (
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                )}
              </CardTitle>
              <CardDescription>
                Aktivitas terbaru dari seluruh sistem
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {filteredActivities.map((activity) => {
                  const ActivityIcon = getActivityIcon(activity.type);
                  return (
                    <div key={activity.id} className="flex items-start space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                      <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                        <ActivityIcon className="h-4 w-4 text-gray-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-gray-900 truncate">
                            {activity.title}
                          </p>
                          <div className="flex items-center space-x-2">
                            <Badge className={getSeverityColor(activity.severity)}>
                              {activity.severity}
                            </Badge>
                            <span className="text-xs text-gray-500">
                              {activity.timestamp.toLocaleTimeString()}
                            </span>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600">{activity.description}</p>
                        {activity.userName && (
                          <p className="text-xs text-gray-500 mt-1">
                            User: {activity.userName}
                            {activity.companyName && ` • ${activity.companyName}`}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}

                {filteredActivities.length === 0 && (
                  <div className="text-center py-8">
                    <Activity className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      Tidak ada aktivitas
                    </h3>
                    <p className="text-gray-600">
                      Belum ada aktivitas yang sesuai dengan filter
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Server Performance */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Server className="h-5 w-5" />
                  <span>Server Performance</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm">
                      <span>CPU Usage</span>
                      <span>{systemMetrics.serverLoad}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                        style={{ width: `${systemMetrics.serverLoad}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between text-sm">
                      <span>Memory Usage</span>
                      <span>{systemMetrics.memoryUsage}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                      <div 
                        className="bg-green-600 h-2 rounded-full transition-all duration-300" 
                        style={{ width: `${systemMetrics.memoryUsage}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between text-sm">
                      <span>Disk Usage</span>
                      <span>{systemMetrics.diskUsage}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                      <div 
                        className="bg-orange-600 h-2 rounded-full transition-all duration-300" 
                        style={{ width: `${systemMetrics.diskUsage}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Database Performance */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Database className="h-5 w-5" />
                  <span>Database Status</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Active Connections</span>
                    <Badge variant="default">{systemMetrics.dbConnections}</Badge>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Response Time</span>
                    <Badge variant="default">~{Math.floor(Math.random() * 50) + 10}ms</Badge>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Query Performance</span>
                    <Badge className="bg-green-100 text-green-800">Optimal</Badge>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Backup Status</span>
                    <Badge className="bg-green-100 text-green-800">Up to date</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Network & Connection Stats */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Globe className="h-5 w-5" />
                <span>Network & Connections</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {systemMetrics.activeUsers}
                  </div>
                  <p className="text-sm text-muted-foreground">WebSocket Connections</p>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    99.8%
                  </div>
                  <p className="text-sm text-muted-foreground">Uptime</p>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {Math.floor(Math.random() * 100) + 50}
                  </div>
                  <p className="text-sm text-muted-foreground">Requests/min</p>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">
                    {Math.floor(Math.random() * 10) + 5}
                  </div>
                  <p className="text-sm text-muted-foreground">Avg Response Time (s)</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="companies" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Mock company status cards */}
            {[
              { name: 'PT Palmindo Sejahtera', status: 'active', users: 45, lastActivity: '2 mins ago', health: 'healthy' },
              { name: 'PT Sawit Makmur', status: 'active', users: 32, lastActivity: '5 mins ago', health: 'healthy' },
              { name: 'PT Agro Sentosa', status: 'active', users: 28, lastActivity: '1 min ago', health: 'warning' },
              { name: 'PT Kebun Hijau', status: 'maintenance', users: 0, lastActivity: '2 hours ago', health: 'critical' },
            ].map((company, index) => (
              <Card key={index}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <Building className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{company.name}</CardTitle>
                        <p className="text-sm text-muted-foreground">{company.lastActivity}</p>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Status</span>
                      <Badge className={
                        company.status === 'active' ? 'bg-green-100 text-green-800' :
                        company.status === 'maintenance' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }>
                        {company.status}
                      </Badge>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Active Users</span>
                      <span className="font-medium">{company.users}</span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Health</span>
                      <Badge className={
                        company.health === 'healthy' ? 'bg-green-100 text-green-800' :
                        company.health === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }>
                        {company.health}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="alerts" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Bell className="h-5 w-5" />
                <span>Active Alerts & Notifications</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[
                  { 
                    type: 'warning', 
                    title: 'High Server Load',
                    description: 'Server CPU usage is above 80% for the last 10 minutes',
                    timestamp: new Date(Date.now() - 5 * 60 * 1000),
                    resolved: false
                  },
                  { 
                    type: 'info', 
                    title: 'Scheduled Maintenance',
                    description: 'System maintenance scheduled for tonight at 2 AM',
                    timestamp: new Date(Date.now() - 30 * 60 * 1000),
                    resolved: false
                  },
                  { 
                    type: 'error', 
                    title: 'Database Connection Issue',
                    description: 'Temporary connection issues with secondary database',
                    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
                    resolved: true
                  },
                  { 
                    type: 'success', 
                    title: 'Backup Completed',
                    description: 'Daily backup completed successfully',
                    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000),
                    resolved: true
                  },
                ].map((alert, index) => (
                  <div key={index} className={`flex items-start space-x-3 p-4 border rounded-lg ${alert.resolved ? 'opacity-60' : ''}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      alert.type === 'error' ? 'bg-red-100 text-red-600' :
                      alert.type === 'warning' ? 'bg-yellow-100 text-yellow-600' :
                      alert.type === 'success' ? 'bg-green-100 text-green-600' :
                      'bg-blue-100 text-blue-600'
                    }`}>
                      {alert.type === 'error' ? <XCircle className="h-4 w-4" /> :
                       alert.type === 'warning' ? <AlertTriangle className="h-4 w-4" /> :
                       alert.type === 'success' ? <CheckCircle className="h-4 w-4" /> :
                       <Bell className="h-4 w-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-gray-900 truncate">
                          {alert.title}
                        </p>
                        <div className="flex items-center space-x-2">
                          {alert.resolved && (
                            <Badge className="bg-green-100 text-green-800">Resolved</Badge>
                          )}
                          <span className="text-xs text-gray-500">
                            {alert.timestamp.toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-gray-600">{alert.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function MonitoringDashboardPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.SYSTEM_LOGS]}
    >
      <SuperAdminLayout
        title="System Monitoring"
        description="Real-time monitoring of the entire Agrinova system"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'System Monitoring' }
        ]}
      >
        <MonitoringDashboardContent />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}