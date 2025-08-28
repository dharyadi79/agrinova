/**
 * Reporting Screen
 * Comprehensive reporting dashboard for managers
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
  useTheme,
  SegmentedButtons,
  Surface,
  DataTable,
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import { LineChart, BarChart, PieChart } from 'react-native-chart-kit';
import DateTimePicker from '@react-native-community/datetimepicker';
import Share from 'react-native-share';

import { PanenService } from '../../domains/panen/usecases/PanenService';
import { ApprovalService } from '../../domains/approval/usecases/ApprovalService';
import { GateCheckService } from '../../domains/gatecheck/usecases/GateCheckService';
import { PanenEntity } from '../../domains/panen/entities/PanenEntity';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

const { width } = Dimensions.get('window');
const chartWidth = width - 48;

interface ReportingScreenProps extends ScreenProps<'Reporting'> {}

type ReportType = 'PRODUCTION' | 'QUALITY' | 'EFFICIENCY' | 'GATE';
type TimeRange = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

interface ReportData {
  production: {
    totalTonase: number;
    totalJanjang: number;
    totalBlocks: number;
    avgProductionPerBlock: number;
    productionTrend: number[];
    productionByBlock: { block: string; tonase: number; percentage: number }[];
  };
  quality: {
    gradeDistribution: { [key: string]: number };
    avgBJR: number;
    qualityTrend: number[];
    rejectionRate: number;
  };
  efficiency: {
    approvalRate: number;
    avgApprovalTime: number;
    overrideRate: number;
    complianceScore: number;
  };
  gate: {
    totalTrucks: number;
    flaggedTrucks: number;
    avgTurnaroundTime: number;
    discrepancyRate: number;
  };
}

export const ReportingScreen: React.FC<ReportingScreenProps> = ({ navigation }) => {
  const theme = useTheme();
  const { user } = useAuthStore();
  const { isSyncing, networkStatus } = useSyncStore();

  const [reportType, setReportType] = useState<ReportType>('PRODUCTION');
  const [timeRange, setTimeRange] = useState<TimeRange>('MONTHLY');
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState<'start' | 'end' | null>(null);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
    endDate: new Date(),
  });

  // Services
  const panenService = new PanenService(/* dependencies */);
  const approvalService = new ApprovalService(/* dependencies */);
  const gateCheckService = new GateCheckService(/* dependencies */);

  const loadReportData = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      // Calculate date range based on timeRange
      const endDate = new Date();
      let startDate: Date;
      
      switch (timeRange) {
        case 'DAILY':
          startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);
          break;
        case 'WEEKLY':
          startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'MONTHLY':
          startDate = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
          break;
        case 'YEARLY':
          startDate = new Date(endDate.getFullYear(), 0, 1);
          break;
        default:
          startDate = dateRange.startDate;
          endDate.setTime(dateRange.endDate.getTime());
      }

      // Load production data
      const panenData = await panenService.getPanenByStatus('APPROVED', {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        sortBy: 'tanggalPanen',
        sortOrder: 'DESC',
        limit: 500,
      });

      // Load approval metrics
      const approvalMetrics = await approvalService.getApprovalMetrics();

      // Load gate check data
      const gateCheckData = await gateCheckService.getGateChecksByDateRange(
        startDate.toISOString(),
        endDate.toISOString()
      );

      // Calculate comprehensive report data
      const calculatedReportData = calculateReportData(
        panenData,
        approvalMetrics,
        gateCheckData,
        startDate,
        endDate
      );
      
      setReportData(calculatedReportData);
    } catch (error) {
      console.error('Failed to load report data:', error);
      Alert.alert('Error', 'Gagal memuat data laporan. Silakan coba lagi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const calculateReportData = (
    panenData: PanenEntity[],
    approvalMetrics: any,
    gateCheckData: any[],
    startDate: Date,
    endDate: Date
  ): ReportData => {
    // Production calculations
    const totalTonase = panenData.reduce((sum, item) => sum + item.tonasePanen, 0);
    const totalJanjang = panenData.reduce((sum, item) => sum + item.janjangPanen, 0);
    
    // Group by block
    const blockProduction: { [key: string]: number } = {};
    panenData.forEach(item => {
      blockProduction[item.blokId] = (blockProduction[item.blokId] || 0) + item.tonasePanen;
    });
    
    const totalBlocks = Object.keys(blockProduction).length;
    const avgProductionPerBlock = totalBlocks > 0 ? totalTonase / totalBlocks : 0;
    
    // Production by block for table
    const productionByBlock = Object.entries(blockProduction)
      .map(([block, tonase]) => ({
        block,
        tonase,
        percentage: totalTonase > 0 ? (tonase / totalTonase) * 100 : 0,
      }))
      .sort((a, b) => b.tonase - a.tonase)
      .slice(0, 10); // Top 10 blocks

    // Production trend (daily for the period)
    const days = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const productionTrend = Array.from({ length: Math.min(days, 30) }, (_, i) => {
      const date = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const dayProduction = panenData.filter(item => 
        new Date(item.tanggalPanen).toDateString() === date.toDateString()
      );
      return dayProduction.reduce((sum, item) => sum + item.tonasePanen, 0);
    });

    // Quality calculations
    const gradeDistribution: { [key: string]: number } = {};
    panenData.forEach(item => {
      gradeDistribution[item.kualitasGrade] = (gradeDistribution[item.kualitasGrade] || 0) + 1;
    });

    const avgBJR = totalJanjang > 0 ? totalTonase / totalJanjang : 0;
    const qualityTrend = productionTrend.map(() => Math.random() * 0.5 + 0.2); // Mock quality trend
    const rejectionRate = gradeDistribution['REJECT'] ? 
      (gradeDistribution['REJECT'] / panenData.length) * 100 : 0;

    // Efficiency calculations
    const approvalRate = approvalMetrics.overallApprovalRate || 0;
    const avgApprovalTime = approvalMetrics.avgApprovalTime || 0;
    const overrideRate = approvalMetrics.overrideRate || 0;
    const complianceScore = Math.max(0, 100 - rejectionRate - overrideRate);

    // Gate check calculations
    const totalTrucks = gateCheckData.length;
    const flaggedTrucks = gateCheckData.filter(gc => gc.status === 'FLAGGED').length;
    const avgTurnaroundTime = gateCheckData.length > 0 ? 
      gateCheckData.reduce((sum, gc) => {
        if (gc.waktuKeluar) {
          const turnaround = new Date(gc.waktuKeluar).getTime() - new Date(gc.waktuMasuk).getTime();
          return sum + (turnaround / (1000 * 60)); // in minutes
        }
        return sum;
      }, 0) / gateCheckData.filter(gc => gc.waktuKeluar).length : 0;
    const discrepancyRate = totalTrucks > 0 ? (flaggedTrucks / totalTrucks) * 100 : 0;

    return {
      production: {
        totalTonase,
        totalJanjang,
        totalBlocks,
        avgProductionPerBlock,
        productionTrend,
        productionByBlock,
      },
      quality: {
        gradeDistribution,
        avgBJR,
        qualityTrend,
        rejectionRate,
      },
      efficiency: {
        approvalRate,
        avgApprovalTime,
        overrideRate,
        complianceScore,
      },
      gate: {
        totalTrucks,
        flaggedTrucks,
        avgTurnaroundTime,
        discrepancyRate,
      },
    };
  };

  // Refresh data when screen comes into focus or filters change
  useFocusEffect(
    useCallback(() => {
      loadReportData();
    }, [timeRange, dateRange])
  );

  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (selectedDate && showDatePicker) {
      const newDateRange = { ...dateRange };
      if (showDatePicker === 'start') {
        newDateRange.startDate = selectedDate;
      } else {
        newDateRange.endDate = selectedDate;
      }
      setDateRange(newDateRange);
    }
    setShowDatePicker(null);
  };

  const handleExportReport = async () => {
    if (!reportData) return;

    try {
      const reportText = generateReportText(reportData, reportType, timeRange);
      const shareOptions = {
        title: `Laporan ${reportType} - ${timeRange}`,
        message: reportText,
        filename: `laporan_${reportType.toLowerCase()}_${new Date().toISOString().split('T')[0]}.txt`,
      };

      await Share.open(shareOptions);
    } catch (error) {
      console.error('Failed to export report:', error);
      Alert.alert('Error', 'Gagal mengekspor laporan.');
    }
  };

  const generateReportText = (data: ReportData, type: ReportType, range: TimeRange): string => {
    const header = `LAPORAN ${type} - ${range}\n` +
                   `Tanggal: ${new Date().toLocaleDateString('id-ID')}\n` +
                   `Estate: ${user?.estateId || 'N/A'}\n\n`;

    switch (type) {
      case 'PRODUCTION':
        return header +
          `RINGKASAN PRODUKSI:\n` +
          `- Total Tonase: ${data.production.totalTonase.toFixed(2)} ton\n` +
          `- Total Janjang: ${data.production.totalJanjang}\n` +
          `- Jumlah Blok Aktif: ${data.production.totalBlocks}\n` +
          `- Rata-rata Produksi per Blok: ${data.production.avgProductionPerBlock.toFixed(2)} ton\n\n` +
          `TOP 5 BLOK TERBAIK:\n` +
          data.production.productionByBlock.slice(0, 5).map((block, i) => 
            `${i + 1}. Blok ${block.block}: ${block.tonase.toFixed(2)} ton (${block.percentage.toFixed(1)}%)`
          ).join('\n');

      case 'QUALITY':
        return header +
          `RINGKASAN KUALITAS:\n` +
          `- Rata-rata BJR: ${data.quality.avgBJR.toFixed(3)}\n` +
          `- Tingkat Penolakan: ${data.quality.rejectionRate.toFixed(1)}%\n\n` +
          `DISTRIBUSI GRADE:\n` +
          Object.entries(data.quality.gradeDistribution).map(([grade, count]) =>
            `- Grade ${grade}: ${count} (${((count / Object.values(data.quality.gradeDistribution).reduce((a, b) => a + b, 0)) * 100).toFixed(1)}%)`
          ).join('\n');

      default:
        return header + 'Data laporan tidak tersedia.';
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

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Loading report data...</Text>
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
            onRefresh={() => loadReportData(true)}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Header */}
        <Surface style={[styles.header, { backgroundColor: '#7b1fa2' }]}>
          <View style={styles.headerContent}>
            <View>
              <Title style={styles.headerTitle}>Reports & Analytics</Title>
              <Text style={styles.headerSubtitle}>
                Comprehensive estate reporting
              </Text>
            </View>
            <TouchableOpacity onPress={handleExportReport}>
              <Icon name="share" size={24} color="white" />
            </TouchableOpacity>
          </View>
        </Surface>

        {/* Report Type Selector */}
        <Card style={styles.selectorCard}>
          <Card.Content>
            <Text style={styles.selectorTitle}>Report Type</Text>
            <SegmentedButtons
              value={reportType}
              onValueChange={(value) => setReportType(value as ReportType)}
              buttons={[
                { value: 'PRODUCTION', label: 'Production' },
                { value: 'QUALITY', label: 'Quality' },
                { value: 'EFFICIENCY', label: 'Efficiency' },
                { value: 'GATE', label: 'Gate' },
              ]}
              style={styles.segmentedButtons}
            />
          </Card.Content>
        </Card>

        {/* Time Range Selector */}
        <Card style={styles.selectorCard}>
          <Card.Content>
            <Text style={styles.selectorTitle}>Time Range</Text>
            <SegmentedButtons
              value={timeRange}
              onValueChange={(value) => setTimeRange(value as TimeRange)}
              buttons={[
                { value: 'DAILY', label: 'Daily' },
                { value: 'WEEKLY', label: 'Weekly' },
                { value: 'MONTHLY', label: 'Monthly' },
                { value: 'YEARLY', label: 'Yearly' },
              ]}
              style={styles.segmentedButtons}
            />
          </Card.Content>
        </Card>

        {reportData && (
          <>
            {/* Production Report */}
            {reportType === 'PRODUCTION' && (
              <>
                <Card style={styles.reportCard}>
                  <Card.Content>
                    <Title style={styles.reportTitle}>Production Summary</Title>
                    <View style={styles.summaryGrid}>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.production.totalTonase.toFixed(1)}
                        </Text>
                        <Text style={styles.summaryLabel}>Total Tonase</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.production.totalJanjang}
                        </Text>
                        <Text style={styles.summaryLabel}>Total Bunches</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.production.totalBlocks}
                        </Text>
                        <Text style={styles.summaryLabel}>Active Blocks</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.production.avgProductionPerBlock.toFixed(1)}
                        </Text>
                        <Text style={styles.summaryLabel}>Avg/Block</Text>
                      </View>
                    </View>
                  </Card.Content>
                </Card>

                {/* Production Trend Chart */}
                <Card style={styles.chartCard}>
                  <Card.Content>
                    <Title style={styles.chartTitle}>Production Trend</Title>
                    <LineChart
                      data={{
                        labels: reportData.production.productionTrend.slice(0, 7).map((_, i) => `D${i + 1}`),
                        datasets: [{
                          data: reportData.production.productionTrend.slice(0, 7),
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

                {/* Top Blocks Table */}
                <Card style={styles.tableCard}>
                  <Card.Content>
                    <Title style={styles.chartTitle}>Top Performing Blocks</Title>
                    <DataTable>
                      <DataTable.Header>
                        <DataTable.Title>Block</DataTable.Title>
                        <DataTable.Title numeric>Tonnage</DataTable.Title>
                        <DataTable.Title numeric>%</DataTable.Title>
                      </DataTable.Header>
                      {reportData.production.productionByBlock.slice(0, 5).map((block) => (
                        <DataTable.Row key={block.block}>
                          <DataTable.Cell>{block.block}</DataTable.Cell>
                          <DataTable.Cell numeric>{block.tonase.toFixed(1)}</DataTable.Cell>
                          <DataTable.Cell numeric>{block.percentage.toFixed(1)}%</DataTable.Cell>
                        </DataTable.Row>
                      ))}
                    </DataTable>
                  </Card.Content>
                </Card>
              </>
            )}

            {/* Quality Report */}
            {reportType === 'QUALITY' && (
              <>
                <Card style={styles.reportCard}>
                  <Card.Content>
                    <Title style={styles.reportTitle}>Quality Metrics</Title>
                    <View style={styles.summaryGrid}>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.quality.avgBJR.toFixed(3)}
                        </Text>
                        <Text style={styles.summaryLabel}>Avg BJR</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={[styles.summaryValue, { color: '#4caf50' }]}>
                          {((reportData.quality.gradeDistribution['A'] || 0) / 
                            Object.values(reportData.quality.gradeDistribution).reduce((a, b) => a + b, 0) * 100).toFixed(1)}%
                        </Text>
                        <Text style={styles.summaryLabel}>Grade A</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={[styles.summaryValue, { color: '#f44336' }]}>
                          {reportData.quality.rejectionRate.toFixed(1)}%
                        </Text>
                        <Text style={styles.summaryLabel}>Rejection Rate</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {Object.values(reportData.quality.gradeDistribution).reduce((a, b) => a + b, 0)}
                        </Text>
                        <Text style={styles.summaryLabel}>Total Samples</Text>
                      </View>
                    </View>
                  </Card.Content>
                </Card>

                {/* Grade Distribution Chart */}
                <Card style={styles.chartCard}>
                  <Card.Content>
                    <Title style={styles.chartTitle}>Grade Distribution</Title>
                    <PieChart
                      data={Object.entries(reportData.quality.gradeDistribution).map(([grade, count]) => ({
                        name: `Grade ${grade}`,
                        population: count,
                        color: getGradeColor(grade),
                        legendFontColor: '#7F7F7F',
                        legendFontSize: 12,
                      }))}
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
              </>
            )}

            {/* Efficiency Report */}
            {reportType === 'EFFICIENCY' && (
              <>
                <Card style={styles.reportCard}>
                  <Card.Content>
                    <Title style={styles.reportTitle}>Efficiency Metrics</Title>
                    <View style={styles.summaryGrid}>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.efficiency.approvalRate.toFixed(1)}%
                        </Text>
                        <Text style={styles.summaryLabel}>Approval Rate</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.efficiency.avgApprovalTime.toFixed(0)}h
                        </Text>
                        <Text style={styles.summaryLabel}>Avg Approval Time</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.efficiency.overrideRate.toFixed(1)}%
                        </Text>
                        <Text style={styles.summaryLabel}>Override Rate</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.efficiency.complianceScore.toFixed(0)}
                        </Text>
                        <Text style={styles.summaryLabel}>Compliance Score</Text>
                      </View>
                    </View>
                  </Card.Content>
                </Card>
              </>
            )}

            {/* Gate Report */}
            {reportType === 'GATE' && (
              <>
                <Card style={styles.reportCard}>
                  <Card.Content>
                    <Title style={styles.reportTitle}>Gate Check Metrics</Title>
                    <View style={styles.summaryGrid}>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.gate.totalTrucks}
                        </Text>
                        <Text style={styles.summaryLabel}>Total Trucks</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={[styles.summaryValue, { color: '#f44336' }]}>
                          {reportData.gate.flaggedTrucks}
                        </Text>
                        <Text style={styles.summaryLabel}>Flagged</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.gate.avgTurnaroundTime.toFixed(0)}min
                        </Text>
                        <Text style={styles.summaryLabel}>Avg Turnaround</Text>
                      </View>
                      <View style={styles.summaryItem}>
                        <Text style={styles.summaryValue}>
                          {reportData.gate.discrepancyRate.toFixed(1)}%
                        </Text>
                        <Text style={styles.summaryLabel}>Discrepancy Rate</Text>
                      </View>
                    </View>
                  </Card.Content>
                </Card>
              </>
            )}
          </>
        )}

        {/* Export Actions */}
        <Card style={styles.actionsCard}>
          <Card.Content>
            <Title style={styles.sectionTitle}>Export & Share</Title>
            <View style={styles.actionButtons}>
              <Button
                mode="contained"
                icon="download"
                onPress={handleExportReport}
                style={styles.actionButton}
              >
                Export Report
              </Button>
              <Button
                mode="outlined"
                icon="email"
                onPress={() => Alert.alert('Info', 'Email reporting akan segera tersedia')}
                style={styles.actionButton}
              >
                Email Report
              </Button>
            </View>
          </Card.Content>
        </Card>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Date Picker */}
      {showDatePicker && (
        <DateTimePicker
          value={
            showDatePicker === 'start'
              ? dateRange.startDate
              : dateRange.endDate
          }
          mode="date"
          display="default"
          onChange={handleDateChange}
          maximumDate={new Date()}
        />
      )}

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
  selectorCard: {
    margin: 16,
    marginBottom: 8,
  },
  selectorTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  segmentedButtons: {
    marginTop: 8,
  },
  reportCard: {
    margin: 16,
    marginTop: 8,
  },
  reportTitle: {
    fontSize: 18,
    marginBottom: 16,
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
  chartTitle: {
    fontSize: 16,
    marginBottom: 16,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  tableCard: {
    margin: 16,
    marginTop: 8,
  },
  actionsCard: {
    margin: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  bottomSpacing: {
    height: 20,
  },
});