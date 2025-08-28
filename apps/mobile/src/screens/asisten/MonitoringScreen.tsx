/**
 * Asisten Monitoring Screen
 * Real-time monitoring dashboard for field assistants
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
  SegmentedButtons,
  Badge,
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import { LineChart, BarChart, PieChart } from 'react-native-chart-kit';

import { PanenService } from '../../domains/panen/usecases/PanenService';
import { ApprovalService } from '../../domains/approval/usecases/ApprovalService';
import { GateCheckService } from '../../domains/gatecheck/usecases/GateCheckService';
import { PanenEntity } from '../../domains/panen/entities/PanenEntity';
import { GateCheckEntity } from '../../domains/gatecheck/entities/GateCheckEntity';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

const { width } = Dimensions.get('window');
const chartWidth = width - 48;

interface MonitoringScreenProps extends ScreenProps<'Monitoring'> {}

interface DashboardMetrics {
  totalPanen: number;
  totalTonase: number;
  totalJanjang: number;
  approvalRate: number;
  avgBJR: number;
  pendingApprovals: number;
  todayHarvest: number;
  weeklyTrend: number[];
  gradeDistribution: { [key: string]: number };
  blockPerformance: { blockId: string; tonase: number; grade: string }[];
  gateCheckAlerts: number;
  syncStatus: {
    synced: number;
    pending: number;
    failed: number;
  };
}

type TimeFrame = 'TODAY' | 'WEEK' | 'MONTH';

export const MonitoringScreen: React.FC<MonitoringScreenProps> = ({ navigation }) => {
  const theme = useTheme();
  const { user } = useAuthStore();
  const { isSyncing, networkStatus } = useSyncStore();

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentActivity, setRecentActivity] = useState<PanenEntity[]>([]);
  const [gateCheckAlerts, setGateCheckAlerts] = useState<GateCheckEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeFrame, setTimeFrame] = useState<TimeFrame>('TODAY');

  // Services
  const panenService = new PanenService(/* dependencies */);
  const approvalService = new ApprovalService(/* dependencies */);
  const gateCheckService = new GateCheckService(/* dependencies */);

  const loadDashboardData = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      // Calculate date ranges
      const now = new Date();
      let startDate: Date;
      
      switch (timeFrame) {
        case 'TODAY':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'WEEK':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'MONTH':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        default:
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      }

      // Load approved panen data for metrics
      const panenData = await panenService.getPanenByStatus('APPROVED', {
        startDate: startDate.toISOString(),
        endDate: now.toISOString(),
        sortBy: 'tanggalPanen',
        sortOrder: 'DESC',
        limit: 100,
      });

      // Load recent activity
      const recentPanen = await panenService.getPanenByStatus('APPROVED', {
        limit: 10,
        sortBy: 'approvedAt',
        sortOrder: 'DESC',
      });
      setRecentActivity(recentPanen);

      // Load approval metrics
      const approvalMetrics = await approvalService.getApprovalMetrics();

      // Load gate check alerts
      const alerts = await gateCheckService.getDiscrepancies({
        limit: 5,
        sortBy: 'createdAt',
        sortOrder: 'DESC',
      });
      setGateCheckAlerts(alerts);

      // Calculate metrics
      const calculatedMetrics = calculateMetrics(panenData, approvalMetrics);
      setMetrics(calculatedMetrics);

    } catch (error) {
      console.error('Failed to load monitoring data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const calculateMetrics = (panenData: PanenEntity[], approvalMetrics: any): DashboardMetrics => {
    const totalPanen = panenData.length;
    const totalTonase = panenData.reduce((sum, item) => sum + item.tonasePanen, 0);
    const totalJanjang = panenData.reduce((sum, item) => sum + item.janjangPanen, 0);
    const avgBJR = totalJanjang > 0 ? totalTonase / totalJanjang : 0;

    // Grade distribution
    const gradeDistribution: { [key: string]: number } = {};
    panenData.forEach(item => {
      gradeDistribution[item.kualitasGrade] = (gradeDistribution[item.kualitasGrade] || 0) + 1;
    });

    // Block performance
    const blockPerformance: { [key: string]: { tonase: number; items: PanenEntity[] } } = {};
    panenData.forEach(item => {
      if (!blockPerformance[item.blokId]) {
        blockPerformance[item.blokId] = { tonase: 0, items: [] };
      }
      blockPerformance[item.blokId].tonase += item.tonasePanen;
      blockPerformance[item.blokId].items.push(item);
    });

    const blockPerformanceArray = Object.entries(blockPerformance)
      .map(([blockId, data]) => ({
        blockId,
        tonase: data.tonase,
        grade: data.items.length > 0 ? data.items[0].kualitasGrade : 'A',
      }))
      .sort((a, b) => b.tonase - a.tonase);

    // Weekly trend (mock data for now)
    const weeklyTrend = Array.from({ length: 7 }, () => Math.floor(Math.random() * 10) + 5);

    // Today's harvest
    const today = new Date().toISOString().split('T')[0];
    const todayHarvest = panenData.filter(item => 
      item.tanggalPanen.startsWith(today)
    ).length;

    return {
      totalPanen,
      totalTonase,
      totalJanjang,
      approvalRate: approvalMetrics.overallApprovalRate || 0,
      avgBJR,
      pendingApprovals: approvalMetrics.totalPendingRequests || 0,
      todayHarvest,
      weeklyTrend,
      gradeDistribution,
      blockPerformance: blockPerformanceArray,
      gateCheckAlerts: gateCheckAlerts.length,
      syncStatus: {
        synced: panenData.filter(item => item.syncStatus === 'SYNCED').length,
        pending: panenData.filter(item => item.syncStatus === 'PENDING').length,
        failed: panenData.filter(item => item.syncStatus === 'FAILED').length,
      },
    };
  };

  // Refresh data when screen comes into focus or timeFrame changes
  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [timeFrame])
  );

  // Chart configurations
  const chartConfig = {
    backgroundGradientFrom: '#ffffff',
    backgroundGradientTo: '#ffffff',
    decimalPlaces: 1,
    color: (opacity = 1) => `rgba(25, 118, 210, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: '4',
      strokeWidth: '2',
      stroke: '#1976d2',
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

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Loading monitoring data...</Text>
      </View>
    );
  }

  const pieData = metrics ? Object.entries(metrics.gradeDistribution).map(([ grade, count]) => ({
    name: `Grade ${grade}`,
    population: count,
    color: getGradeColor(grade),
    legendFontColor: '#7F7F7F',
    legendFontSize: 12,
  })) : [];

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
        <Card style={styles.headerCard}>
          <Card.Content>
            <View style={styles.headerContent}>
              <View>
                <Title>Monitoring Dashboard</Title>
                <Text style={styles.subtitle}>Real-time harvest monitoring</Text>
              </View>
              <Icon name="dashboard" size={32} color={theme.colors.primary} />
            </View>

            {/* Time Frame Selector */}
            <SegmentedButtons
              value={timeFrame}
              onValueChange={(value) => setTimeFrame(value as TimeFrame)}
              buttons={[
                { value: 'TODAY', label: 'Hari Ini' },
                { value: 'WEEK', label: 'Minggu' },
                { value: 'MONTH', label: 'Bulan' },
              ]}
              style={styles.segmentedButtons}
            />
          </Card.Content>
        </Card>

        {metrics && (
          <>
            {/* Key Metrics */}
            <Card style={styles.metricsCard}>
              <Card.Content>
                <Title style={styles.sectionTitle}>Key Metrics</Title>
                <View style={styles.metricsGrid}>
                  <View style={styles.metricItem}>
                    <Icon name="agriculture" size={24} color="#4caf50" />
                    <Text style={styles.metricValue}>{metrics.totalPanen}</Text>
                    <Text style={styles.metricLabel}>Total Panen</Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Icon name="scale" size={24} color="#2196f3" />
                    <Text style={styles.metricValue}>{metrics.totalTonase.toFixed(1)}</Text>
                    <Text style={styles.metricLabel}>Tonase (Ton)</Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Icon name="eco" size={24} color="#ff9800" />
                    <Text style={styles.metricValue}>{metrics.totalJanjang}</Text>
                    <Text style={styles.metricLabel}>Janjang</Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Icon name="trending-up" size={24} color="#9c27b0" />
                    <Text style={styles.metricValue}>{metrics.avgBJR.toFixed(3)}</Text>
                    <Text style={styles.metricLabel}>Avg BJR</Text>
                  </View>
                </View>
              </Card.Content>
            </Card>

            {/* Performance Indicators */}
            <Card style={styles.performanceCard}>
              <Card.Content>
                <Title style={styles.sectionTitle}>Performance Indicators</Title>
                <View style={styles.indicatorRow}>
                  <View style={styles.indicator}>
                    <Text style={styles.indicatorValue}>{metrics.approvalRate.toFixed(1)}%</Text>
                    <Text style={styles.indicatorLabel}>Approval Rate</Text>
                    <View style={[styles.indicatorBar, { backgroundColor: '#4caf50' + '20' }]}>
                      <View 
                        style={[
                          styles.indicatorProgress, 
                          { width: `${metrics.approvalRate}%`, backgroundColor: '#4caf50' }
                        ]} 
                      />
                    </View>
                  </View>
                  <View style={styles.indicator}>
                    <Text style={styles.indicatorValue}>{metrics.todayHarvest}</Text>
                    <Text style={styles.indicatorLabel}>Today's Harvest</Text>
                    <Chip 
                      icon="today" 
                      mode="outlined"
                      style={styles.todayChip}
                    >
                      Active
                    </Chip>
                  </View>
                </View>
              </Card.Content>
            </Card>

            {/* Grade Distribution Chart */}
            {pieData.length > 0 && (
              <Card style={styles.chartCard}>
                <Card.Content>
                  <Title style={styles.sectionTitle}>Grade Distribution</Title>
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

            {/* Block Performance */}
            <Card style={styles.blockCard}>
              <Card.Content>
                <Title style={styles.sectionTitle}>Top Performing Blocks</Title>
                {metrics.blockPerformance.slice(0, 5).map((block, index) => (
                  <View key={block.blockId} style={styles.blockItem}>
                    <View style={styles.blockInfo}>
                      <Text style={styles.blockName}>Block {block.blockId}</Text>
                      <Text style={styles.blockTonase}>{block.tonase.toFixed(1)} ton</Text>
                    </View>
                    <Chip
                      mode="outlined"
                      compact
                      style={[
                        styles.blockGrade,
                        { backgroundColor: getGradeColor(block.grade) + '20' }
                      ]}
                    >
                      Grade {block.grade}
                    </Chip>
                  </View>
                ))}
              </Card.Content>
            </Card>

            {/* Sync Status */}
            <Card style={styles.syncCard}>
              <Card.Content>
                <Title style={styles.sectionTitle}>Sync Status</Title>
                <View style={styles.syncMetrics}>
                  <View style={styles.syncItem}>
                    <Icon name="check-circle" size={20} color="#4caf50" />
                    <Text style={styles.syncValue}>{metrics.syncStatus.synced}</Text>
                    <Text style={styles.syncLabel}>Synced</Text>
                  </View>
                  <View style={styles.syncItem}>
                    <Icon name="sync" size={20} color="#ff9800" />
                    <Text style={styles.syncValue}>{metrics.syncStatus.pending}</Text>
                    <Text style={styles.syncLabel}>Pending</Text>
                  </View>
                  <View style={styles.syncItem}>
                    <Icon name="error" size={20} color="#f44336" />
                    <Text style={styles.syncValue}>{metrics.syncStatus.failed}</Text>
                    <Text style={styles.syncLabel}>Failed</Text>
                  </View>
                </View>
              </Card.Content>
            </Card>

            {/* Alerts */}
            {(metrics.pendingApprovals > 0 || metrics.gateCheckAlerts > 0) && (
              <Card style={styles.alertCard}>
                <Card.Content>
                  <Title style={[styles.sectionTitle, { color: '#f44336' }]}>Alerts</Title>
                  {metrics.pendingApprovals > 0 && (
                    <TouchableOpacity 
                      style={styles.alertItem}
                      onPress={() => navigation.navigate('ApprovalTab')}
                    >
                      <Icon name="pending-actions" size={24} color="#ff9800" />
                      <View style={styles.alertInfo}>
                        <Text style={styles.alertTitle}>Pending Approvals</Text>
                        <Text style={styles.alertDescription}>
                          {metrics.pendingApprovals} approval(s) waiting for review
                        </Text>
                      </View>
                      <Badge style={styles.alertBadge}>{metrics.pendingApprovals}</Badge>
                    </TouchableOpacity>
                  )}
                  
                  {metrics.gateCheckAlerts > 0 && (
                    <TouchableOpacity style={styles.alertItem}>
                      <Icon name="warning" size={24} color="#f44336" />
                      <View style={styles.alertInfo}>
                        <Text style={styles.alertTitle}>Gate Check Alerts</Text>
                        <Text style={styles.alertDescription}>
                          {metrics.gateCheckAlerts} discrepancy(ies) found
                        </Text>
                      </View>
                      <Badge style={[styles.alertBadge, { backgroundColor: '#f44336' }]}>
                        {metrics.gateCheckAlerts}
                      </Badge>
                    </TouchableOpacity>
                  )}
                </Card.Content>
              </Card>
            )}

            {/* Recent Activity */}
            <Card style={styles.activityCard}>
              <Card.Content>
                <View style={styles.activityHeader}>
                  <Title style={styles.sectionTitle}>Recent Activity</Title>
                  <Button
                    mode="text"
                    onPress={() => navigation.navigate('HomeTab')}
                    compact
                  >
                    View All
                  </Button>
                </View>
                
                {recentActivity.length === 0 ? (
                  <Text style={styles.emptyText}>No recent activity</Text>
                ) : (
                  recentActivity.slice(0, 3).map((panen, index) => (
                    <View key={panen.id}>
                      <List.Item
                        title={`${panen.janjangPanen} bunches, ${panen.tonasePanen} tons`}
                        description={`Block: ${panen.blokId} • Grade: ${panen.kualitasGrade} • ${new Date(panen.tanggalPanen).toLocaleDateString()}`}
                        left={() => <List.Icon icon="agriculture" color="#4caf50" />}
                        right={() => (
                          <Chip mode="outlined" compact>
                            Approved
                          </Chip>
                        )}
                      />
                      {index < recentActivity.length - 1 && <Divider />}
                    </View>
                  ))
                )}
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
  headerCard: {
    margin: 16,
    marginBottom: 8,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  subtitle: {
    color: '#666',
    fontSize: 14,
    marginTop: 4,
  },
  segmentedButtons: {
    marginTop: 8,
  },
  metricsCard: {
    margin: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metricItem: {
    width: '48%',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 12,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  metricLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  performanceCard: {
    margin: 16,
    marginTop: 8,
  },
  indicatorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  indicator: {
    flex: 1,
  },
  indicatorValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  indicatorLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    marginBottom: 8,
  },
  indicatorBar: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  indicatorProgress: {
    height: '100%',
    borderRadius: 3,
  },
  todayChip: {
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  chartCard: {
    margin: 16,
    marginTop: 8,
  },
  blockCard: {
    margin: 16,
    marginTop: 8,
  },
  blockItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  blockInfo: {
    flex: 1,
  },
  blockName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  blockTonase: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  blockGrade: {
    marginLeft: 12,
  },
  syncCard: {
    margin: 16,
    marginTop: 8,
  },
  syncMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  syncItem: {
    alignItems: 'center',
    gap: 4,
  },
  syncValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  syncLabel: {
    fontSize: 12,
    color: '#666',
  },
  alertCard: {
    margin: 16,
    marginTop: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  alertItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  alertInfo: {
    flex: 1,
    marginLeft: 12,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  alertDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  alertBadge: {
    backgroundColor: '#ff9800',
  },
  activityCard: {
    margin: 16,
    marginTop: 8,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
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