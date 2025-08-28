/**
 * Satpam Home Screen
 * Main dashboard for security guards (Satpam) managing gate check operations
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  RefreshControl,
  Dimensions,
} from 'react-native';
import {
  Surface,
  Text,
  Card,
  Button,
  Chip,
  FAB,
  Badge,
  useTheme,
  Title,
  Paragraph,
  Divider,
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';

import { GateCheckService } from '../../domains/gatecheck/usecases/GateCheckService';
import { GateCheckEntity, GateCheckSummary } from '../../domains/gatecheck/entities/GateCheckEntity';
import { QRScannerComponent } from '../../components/scanner/QRScannerComponent';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

const { width } = Dimensions.get('window');

interface SatpamHomeScreenProps extends ScreenProps<'SatpamHome'> {}

export const SatpamHomeScreen: React.FC<SatpamHomeScreenProps> = ({ navigation }) => {
  const theme = useTheme();
  
  // State management
  const [summary, setSummary] = useState<GateCheckSummary | null>(null);
  const [activeTrucks, setActiveTrucks] = useState<GateCheckEntity[]>([]);
  const [recentActivity, setRecentActivity] = useState<GateCheckEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scanMode, setScanMode] = useState<'TRUCK' | 'DO'>('TRUCK');

  // Dependencies - would be injected via DI in real implementation
  const gateCheckService = new GateCheckService(/* dependencies */);

  // Load dashboard data
  const loadDashboardData = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      // Load summary for today
      const today = new Date().toISOString().split('T')[0];
      const dailySummary = await gateCheckService.getDailySummary(today);
      setSummary(dailySummary);

      // Load active truck entries (trucks that entered but haven't exited)
      const activeTruckEntries = await gateCheckService.getActiveTruckEntries();
      setActiveTrucks(activeTruckEntries);

      // Load recent activity
      const recent = await gateCheckService.getGateChecksByGate('default_gate', {
        limit: 5,
        sortBy: 'waktuMasuk',
        sortOrder: 'DESC'
      });
      setRecentActivity(recent);

    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      Alert.alert(
        'Error',
        'Failed to load dashboard data. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Refresh data when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      loadDashboardData();
    }, [])
  );

  // Handle QR scan success
  const handleQRScanSuccess = async (scanResult: any, parsedData: any) => {
    try {
      setScannerVisible(false);
      
      if (scanMode === 'TRUCK') {
        // Navigate to gate check form with truck data pre-filled
        navigation.navigate('GateCheckInput', { 
          truckData: parsedData 
        });
      } else if (scanMode === 'DO') {
        // Navigate to gate check form with DO data pre-filled
        navigation.navigate('GateCheckInput', { 
          doData: parsedData 
        });
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to process scanned QR code.');
    }
  };

  // Handle truck exit
  const handleTruckExit = async (truck: GateCheckEntity) => {
    try {
      Alert.alert(
        'Record Truck Exit',
        `Record exit for truck ${truck.nomorPolisi}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Record Exit',
            onPress: async () => {
              try {
                await gateCheckService.recordTruckExit(
                  truck.nomorPolisi,
                  new Date().toISOString(),
                  'current_user_id' // Would get from auth context
                );
                Alert.alert('Success', 'Truck exit recorded successfully.');
                loadDashboardData();
              } catch (error) {
                Alert.alert('Error', 'Failed to record truck exit.');
              }
            }
          }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to record truck exit.');
    }
  };

  if (loading && !refreshing) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Loading dashboard...</Text>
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
            onRefresh={() => loadDashboardData(true)}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Header */}
        <Surface style={[styles.header, { backgroundColor: theme.colors.primary }]}>
          <View style={styles.headerContent}>
            <View>
              <Title style={styles.headerTitle}>Gate Check Dashboard</Title>
              <Text style={styles.headerSubtitle}>
                Welcome, manage truck entries and exits
              </Text>
            </View>
            <Icon name="local-shipping" size={48} color="white" />
          </View>
        </Surface>

        {/* Summary Cards */}
        <View style={styles.summaryContainer}>
          <Card style={styles.summaryCard}>
            <Card.Content style={styles.summaryContent}>
              <View style={styles.summaryItem}>
                <Icon name="login" size={32} color={theme.colors.primary} />
                <View>
                  <Text style={styles.summaryNumber}>
                    {summary?.totalTruckMasuk || 0}
                  </Text>
                  <Text style={styles.summaryLabel}>Trucks In</Text>
                </View>
              </View>
              
              <View style={styles.summaryItem}>
                <Icon name="logout" size={32} color={theme.colors.secondary} />
                <View>
                  <Text style={styles.summaryNumber}>
                    {summary?.totalTruckKeluar || 0}
                  </Text>
                  <Text style={styles.summaryLabel}>Trucks Out</Text>
                </View>
              </View>
              
              <View style={styles.summaryItem}>
                <Icon name="scale" size={32} color={theme.colors.accent} />
                <View>
                  <Text style={styles.summaryNumber}>
                    {summary?.totalMuatan.toFixed(1) || 0}
                  </Text>
                  <Text style={styles.summaryLabel}>Tons</Text>
                </View>
              </View>
            </Card.Content>
          </Card>
        </View>

        {/* Active Trucks */}
        <Card style={styles.sectionCard}>
          <Card.Title
            title="Active Trucks"
            subtitle={`${activeTrucks.length} truck(s) currently inside`}
            left={() => <Icon name="local-shipping" size={24} color={theme.colors.primary} />}
          />
          <Card.Content>
            {activeTrucks.length === 0 ? (
              <Paragraph style={styles.emptyText}>
                No trucks currently inside the plantation
              </Paragraph>
            ) : (
              activeTrucks.map((truck) => (
                <View key={truck.id} style={styles.truckItem}>
                  <View style={styles.truckInfo}>
                    <Text style={styles.truckPlate}>{truck.nomorPolisi}</Text>
                    <Text style={styles.truckDriver}>{truck.supirNama}</Text>
                    <Text style={styles.truckTime}>
                      Entered: {new Date(truck.waktuMasuk).toLocaleTimeString()}
                    </Text>
                  </View>
                  <Button
                    mode="outlined"
                    compact
                    onPress={() => handleTruckExit(truck)}
                    style={styles.exitButton}
                  >
                    Record Exit
                  </Button>
                </View>
              ))
            )}
          </Card.Content>
        </Card>

        {/* Recent Activity */}
        <Card style={styles.sectionCard}>
          <Card.Title
            title="Recent Activity"
            subtitle="Latest gate check entries"
            left={() => <Icon name="history" size={24} color={theme.colors.primary} />}
            right={() => (
              <Button onPress={() => navigation.navigate('GateCheckHistory')}>
                View All
              </Button>
            )}
          />
          <Card.Content>
            {recentActivity.length === 0 ? (
              <Paragraph style={styles.emptyText}>
                No recent activity
              </Paragraph>
            ) : (
              recentActivity.map((entry, index) => (
                <View key={entry.id}>
                  <View style={styles.activityItem}>
                    <View style={styles.activityIcon}>
                      <Icon 
                        name={entry.jenisAktivitas === 'MASUK' ? 'login' : 'logout'}
                        size={20} 
                        color={entry.jenisAktivitas === 'MASUK' ? theme.colors.primary : theme.colors.secondary}
                      />
                    </View>
                    <View style={styles.activityInfo}>
                      <Text style={styles.activityTitle}>
                        {entry.nomorPolisi} - {entry.supirNama}
                      </Text>
                      <Text style={styles.activitySubtitle}>
                        {entry.jenisAktivitas} • DO: {entry.nomorDO}
                      </Text>
                      <Text style={styles.activityTime}>
                        {new Date(entry.waktuMasuk).toLocaleString()}
                      </Text>
                    </View>
                    <Chip
                      mode="outlined"
                      compact
                      textStyle={styles.statusChip}
                      style={[
                        styles.statusChip,
                        { 
                          backgroundColor: 
                            entry.status === 'VALIDATED' ? theme.colors.primary + '20' :
                            entry.status === 'INVALID' ? theme.colors.error + '20' :
                            theme.colors.surface
                        }
                      ]}
                    >
                      {entry.status}
                    </Chip>
                  </View>
                  {index < recentActivity.length - 1 && <Divider style={styles.divider} />}
                </View>
              ))
            )}
          </Card.Content>
        </Card>

        {/* Bottom spacing for FAB */}
        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Floating Action Buttons */}
      <View style={styles.fabContainer}>
        <FAB
          style={[styles.fab, styles.fabSecondary]}
          icon="qr-code-scanner"
          label="Scan DO"
          onPress={() => {
            setScanMode('DO');
            setScannerVisible(true);
          }}
        />
        <FAB
          style={styles.fab}
          icon="local-shipping"
          label="New Entry"
          onPress={() => navigation.navigate('GateCheckInput')}
        />
        <FAB
          style={[styles.fab, styles.fabPrimary]}
          icon="qr-code"
          label="Scan Truck"
          onPress={() => {
            setScanMode('TRUCK');
            setScannerVisible(true);
          }}
        />
      </View>

      {/* QR Scanner Modal */}
      <QRScannerComponent
        visible={scannerVisible}
        onClose={() => setScannerVisible(false)}
        onScanSuccess={handleQRScanSuccess}
        scanMode={scanMode}
        title={`Scan ${scanMode === 'TRUCK' ? 'Truck' : 'Delivery Order'} QR Code`}
      />

      {/* Sync Status Indicator */}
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
  summaryContainer: {
    padding: 16,
  },
  summaryCard: {
    elevation: 4,
  },
  summaryContent: {
    padding: 0,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    flex: 1,
  },
  summaryNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    marginLeft: 16,
  },
  summaryLabel: {
    fontSize: 12,
    marginLeft: 16,
    opacity: 0.7,
  },
  sectionCard: {
    margin: 16,
    marginTop: 0,
    elevation: 2,
  },
  emptyText: {
    textAlign: 'center',
    fontStyle: 'italic',
    opacity: 0.6,
    paddingVertical: 16,
  },
  truckItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  truckInfo: {
    flex: 1,
  },
  truckPlate: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  truckDriver: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  truckTime: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  exitButton: {
    marginLeft: 16,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityInfo: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  activitySubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  activityTime: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  statusChip: {
    fontSize: 10,
  },
  divider: {
    marginVertical: 8,
  },
  bottomSpacing: {
    height: 100,
  },
  fabContainer: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    alignItems: 'flex-end',
  },
  fab: {
    marginVertical: 8,
  },
  fabPrimary: {
    backgroundColor: '#2196F3',
  },
  fabSecondary: {
    backgroundColor: '#FF9800',
  },
});