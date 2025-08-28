/**
 * Manager Monitoring Screen
 * Real-time operations monitoring for managers
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Dimensions,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {
  Text,
  Card,
  Title,
  Button,
  Chip,
  Divider,
  List,
  useTheme,
  Badge,
  Surface,
  DataTable,
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import { LineChart } from 'react-native-chart-kit';

import { PanenService } from '../../domains/panen/usecases/PanenService';
import { ApprovalService } from '../../domains/approval/usecases/ApprovalService';
import { GateCheckService } from '../../domains/gatecheck/usecases/GateCheckService';
import { PanenEntity } from '../../domains/panen/entities/PanenEntity';
import { ApprovalEntity } from '../../domains/approval/entities/ApprovalEntity';
import { GateCheckEntity } from '../../domains/gatecheck/entities/GateCheckEntity';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

const { width } = Dimensions.get('window');
const chartWidth = width - 48;

interface MonitoringScreenProps extends ScreenProps<'Monitoring'> {}

interface LiveMetrics {
  todayProduction: {
    totalTonase: number;
    totalJanjang: number;
    activeMandors: number;
    completedBlocks: number;
    hourlyProduction: number[];
  };
  approvalQueue: {
    pending: number;
    overdue: number;
    avgWaitTime: number;
    todayProcessed: number;
  };
  gateActivity: {
    trucksInside: number;
    totalToday: number;
    flaggedToday: number;
    avgTurnaround: number;
    recentActivity: GateCheckEntity[];
  };
  systemHealth: {
    syncStatus: 'HEALTHY' | 'WARNING' | 'ERROR';
    offlineUsers: number;
    lastSync: string;
    pendingSync: number;
  };
  alerts: Array<{
    id: string;
    type: 'PRODUCTION' | 'QUALITY' | 'GATE' | 'SYSTEM';
    severity: 'HIGH' | 'MEDIUM' | 'LOW';
    message: string;
    timestamp: string;
    acknowledged: boolean;
  }>;
}

export const MonitoringScreen: React.FC<MonitoringScreenProps> = ({ navigation }) => {
  const theme = useTheme();
  const { user } = useAuthStore();
  const { isSyncing, networkStatus } = useSyncStore();

  const [metrics, setMetrics] = useState<LiveMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedTab, setSelectedTab] = useState<'OVERVIEW' | 'PRODUCTION' | 'APPROVALS' | 'GATE'>('OVERVIEW');

  // Services
  const panenService = new PanenService(/* dependencies */);
  const approvalService = new ApprovalService(/* dependencies */);
  const gateCheckService = new GateCheckService(/* dependencies */);

  const loadLiveMetrics = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      // Load today's production data
      const todayPanen = await panenService.getPanenByStatus('APPROVED', {
        startDate: todayStart.toISOString(),
        endDate: now.toISOString(),
        sortBy: 'tanggalPanen',
        sortOrder: 'DESC',
      });

      // Load approval queue data
      const pendingApprovals = await approvalService.getPendingApprovalsForUser(user?.id || '');
      const approvalMetrics = await approvalService.getApprovalMetrics();

      // Load gate activity data
      const todayGateChecks = await gateCheckService.getGateChecksByDateRange(
        todayStart.toISOString(),
        now.toISOString()
      );
      const activeTrucks = await gateCheckService.getActiveTruckEntries();
      const recentActivity = todayGateChecks.slice(0, 5);

      // Calculate live metrics
      const calculatedMetrics = calculateLiveMetrics(
        todayPanen,
        pendingApprovals,
        approvalMetrics,
        todayGateChecks,
        activeTrucks,
        recentActivity
      );

      setMetrics(calculatedMetrics);
    } catch (error) {
      console.error('Failed to load live metrics:', error);
      if (!showRefresh) {
        Alert.alert('Error', 'Gagal memuat data monitoring. Silakan coba lagi.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const calculateLiveMetrics = (
    todayPanen: PanenEntity[],
    pendingApprovals: ApprovalEntity[],
    approvalMetrics: any,
    todayGateChecks: GateCheckEntity[],
    activeTrucks: GateCheckEntity[],
    recentActivity: GateCheckEntity[]
  ): LiveMetrics => {
    // Production calculations
    const totalTonase = todayPanen.reduce((sum, item) => sum + item.tonasePanen, 0);
    const totalJanjang = todayPanen.reduce((sum, item) => sum + item.janjangPanen, 0);
    
    // Active mandors (unique mandor IDs)
    const activeMandors = new Set(todayPanen.map(item => item.mandorId)).size;
    
    // Completed blocks (unique block IDs)
    const completedBlocks = new Set(todayPanen.map(item => item.blokId)).size;

    // Hourly production (last 24 hours)
    const hourlyProduction = Array.from({ length: 24 }, (_, i) => {
      const hour = new Date();
      hour.setHours(hour.getHours() - (23 - i), 0, 0, 0);
      const nextHour = new Date(hour);
      nextHour.setHours(nextHour.getHours() + 1);
      
      const hourlyPanen = todayPanen.filter(item => {
        const itemTime = new Date(item.tanggalPanen);
        return itemTime >= hour && itemTime < nextHour;
      });
      
      return hourlyPanen.reduce((sum, item) => sum + item.tonasePanen, 0);
    });

    // Approval queue calculations
    const overduePanen = pendingApprovals.filter(approval => {
      if (!approval.deadline) return false;
      return new Date() > new Date(approval.deadline);
    }).length;

    const avgWaitTime = approvalMetrics.avgApprovalTime || 0;
    const todayProcessed = approvalMetrics.todayProcessedRequests || 0;

    // Gate activity calculations
    const flaggedToday = todayGateChecks.filter(gc => gc.status === 'FLAGGED').length;
    const completedTrips = todayGateChecks.filter(gc => gc.waktuKeluar).length;
    const avgTurnaround = completedTrips > 0 ? 
      todayGateChecks.filter(gc => gc.waktuKeluar).reduce((sum, gc) => {
        const turnaround = new Date(gc.waktuKeluar!).getTime() - new Date(gc.waktuMasuk).getTime();
        return sum + (turnaround / (1000 * 60)); // in minutes
      }, 0) / completedTrips : 0;

    // System health
    const offlineUsers = 0; // Would be calculated from actual user status
    const pendingSync = todayPanen.filter(item => item.syncStatus === 'PENDING').length +
                      todayGateChecks.filter(item => item.syncStatus === 'PENDING').length;
    const syncStatus: 'HEALTHY' | 'WARNING' | 'ERROR' = 
      pendingSync > 10 ? 'ERROR' : pendingSync > 5 ? 'WARNING' : 'HEALTHY';

    // Generate alerts
    const alerts = [];
    
    if (overduePanen > 0) {
      alerts.push({
        id: 'overdue_approvals',
        type: 'PRODUCTION' as const,
        severity: 'HIGH' as const,
        message: `${overduePanen} approval(s) are overdue`,
        timestamp: new Date().toISOString(),
        acknowledged: false,
      });
    }

    if (flaggedToday > 0) {
      alerts.push({
        id: 'flagged_gates',
        type: 'GATE' as const,
        severity: 'MEDIUM' as const,
        message: `${flaggedToday} truck(s) flagged today`,
        timestamp: new Date().toISOString(),
        acknowledged: false,
      });
    }

    if (syncStatus !== 'HEALTHY') {
      alerts.push({
        id: 'sync_issues',
        type: 'SYSTEM' as const,
        severity: syncStatus === 'ERROR' ? 'HIGH' as const : 'MEDIUM' as const,
        message: `${pendingSync} items pending sync`,
        timestamp: new Date().toISOString(),
        acknowledged: false,
      });
    }

    return {
      todayProduction: {
        totalTonase,
        totalJanjang,
        activeMandors,
        completedBlocks,
        hourlyProduction,
      },
      approvalQueue: {
        pending: pendingApprovals.length,
        overdue: overduePanen,
        avgWaitTime,
        todayProcessed,
      },
      gateActivity: {
        trucksInside: activeTrucks.length,
        totalToday: todayGateChecks.length,
        flaggedToday,
        avgTurnaround,
        recentActivity,
      },
      systemHealth: {
        syncStatus,
        offlineUsers,
        lastSync: new Date().toISOString(),
        pendingSync,
      },
      alerts: alerts.slice(0, 5),
    };
  };

  // Auto-refresh every 30 seconds
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      if (!loading && !refreshing) {
        loadLiveMetrics(false);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [autoRefresh, loading, refreshing]);

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadLiveMetrics();
    }, [])
  );

  const handleAcknowledgeAlert = (alertId: string) => {
    if (!metrics) return;
    
    const updatedMetrics = {
      ...metrics,
      alerts: metrics.alerts.map(alert => 
        alert.id === alertId ? { ...alert, acknowledged: true } : alert
      ),
    };
    setMetrics(updatedMetrics);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'HEALTHY': return '#4caf50';
      case 'WARNING': return '#ff9800';
      case 'ERROR': return '#f44336';
      default: return '#757575';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'HIGH': return '#f44336';
      case 'MEDIUM': return '#ff9800';
      case 'LOW': return '#2196f3';
      default: return '#757575';
    }
  };

  const chartConfig = {
    backgroundGradientFrom: '#ffffff',
    backgroundGradientTo: '#ffffff',
    decimalPlaces: 1,
    color: (opacity = 1) => `rgba(123, 31, 162, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: '3',
      strokeWidth: '1',
      stroke: '#7b1fa2',
    },
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Loading live monitoring...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <OfflineBanner />

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadLiveMetrics(true)}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Header */}
        <Surface style={[styles.header, { backgroundColor: '#7b1fa2' }]}>
          <View style={styles.headerContent}>
            <View>
              <Title style={styles.headerTitle}>Live Monitoring</Title>
              <Text style={styles.headerSubtitle}>
                Real-time operations dashboard
              </Text>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={() => setAutoRefresh(!autoRefresh)}
                style={[styles.autoRefreshButton, { backgroundColor: autoRefresh ? '#4caf50' : '#666' }]}
              >
                <Icon name="autorenew" size={20} color="white" />
                <Text style={styles.autoRefreshText}>
                  {autoRefresh ? 'Auto' : 'Manual'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Surface>

        {metrics && (
          <>
            {/* System Health Status */}
            <Card style={styles.statusCard}>
              <Card.Content>
                <View style={styles.statusHeader}>
                  <Title style={styles.statusTitle}>System Health</Title>
                  <Chip
                    mode="outlined"
                    style={[
                      styles.statusChip,
                      { backgroundColor: getStatusColor(metrics.systemHealth.syncStatus) + '20' }
                    ]}
                    textStyle={{ color: getStatusColor(metrics.systemHealth.syncStatus) }}
                  >
                    {metrics.systemHealth.syncStatus}
                  </Chip>
                </View>
                <View style={styles.healthMetrics}>
                  <View style={styles.healthItem}>
                    <Icon name="sync" size={20} color="#666" />
                    <Text style={styles.healthValue}>{metrics.systemHealth.pendingSync}</Text>
                    <Text style={styles.healthLabel}>Pending Sync</Text>
                  </View>
                  <View style={styles.healthItem}>
                    <Icon name="cloud-off" size={20} color="#666" />
                    <Text style={styles.healthValue}>{metrics.systemHealth.offlineUsers}</Text>
                    <Text style={styles.healthLabel}>Offline Users</Text>
                  </View>
                  <View style={styles.healthItem}>
                    <Icon name="access-time" size={20} color="#666" />
                    <Text style={styles.healthValue}>
                      {new Date(metrics.systemHealth.lastSync).toLocaleTimeString('id-ID')}
                    </Text>
                    <Text style={styles.healthLabel}>Last Sync</Text>
                  </View>
                </View>
              </Card.Content>
            </Card>

            {/* Alerts Section */}
            {metrics.alerts.length > 0 && (
              <Card style={styles.alertsCard}>
                <Card.Content>
                  <View style={styles.alertsHeader}>
                    <Title style={[styles.alertsTitle, { color: '#f44336' }]}>Active Alerts</Title>
                    <Badge style={styles.alertsBadge}>{metrics.alerts.filter(a => !a.acknowledged).length}</Badge>
                  </View>
                  {metrics.alerts.map((alert) => (
                    <View key={alert.id} style={[
                      styles.alertItem,
                      alert.acknowledged && styles.acknowledgedAlert
                    ]}>
                      <View style={[styles.alertIndicator, { backgroundColor: getSeverityColor(alert.severity) }]} />
                      <View style={styles.alertContent}>
                        <View style={styles.alertHeader}>
                          <Text style={styles.alertMessage}>{alert.message}</Text>
                          <Text style={styles.alertType}>{alert.type}</Text>
                        </View>
                        <Text style={styles.alertTime}>
                          {new Date(alert.timestamp).toLocaleString('id-ID')}
                        </Text>
                      </View>
                      {!alert.acknowledged && (
                        <TouchableOpacity
                          onPress={() => handleAcknowledgeAlert(alert.id)}
                          style={styles.acknowledgeButton}
                        >
                          <Icon name="check" size={20} color="#666" />
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </Card.Content>
              </Card>
            )}

            {/* Tab Navigation */}
            <Card style={styles.tabCard}>
              <Card.Content>
                <View style={styles.tabContainer}>
                  {[
                    { key: 'OVERVIEW', label: 'Overview', icon: 'dashboard' },
                    { key: 'PRODUCTION', label: 'Production', icon: 'agriculture' },
                    { key: 'APPROVALS', label: 'Approvals', icon: 'pending-actions' },
                    { key: 'GATE', label: 'Gate', icon: 'local-shipping' },
                  ].map((tab) => (
                    <TouchableOpacity
                      key={tab.key}
                      onPress={() => setSelectedTab(tab.key as any)}
                      style={[
                        styles.tabButton,
                        selectedTab === tab.key && styles.activeTab
                      ]}
                    >
                      <Icon 
                        name={tab.icon} 
                        size={20} 
                        color={selectedTab === tab.key ? '#7b1fa2' : '#666'} 
                      />
                      <Text style={[
                        styles.tabLabel,
                        selectedTab === tab.key && styles.activeTabLabel
                      ]}>
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </Card.Content>
            </Card>

            {/* Tab Content */}
            {selectedTab === 'OVERVIEW' && (
              <Card style={styles.contentCard}>
                <Card.Content>
                  <Title style={styles.contentTitle}>Today's Overview</Title>
                  <View style={styles.overviewGrid}>
                    <View style={styles.overviewItem}>
                      <Icon name="agriculture" size={32} color="#4caf50" />
                      <Text style={styles.overviewValue}>
                        {metrics.todayProduction.totalTonase.toFixed(1)}T
                      </Text>
                      <Text style={styles.overviewLabel}>Production</Text>
                    </View>
                    <View style={styles.overviewItem}>
                      <Icon name="pending-actions" size={32} color="#ff9800" />
                      <Text style={styles.overviewValue}>{metrics.approvalQueue.pending}</Text>
                      <Text style={styles.overviewLabel}>Pending</Text>
                    </View>
                    <View style={styles.overviewItem}>
                      <Icon name="local-shipping" size={32} color="#2196f3" />
                      <Text style={styles.overviewValue}>{metrics.gateActivity.trucksInside}</Text>
                      <Text style={styles.overviewLabel}>Trucks Inside</Text>
                    </View>
                    <View style={styles.overviewItem}>
                      <Icon name="people" size={32} color="#9c27b0" />
                      <Text style={styles.overviewValue}>{metrics.todayProduction.activeMandors}</Text>
                      <Text style={styles.overviewLabel}>Active Mandors</Text>
                    </View>
                  </View>
                </Card.Content>
              </Card>
            )}

            {selectedTab === 'PRODUCTION' && (
              <>
                <Card style={styles.contentCard}>
                  <Card.Content>
                    <Title style={styles.contentTitle}>Production Metrics</Title>
                    <View style={styles.productionGrid}>
                      <View style={styles.productionItem}>
                        <Text style={styles.productionValue}>
                          {metrics.todayProduction.totalTonase.toFixed(2)}
                        </Text>
                        <Text style={styles.productionLabel}>Total Tonnage</Text>
                      </View>
                      <View style={styles.productionItem}>
                        <Text style={styles.productionValue}>
                          {metrics.todayProduction.totalJanjang}
                        </Text>
                        <Text style={styles.productionLabel}>Total Bunches</Text>
                      </View>
                      <View style={styles.productionItem}>
                        <Text style={styles.productionValue}>
                          {metrics.todayProduction.completedBlocks}
                        </Text>
                        <Text style={styles.productionLabel}>Blocks Completed</Text>
                      </View>
                      <View style={styles.productionItem}>
                        <Text style={styles.productionValue}>
                          {metrics.todayProduction.activeMandors}
                        </Text>
                        <Text style={styles.productionLabel}>Active Mandors</Text>
                      </View>
                    </View>
                  </Card.Content>
                </Card>

                {/* Hourly Production Chart */}
                <Card style={styles.chartCard}>
                  <Card.Content>
                    <Title style={styles.chartTitle}>Hourly Production Today</Title>
                    <LineChart
                      data={{
                        labels: ['00', '04', '08', '12', '16', '20'],
                        datasets: [{
                          data: metrics.todayProduction.hourlyProduction.filter((_, i) => i % 4 === 0),
                        }],
                      }}
                      width={chartWidth}
                      height={200}
                      chartConfig={chartConfig}
                      bezier
                      style={styles.chart}
                    />
                  </Card.Content>
                </Card>
              </>
            )}

            {selectedTab === 'APPROVALS' && (
              <Card style={styles.contentCard}>
                <Card.Content>
                  <Title style={styles.contentTitle}>Approval Queue</Title>
                  <View style={styles.approvalGrid}>
                    <View style={styles.approvalItem}>
                      <Icon name="hourglass-empty" size={24} color="#ff9800" />
                      <Text style={styles.approvalValue}>{metrics.approvalQueue.pending}</Text>
                      <Text style={styles.approvalLabel}>Pending</Text>
                    </View>
                    <View style={styles.approvalItem}>
                      <Icon name="schedule" size={24} color="#f44336" />
                      <Text style={[styles.approvalValue, { color: '#f44336' }]}>
                        {metrics.approvalQueue.overdue}
                      </Text>
                      <Text style={styles.approvalLabel}>Overdue</Text>
                    </View>
                    <View style={styles.approvalItem}>
                      <Icon name="timer" size={24} color="#2196f3" />
                      <Text style={styles.approvalValue}>
                        {metrics.approvalQueue.avgWaitTime.toFixed(0)}h
                      </Text>
                      <Text style={styles.approvalLabel}>Avg Wait</Text>
                    </View>
                    <View style={styles.approvalItem}>
                      <Icon name="done-all" size={24} color="#4caf50" />
                      <Text style={styles.approvalValue}>{metrics.approvalQueue.todayProcessed}</Text>
                      <Text style={styles.approvalLabel}>Processed</Text>
                    </View>
                  </View>
                  
                  <Button
                    mode="contained"
                    icon="assignment"
                    onPress={() => navigation.navigate('ApprovalTab')}
                    style={styles.actionButton}
                  >
                    Manage Approvals
                  </Button>
                </Card.Content>
              </Card>
            )}

            {selectedTab === 'GATE' && (
              <>
                <Card style={styles.contentCard}>
                  <Card.Content>
                    <Title style={styles.contentTitle}>Gate Activity</Title>
                    <View style={styles.gateGrid}>
                      <View style={styles.gateItem}>
                        <Text style={styles.gateValue}>{metrics.gateActivity.trucksInside}</Text>
                        <Text style={styles.gateLabel}>Trucks Inside</Text>
                      </View>
                      <View style={styles.gateItem}>
                        <Text style={styles.gateValue}>{metrics.gateActivity.totalToday}</Text>
                        <Text style={styles.gateLabel}>Total Today</Text>
                      </View>
                      <View style={styles.gateItem}>
                        <Text style={[styles.gateValue, { color: '#f44336' }]}>
                          {metrics.gateActivity.flaggedToday}
                        </Text>
                        <Text style={styles.gateLabel}>Flagged</Text>
                      </View>
                      <View style={styles.gateItem}>
                        <Text style={styles.gateValue}>
                          {metrics.gateActivity.avgTurnaround.toFixed(0)}min
                        </Text>
                        <Text style={styles.gateLabel}>Avg Turnaround</Text>
                      </View>
                    </View>
                  </Card.Content>
                </Card>

                {/* Recent Gate Activity */}
                <Card style={styles.contentCard}>
                  <Card.Content>
                    <Title style={styles.contentTitle}>Recent Gate Activity</Title>
                    {metrics.gateActivity.recentActivity.length === 0 ? (
                      <Text style={styles.emptyText}>No recent activity</Text>
                    ) : (
                      metrics.gateActivity.recentActivity.map((activity, index) => (
                        <View key={activity.id}>
                          <List.Item
                            title={`${activity.nomorPolisi} - ${activity.supirNama}`}
                            description={`${activity.jenisAktivitas} • ${activity.estimasiMuatan}T • ${new Date(activity.waktuMasuk).toLocaleTimeString('id-ID')}`}
                            left={() => (
                              <Icon 
                                name={activity.jenisAktivitas === 'MASUK' ? 'login' : 'logout'}
                                size={24}
                                color={activity.jenisAktivitas === 'MASUK' ? '#2196f3' : '#ff9800'}
                              />
                            )}
                            right={() => (
                              <Chip
                                mode="outlined"
                                compact
                                style={[
                                  styles.activityStatus,
                                  { backgroundColor: getStatusColor(activity.status) + '20' }
                                ]}
                              >
                                {activity.status}
                              </Chip>
                            )}
                          />
                          {index < metrics.gateActivity.recentActivity.length - 1 && <Divider />}
                        </View>
                      ))
                    )}
                  </Card.Content>
                </Card>
              </>
            )}
          </>
        )}

        <View style={styles.bottomSpacing} />
      </ScrollView>

      <SyncStatusIndicator />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 20,
    paddingTop: 40,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: 'white',
    opacity: 0.8,
    marginTop: 4,
  },
  headerActions: {
    alignItems: 'flex-end',
  },
  autoRefreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  autoRefreshText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  statusCard: {
    margin: 16,
    marginBottom: 8,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusTitle: {
    fontSize: 18,
  },
  statusChip: {
    borderWidth: 1,
  },
  healthMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  healthItem: {
    alignItems: 'center',
    gap: 4,
  },
  healthValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  healthLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  alertsCard: {
    margin: 16,
    marginTop: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  alertsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  alertsTitle: {
    fontSize: 18,
  },
  alertsBadge: {
    backgroundColor: '#f44336',
  },
  alertItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  acknowledgedAlert: {
    opacity: 0.6,
  },
  alertIndicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
    marginRight: 12,
  },
  alertContent: {
    flex: 1,
  },
  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  alertMessage: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  alertType: {
    fontSize: 10,
    color: '#666',
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 8,
  },
  alertTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  acknowledgeButton: {
    padding: 8,
    marginLeft: 12,
  },
  tabCard: {
    margin: 16,
    marginTop: 8,
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tabButton: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    flex: 1,
    marginHorizontal: 2,
  },
  activeTab: {
    backgroundColor: '#7b1fa2' + '20',
  },
  tabLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  activeTabLabel: {
    color: '#7b1fa2',
    fontWeight: 'bold',
  },
  contentCard: {
    margin: 16,
    marginTop: 8,
  },
  contentTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  overviewItem: {
    width: '48%',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 12,
  },
  overviewValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  overviewLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  productionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  productionItem: {
    width: '48%',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 12,
  },
  productionValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  productionLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  chartCard: {
    margin: 16,
    marginTop: 8,
  },
  chartTitle: {
    fontSize: 16,
    marginBottom: 16,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  approvalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  approvalItem: {
    width: '48%',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 12,
  },
  approvalValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 4,
  },
  approvalLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  gateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gateItem: {
    width: '48%',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 12,
  },
  gateValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  gateLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  activityStatus: {
    height: 24,
  },
  actionButton: {
    marginTop: 8,
  },
  emptyText: {
    textAlign: 'center',
    fontStyle: 'italic',
    color: '#666',
    paddingVertical: 16,
  },
  bottomSpacing: {
    height: 20,
  },
});