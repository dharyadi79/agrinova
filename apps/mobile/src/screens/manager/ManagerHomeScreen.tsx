/**
 * Manager Home Screen
 * Main dashboard for managers to monitor operations and approve data
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Dimensions,
  TouchableOpacity,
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
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import { LineChart, PieChart } from 'react-native-chart-kit';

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

interface ManagerHomeScreenProps extends ScreenProps<'ManagerHome'> {}

interface DashboardMetrics {
  totalPanen: number;
  totalTonase: number;
  totalJanjang: number;
  approvalRate: number;
  avgBJR: number;
  pendingApprovals: number;
  overduePanen: number;
  todayProduction: number;
  weeklyTrend: number[];
  productionByBlock: { [key: string]: number };
  gradeDistribution: { [key: string]: number };
  gateCheckStats: {
    totalTrucks: number;
    flaggedTrucks: number;
    activeTrucks: number;
  };
  performanceIndicators: {
    efficiency: number;
    quality: number;
    compliance: number;
  };
}

export const ManagerHomeScreen: React.FC<ManagerHomeScreenProps> = ({ navigation }) => {
  const theme = useTheme();
  const { user } = useAuthStore();
  const { isSyncing, networkStatus } = useSyncStore();

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentAlerts, setRecentAlerts] = useState<any[]>([]);
  const [pendingItems, setPendingItems] = useState<ApprovalEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Services
  const panenService = new PanenService(/* dependencies */);
  const approvalService = new ApprovalService(/* dependencies */);
  const gateCheckService = new GateCheckService(/* dependencies */);

  const loadDashboardData = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      // Date ranges
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      // Load production data
      const monthlyPanen = await panenService.getPanenByStatus('APPROVED', {
        startDate: monthStart.toISOString(),
        endDate: now.toISOString(),
        sortBy: 'tanggalPanen',
        sortOrder: 'DESC',
        limit: 200,
      });

      const todayPanen = await panenService.getPanenByStatus('APPROVED', {
        startDate: todayStart.toISOString(),
        endDate: now.toISOString(),
      });

      // Load approval data
      const approvalMetrics = await approvalService.getApprovalMetrics();
      const pendingApprovals = await approvalService.getPendingApprovalsForUser(user?.id || '', {
        limit: 10,
        sortBy: 'requestedAt',
        sortOrder: 'ASC',
      });
      setPendingItems(pendingApprovals);

      // Load gate check data
      const gateCheckData = await gateCheckService.getDailySummary(todayStart.toISOString().split('T')[0]);
      const flaggedGateChecks = await gateCheckService.getDiscrepancies({
        limit: 5,
        sortBy: 'createdAt',
        sortOrder: 'DESC',
      });

      // Calculate metrics
      const calculatedMetrics = calculateMetrics(
        monthlyPanen,
        todayPanen,
        approvalMetrics,
        gateCheckData,
        flaggedGateChecks
      );
      setMetrics(calculatedMetrics);

      // Set alerts
      const alerts = [
        ...flaggedGateChecks.map(gc => ({
          type: 'GATE_CHECK_ALERT',
          title: `Gate Check Alert: ${gc.nomorPolisi}`,
          description: `Discrepancy found in truck ${gc.nomorPolisi}`,
          severity: 'HIGH',
          timestamp: gc.createdAt,
          data: gc,
        })),
        ...(approvalMetrics.totalOverdueRequests > 0 ? [{
          type: 'OVERDUE_APPROVAL',
          title: `${approvalMetrics.totalOverdueRequests} Overdue Approvals`,
          description: 'Some approvals are past deadline',
          severity: 'MEDIUM',
          timestamp: new Date().toISOString(),
        }] : []),
      ].slice(0, 5);
      setRecentAlerts(alerts);

    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const calculateMetrics = (
    monthlyPanen: PanenEntity[],
    todayPanen: PanenEntity[],
    approvalMetrics: any,
    gateCheckData: any,
    flaggedGateChecks: GateCheckEntity[]
  ): DashboardMetrics => {
    // Production metrics
    const totalPanen = monthlyPanen.length;
    const totalTonase = monthlyPanen.reduce((sum, item) => sum + item.tonasePanen, 0);
    const totalJanjang = monthlyPanen.reduce((sum, item) => sum + item.janjangPanen, 0);
    const avgBJR = totalJanjang > 0 ? totalTonase / totalJanjang : 0;

    // Grade distribution
    const gradeDistribution: { [key: string]: number } = {};
    monthlyPanen.forEach(item => {
      gradeDistribution[item.kualitasGrade] = (gradeDistribution[item.kualitasGrade] || 0) + 1;
    });

    // Production by block
    const productionByBlock: { [key: string]: number } = {};
    monthlyPanen.forEach(item => {
      productionByBlock[item.blokId] = (productionByBlock[item.blokId] || 0) + item.tonasePanen;
    });

    // Weekly trend (simplified - would need proper daily aggregation)
    const weeklyTrend = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      const dayPanen = monthlyPanen.filter(p => 
        new Date(p.tanggalPanen).toDateString() === date.toDateString()
      );
      return dayPanen.reduce((sum, item) => sum + item.tonasePanen, 0);
    });

    // Performance indicators (mock calculations)
    const efficiency = Math.min(100, (totalTonase / Math.max(1, totalPanen)) * 20); // Normalized
    const qualityA = gradeDistribution['A'] || 0;
    const quality = Math.min(100, (qualityA / Math.max(1, totalPanen)) * 100);
    const compliance = Math.max(0, 100 - (flaggedGateChecks.length / Math.max(1, gateCheckData?.totalTruckMasuk || 1)) * 100);

    return {
      totalPanen,
      totalTonase,
      totalJanjang,
      approvalRate: approvalMetrics.overallApprovalRate || 0,
      avgBJR,
      pendingApprovals: approvalMetrics.totalPendingRequests || 0,
      overduePanen: approvalMetrics.totalOverdueRequests || 0,
      todayProduction: todayPanen.length,
      weeklyTrend,
      productionByBlock,
      gradeDistribution,
      gateCheckStats: {
        totalTrucks: gateCheckData?.totalTruckMasuk || 0,
        flaggedTrucks: flaggedGateChecks.length,
        activeTrucks: gateCheckData?.activeTrucks || 0,
      },
      performanceIndicators: {
        efficiency: Math.round(efficiency),
        quality: Math.round(quality),
        compliance: Math.round(compliance),
      },
    };
  };

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [])
  );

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
      r: '4',
      strokeWidth: '2',
      stroke: '#7b1fa2',
    },
  };

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A': return '#4caf50';
      case 'B': return '#ff9800';
      case 'C': return '#f44336';
      case 'REJECT': return '#757575';
      default: return '#2196f3';
    }
  };

  const getAlertSeverityColor = (severity: string) => {
    switch (severity) {
      case 'HIGH': return '#f44336';
      case 'MEDIUM': return '#ff9800';
      case 'LOW': return '#2196f3';
      default: return '#757575';
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Loading dashboard...</Text>
      </View>
    );
  }

  const pieData = metrics ? Object.entries(metrics.gradeDistribution).map(([grade, count]) => ({
    name: `Grade ${grade}`,
    population: count,
    color: getGradeColor(grade),
    legendFontColor: '#7F7F7F',
    legendFontSize: 12,
  })) : [];

  const weeklyChartData = metrics ? {
    labels: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
    datasets: [{
      data: metrics.weeklyTrend,
    }],
  } : null;

  return (
    <View style={styles.container}>
      <OfflineBanner />

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboardData(true)}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Header */}
        <Surface style={[styles.header, { backgroundColor: '#7b1fa2' }]}>
          <View style={styles.headerContent}>
            <View>
              <Title style={styles.headerTitle}>Manager Dashboard</Title>
              <Text style={styles.headerSubtitle}>
                Estate Operations Overview
              </Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Notification')}>
              <View style={styles.notificationButton}>
                <Icon name="notifications" size={24} color="white" />
                {recentAlerts.length > 0 && (
                  <Badge style={styles.notificationBadge}>{recentAlerts.length}</Badge>
                )}
              </View>
            </TouchableOpacity>
          </View>
        </Surface>

        {metrics && (
          <>
            {/* Key Performance Indicators */}
            <Card style={styles.kpiCard}>
              <Card.Content>
                <Title style={styles.sectionTitle}>Key Performance Indicators</Title>
                <View style={styles.kpiContainer}>
                  <View style={styles.kpiItem}>
                    <View style={[styles.kpiCircle, { backgroundColor: '#4caf50' + '20' }]}>
                      <Text style={[styles.kpiValue, { color: '#4caf50' }]}>
                        {metrics.performanceIndicators.efficiency}%
                      </Text>
                    </View>
                    <Text style={styles.kpiLabel}>Efficiency</Text>
                  </View>
                  <View style={styles.kpiItem}>
                    <View style={[styles.kpiCircle, { backgroundColor: '#ff9800' + '20' }]}>
                      <Text style={[styles.kpiValue, { color: '#ff9800' }]}>
                        {metrics.performanceIndicators.quality}%
                      </Text>
                    </View>
                    <Text style={styles.kpiLabel}>Quality</Text>
                  </View>
                  <View style={styles.kpiItem}>
                    <View style={[styles.kpiCircle, { backgroundColor: '#2196f3' + '20' }]}>
                      <Text style={[styles.kpiValue, { color: '#2196f3' }]}>
                        {metrics.performanceIndicators.compliance}%
                      </Text>
                    </View>
                    <Text style={styles.kpiLabel}>Compliance</Text>
                  </View>
                </View>
              </Card.Content>
            </Card>

            {/* Production Summary */}
            <Card style={styles.summaryCard}>
              <Card.Content>
                <Title style={styles.sectionTitle}>Production Summary</Title>
                <View style={styles.summaryGrid}>
                  <View style={styles.summaryItem}>
                    <Icon name="agriculture" size={32} color="#4caf50" />
                    <Text style={styles.summaryValue}>{metrics.totalPanen}</Text>
                    <Text style={styles.summaryLabel}>Total Harvest</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Icon name="scale" size={32} color="#2196f3" />
                    <Text style={styles.summaryValue}>{metrics.totalTonase.toFixed(1)}</Text>
                    <Text style={styles.summaryLabel}>Tonnage</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Icon name="today" size={32} color="#ff9800" />
                    <Text style={styles.summaryValue}>{metrics.todayProduction}</Text>
                    <Text style={styles.summaryLabel}>Today</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Icon name="trending-up" size={32} color="#9c27b0" />
                    <Text style={styles.summaryValue}>{metrics.avgBJR.toFixed(3)}</Text>
                    <Text style={styles.summaryLabel}>Avg BJR</Text>
                  </View>
                </View>
              </Card.Content>
            </Card>

            {/* Weekly Production Trend */}
            {weeklyChartData && (
              <Card style={styles.chartCard}>
                <Card.Content>
                  <Title style={styles.sectionTitle}>Weekly Production Trend</Title>
                  <LineChart
                    data={weeklyChartData}
                    width={chartWidth}
                    height={200}
                    chartConfig={chartConfig}
                    bezier
                    style={styles.chart}
                  />
                </Card.Content>
              </Card>
            )}

            {/* Alerts & Actions Required */}
            {(recentAlerts.length > 0 || metrics.pendingApprovals > 0 || metrics.overduePanen > 0) && (
              <Card style={styles.alertCard}>
                <Card.Content>
                  <Title style={[styles.sectionTitle, { color: '#f44336' }]}>
                    Actions Required
                  </Title>

                  {/* Approval Actions */}
                  {metrics.pendingApprovals > 0 && (
                    <TouchableOpacity 
                      style={styles.actionItem}
                      onPress={() => navigation.navigate('ApprovalTab')}
                    >
                      <View style={styles.actionIcon}>
                        <Icon name="pending-actions" size={24} color="#ff9800" />
                      </View>
                      <View style={styles.actionInfo}>
                        <Text style={styles.actionTitle}>Pending Approvals</Text>
                        <Text style={styles.actionDescription}>
                          {metrics.pendingApprovals} harvest data awaiting approval
                        </Text>
                      </View>
                      <Badge style={styles.actionBadge}>{metrics.pendingApprovals}</Badge>
                    </TouchableOpacity>
                  )}

                  {metrics.overduePanen > 0 && (
                    <TouchableOpacity style={styles.actionItem}>
                      <View style={styles.actionIcon}>
                        <Icon name="schedule" size={24} color="#f44336" />
                      </View>
                      <View style={styles.actionInfo}>
                        <Text style={styles.actionTitle}>Overdue Items</Text>
                        <Text style={styles.actionDescription}>
                          {metrics.overduePanen} items past deadline
                        </Text>
                      </View>
                      <Badge style={[styles.actionBadge, { backgroundColor: '#f44336' }]}>
                        {metrics.overduePanen}
                      </Badge>
                    </TouchableOpacity>
                  )}

                  {/* Recent Alerts */}
                  {recentAlerts.slice(0, 3).map((alert, index) => (
                    <TouchableOpacity key={index} style={styles.actionItem}>
                      <View style={styles.actionIcon}>
                        <Icon 
                          name={alert.type === 'GATE_CHECK_ALERT' ? 'warning' : 'notification-important'} 
                          size={24} 
                          color={getAlertSeverityColor(alert.severity)} 
                        />
                      </View>
                      <View style={styles.actionInfo}>
                        <Text style={styles.actionTitle}>{alert.title}</Text>
                        <Text style={styles.actionDescription}>{alert.description}</Text>
                        <Text style={styles.actionTime}>
                          {new Date(alert.timestamp).toLocaleString('id-ID')}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </Card.Content>
              </Card>
            )}

            {/* Gate Check Summary */}
            <Card style={styles.gateCard}>
              <Card.Content>
                <Title style={styles.sectionTitle}>Gate Check Status</Title>
                <View style={styles.gateStats}>
                  <View style={styles.gateItem}>
                    <Icon name="local-shipping" size={20} color="#2196f3" />
                    <Text style={styles.gateValue}>{metrics.gateCheckStats.totalTrucks}</Text>
                    <Text style={styles.gateLabel}>Total Trucks</Text>
                  </View>
                  <View style={styles.gateItem}>
                    <Icon name="warning" size={20} color="#f44336" />
                    <Text style={styles.gateValue}>{metrics.gateCheckStats.flaggedTrucks}</Text>
                    <Text style={styles.gateLabel}>Flagged</Text>
                  </View>
                  <View style={styles.gateItem}>
                    <Icon name="access-time" size={20} color="#ff9800" />
                    <Text style={styles.gateValue}>{metrics.gateCheckStats.activeTrucks}</Text>
                    <Text style={styles.gateLabel}>Active</Text>
                  </View>
                </View>
              </Card.Content>
            </Card>

            {/* Grade Distribution */}
            {pieData.length > 0 && (
              <Card style={styles.chartCard}>
                <Card.Content>
                  <Title style={styles.sectionTitle}>Quality Grade Distribution</Title>
                  <PieChart
                    data={pieData}
                    width={chartWidth}
                    height={200}
                    chartConfig={chartConfig}
                    accessor="population"
                    backgroundColor="transparent"
                    paddingLeft="15"
                    center={[10, 10]}
                    absolute
                  />
                </Card.Content>
              </Card>
            )}

            {/* Quick Actions */}
            <Card style={styles.actionsCard}>
              <Card.Content>
                <Title style={styles.sectionTitle}>Quick Actions</Title>
                <View style={styles.quickActions}>
                  <Button
                    mode="contained"
                    icon="assessment"
                    onPress={() => navigation.navigate('ReportingTab')}
                    style={styles.quickActionButton}
                  >
                    View Reports
                  </Button>
                  <Button
                    mode="outlined"
                    icon="monitor"
                    onPress={() => navigation.navigate('MonitoringTab')}
                    style={styles.quickActionButton}
                  >
                    Live Monitor
                  </Button>
                </View>
                
                <Divider style={styles.actionDivider} />
                
                <View style={styles.quickActions}>
                  <Button
                    mode="outlined"
                    icon="sync"
                    onPress={() => loadDashboardData(true)}
                    style={styles.quickActionButton}
                    disabled={refreshing}
                  >
                    Refresh Data
                  </Button>
                  <Button
                    mode="outlined"
                    icon="settings"
                    onPress={() => navigation.navigate('ProfileTab')}
                    style={styles.quickActionButton}
                  >
                    Settings
                  </Button>
                </View>
              </Card.Content>
            </Card>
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
  notificationButton: {
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#f44336',
  },
  kpiCard: {
    margin: 16,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  kpiContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  kpiItem: {
    alignItems: 'center',
  },
  kpiCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  kpiLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  summaryCard: {
    margin: 16,
    marginTop: 8,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  summaryItem: {
    width: '48%',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 12,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  chartCard: {
    margin: 16,
    marginTop: 8,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  alertCard: {
    margin: 16,
    marginTop: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  actionInfo: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  actionDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  actionTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  actionBadge: {
    backgroundColor: '#ff9800',
  },
  gateCard: {
    margin: 16,
    marginTop: 8,
  },
  gateStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  gateItem: {
    alignItems: 'center',
    gap: 4,
  },
  gateValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  gateLabel: {
    fontSize: 12,
    color: '#666',
  },
  actionsCard: {
    margin: 16,
    marginTop: 8,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  quickActionButton: {
    flex: 1,
  },
  actionDivider: {
    marginVertical: 16,
  },
  bottomSpacing: {
    height: 20,
  },
});