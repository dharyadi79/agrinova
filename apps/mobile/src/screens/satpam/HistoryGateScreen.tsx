/**
 * History Gate Screen
 * Display gate check history for Satpam with offline support
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {
  Text,
  Card,
  Title,
  Chip,
  Button,
  Divider,
  List,
  Searchbar,
  Badge,
  useTheme,
  FAB,
  Menu,
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';

import { GateCheckService } from '../../domains/gatecheck/usecases/GateCheckService';
import { GateCheckEntity, GateCheckStatus } from '../../domains/gatecheck/entities/GateCheckEntity';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

interface HistoryGateScreenProps extends ScreenProps<'HistoryGate'> {}

interface FilterOptions {
  status?: GateCheckStatus;
  jenisAktivitas?: 'MASUK' | 'KELUAR';
  dateRange?: {
    startDate: Date;
    endDate: Date;
  };
  syncStatus?: 'PENDING' | 'SYNCED' | 'FAILED';
}

export const HistoryGateScreen: React.FC<HistoryGateScreenProps> = ({ navigation }) => {
  const theme = useTheme();
  const { user } = useAuthStore();
  const { isSyncing, networkStatus } = useSyncStore();

  const [gateHistory, setGateHistory] = useState<GateCheckEntity[]>([]);
  const [filteredHistory, setFilteredHistory] = useState<GateCheckEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState<'start' | 'end' | null>(null);
  const [showMenuFor, setShowMenuFor] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterOptions>({
    dateRange: {
      startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
      endDate: new Date(),
    }
  });

  // Services
  const gateCheckService = new GateCheckService(/* dependencies */);

  const loadHistoryData = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      // Load gate check history
      const history = await gateCheckService.getGateChecksByGate('main_gate', {
        startDate: filters.dateRange?.startDate?.toISOString(),
        endDate: filters.dateRange?.endDate?.toISOString(),
        sortBy: 'waktuMasuk',
        sortOrder: 'DESC',
        limit: 100,
      });

      setGateHistory(history);
      applyFilters(history, filters, searchQuery);
    } catch (error) {
      console.error('Failed to load gate check history:', error);
      Alert.alert('Error', 'Gagal memuat riwayat gate check. Silakan coba lagi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadHistoryData();
    }, [filters])
  );

  // Apply filters and search
  const applyFilters = (
    data: GateCheckEntity[],
    currentFilters: FilterOptions,
    query: string
  ) => {
    let filtered = [...data];

    // Filter by status
    if (currentFilters.status) {
      filtered = filtered.filter(item => item.status === currentFilters.status);
    }

    // Filter by activity type
    if (currentFilters.jenisAktivitas) {
      filtered = filtered.filter(item => item.jenisAktivitas === currentFilters.jenisAktivitas);
    }

    // Filter by sync status
    if (currentFilters.syncStatus) {
      filtered = filtered.filter(item => item.syncStatus === currentFilters.syncStatus);
    }

    // Search filter
    if (query) {
      const lowercaseQuery = query.toLowerCase();
      filtered = filtered.filter(item =>
        item.nomorPolisi.toLowerCase().includes(lowercaseQuery) ||
        item.supirNama.toLowerCase().includes(lowercaseQuery) ||
        item.nomorDO.toLowerCase().includes(lowercaseQuery) ||
        item.blokTujuan?.toLowerCase().includes(lowercaseQuery) ||
        item.catatanTambahan?.toLowerCase().includes(lowercaseQuery)
      );
    }

    setFilteredHistory(filtered);
  };

  // Handle search
  const handleSearch = (query: string) => {
    setSearchQuery(query);
    applyFilters(gateHistory, filters, query);
  };

  // Handle filter change
  const updateFilter = (newFilters: Partial<FilterOptions>) => {
    const updatedFilters = { ...filters, ...newFilters };
    setFilters(updatedFilters);
    applyFilters(gateHistory, updatedFilters, searchQuery);
  };

  // Handle date picker
  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (selectedDate && showDatePicker) {
      const newDateRange = { ...filters.dateRange! };
      if (showDatePicker === 'start') {
        newDateRange.startDate = selectedDate;
      } else {
        newDateRange.endDate = selectedDate;
      }
      updateFilter({ dateRange: newDateRange });
    }
    setShowDatePicker(null);
  };

  // Get status color
  const getStatusColor = (status: GateCheckStatus): string => {
    switch (status) {
      case 'VALIDATED': return '#4caf50';
      case 'FLAGGED': return '#ff9800';
      case 'INVALID': return '#f44336';
      default: return '#757575';
    }
  };

  // Get sync status info
  const getSyncStatusInfo = (syncStatus: string) => {
    switch (syncStatus) {
      case 'PENDING':
        return { icon: 'sync', color: '#ff9800', text: 'Menunggu Sync' };
      case 'SYNCED':
        return { icon: 'sync-disabled', color: '#4caf50', text: 'Tersinkronisasi' };
      case 'FAILED':
        return { icon: 'sync-problem', color: '#f44336', text: 'Sync Gagal' };
      default:
        return { icon: 'help', color: '#757575', text: 'Unknown' };
    }
  };

  // Handle actions
  const handleEdit = (gateCheck: GateCheckEntity) => {
    navigation.navigate('GateCheck', { editData: gateCheck });
    setShowMenuFor(null);
  };

  const handleRetrySync = async (gateCheckId: string) => {
    try {
      await gateCheckService.retrySync(gateCheckId);
      Alert.alert('Success', 'Data ditambahkan ke antrian sync.');
      loadHistoryData();
    } catch (error) {
      Alert.alert('Error', 'Gagal mencoba sync ulang.');
    }
    setShowMenuFor(null);
  };

  const handleDelete = async (gateCheck: GateCheckEntity) => {
    Alert.alert(
      'Hapus Data',
      `Hapus data gate check untuk ${gateCheck.nomorPolisi}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await gateCheckService.deleteGateCheck(gateCheck.id);
              Alert.alert('Success', 'Data berhasil dihapus.');
              loadHistoryData();
            } catch (error) {
              Alert.alert('Error', 'Gagal menghapus data.');
            }
          }
        }
      ]
    );
    setShowMenuFor(null);
  };

  // Get summary stats
  const getStats = () => {
    const total = filteredHistory.length;
    const masuk = filteredHistory.filter(item => item.jenisAktivitas === 'MASUK').length;
    const keluar = filteredHistory.filter(item => item.jenisAktivitas === 'KELUAR').length;
    const validated = filteredHistory.filter(item => item.status === 'VALIDATED').length;
    const flagged = filteredHistory.filter(item => item.status === 'FLAGGED').length;
    const totalMuatan = filteredHistory.reduce((sum, item) => sum + item.estimasiMuatan, 0);

    return { total, masuk, keluar, validated, flagged, totalMuatan };
  };

  const stats = getStats();

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Loading history...</Text>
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
            onRefresh={() => loadHistoryData(true)}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Searchbar
            placeholder="Cari nomor polisi, supir, DO..."
            onChangeText={handleSearch}
            value={searchQuery}
            style={styles.searchBar}
          />
        </View>

        {/* Filter Toggle */}
        <View style={styles.filterToggleContainer}>
          <Button
            mode={showFilters ? 'contained' : 'outlined'}
            icon="filter-list"
            onPress={() => setShowFilters(!showFilters)}
            compact
          >
            Filter
          </Button>
          {(filters.status || filters.jenisAktivitas || filters.syncStatus) && (
            <Button
              mode="text"
              onPress={() => {
                setFilters({
                  dateRange: filters.dateRange,
                });
                applyFilters(gateHistory, { dateRange: filters.dateRange }, searchQuery);
              }}
              compact
            >
              Reset
            </Button>
          )}
        </View>

        {/* Filters Panel */}
        {showFilters && (
          <Card style={styles.filterCard}>
            <Card.Content>
              <Title style={styles.filterTitle}>Filter & Tanggal</Title>
              
              {/* Date Range */}
              <View style={styles.dateRangeContainer}>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker('start')}
                >
                  <Text style={styles.dateLabel}>Dari:</Text>
                  <Text style={styles.dateValue}>
                    {filters.dateRange?.startDate.toLocaleDateString('id-ID')}
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker('end')}
                >
                  <Text style={styles.dateLabel}>Sampai:</Text>
                  <Text style={styles.dateValue}>
                    {filters.dateRange?.endDate.toLocaleDateString('id-ID')}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Activity Type Filter */}
              <Text style={styles.filterSubtitle}>Jenis Aktivitas</Text>
              <View style={styles.chipContainer}>
                <Chip
                  mode={!filters.jenisAktivitas ? 'flat' : 'outlined'}
                  selected={!filters.jenisAktivitas}
                  onPress={() => updateFilter({ jenisAktivitas: undefined })}
                  style={styles.filterChip}
                >
                  Semua
                </Chip>
                <Chip
                  mode={filters.jenisAktivitas === 'MASUK' ? 'flat' : 'outlined'}
                  selected={filters.jenisAktivitas === 'MASUK'}
                  onPress={() => updateFilter({ jenisAktivitas: 'MASUK' })}
                  style={styles.filterChip}
                >
                  Masuk
                </Chip>
                <Chip
                  mode={filters.jenisAktivitas === 'KELUAR' ? 'flat' : 'outlined'}
                  selected={filters.jenisAktivitas === 'KELUAR'}
                  onPress={() => updateFilter({ jenisAktivitas: 'KELUAR' })}
                  style={styles.filterChip}
                >
                  Keluar
                </Chip>
              </View>

              {/* Status Filter */}
              <Text style={styles.filterSubtitle}>Status Validasi</Text>
              <View style={styles.chipContainer}>
                <Chip
                  mode={!filters.status ? 'flat' : 'outlined'}
                  selected={!filters.status}
                  onPress={() => updateFilter({ status: undefined })}
                  style={styles.filterChip}
                >
                  Semua
                </Chip>
                <Chip
                  mode={filters.status === 'VALIDATED' ? 'flat' : 'outlined'}
                  selected={filters.status === 'VALIDATED'}
                  onPress={() => updateFilter({ status: 'VALIDATED' })}
                  style={styles.filterChip}
                >
                  Valid
                </Chip>
                <Chip
                  mode={filters.status === 'FLAGGED' ? 'flat' : 'outlined'}
                  selected={filters.status === 'FLAGGED'}
                  onPress={() => updateFilter({ status: 'FLAGGED' })}
                  style={styles.filterChip}
                >
                  Flagged
                </Chip>
                <Chip
                  mode={filters.status === 'INVALID' ? 'flat' : 'outlined'}
                  selected={filters.status === 'INVALID'}
                  onPress={() => updateFilter({ status: 'INVALID' })}
                  style={styles.filterChip}
                >
                  Invalid
                </Chip>
              </View>
            </Card.Content>
          </Card>
        )}

        {/* Summary Stats */}
        <Card style={styles.statsCard}>
          <Card.Content>
            <Title style={styles.statsTitle}>Ringkasan ({stats.total} data)</Title>
            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: '#2196f3' }]}>{stats.masuk}</Text>
                <Text style={styles.statLabel}>Masuk</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: '#ff9800' }]}>{stats.keluar}</Text>
                <Text style={styles.statLabel}>Keluar</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: '#4caf50' }]}>{stats.validated}</Text>
                <Text style={styles.statLabel}>Valid</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: '#f44336' }]}>{stats.flagged}</Text>
                <Text style={styles.statLabel}>Flagged</Text>
              </View>
            </View>
            <Divider style={styles.statsDivider} />
            <View style={styles.totalMuatan}>
              <Text style={styles.muatanLabel}>Total Estimasi Muatan:</Text>
              <Text style={styles.muatanValue}>{stats.totalMuatan.toFixed(1)} ton</Text>
            </View>
          </Card.Content>
        </Card>

        {/* History List */}
        <Card style={styles.historyCard}>
          <Card.Content>
            <Title style={styles.historyTitle}>Riwayat Gate Check</Title>
            {filteredHistory.length === 0 ? (
              <Text style={styles.emptyText}>Tidak ada data gate check ditemukan</Text>
            ) : (
              filteredHistory.map((gateCheck, index) => {
                const syncInfo = getSyncStatusInfo(gateCheck.syncStatus);
                return (
                  <View key={gateCheck.id}>
                    <List.Item
                      title={`${gateCheck.nomorPolisi} - ${gateCheck.supirNama}`}
                      description={`${gateCheck.jenisAktivitas} • DO: ${gateCheck.nomorDO} • ${gateCheck.estimasiMuatan}T • ${new Date(gateCheck.waktuMasuk).toLocaleString('id-ID')}`}
                      left={() => (
                        <View style={styles.listIconContainer}>
                          <Icon 
                            name={gateCheck.jenisAktivitas === 'MASUK' ? 'login' : 'logout'}
                            size={24} 
                            color={gateCheck.jenisAktivitas === 'MASUK' ? '#2196f3' : '#ff9800'} 
                          />
                        </View>
                      )}
                      right={() => (
                        <View style={styles.listRightContainer}>
                          <View style={styles.statusContainer}>
                            <Chip
                              mode="outlined"
                              textStyle={{ fontSize: 10 }}
                              style={[
                                styles.statusChip,
                                { backgroundColor: getStatusColor(gateCheck.status) + '20' }
                              ]}
                            >
                              {gateCheck.status}
                            </Chip>
                            <TouchableOpacity
                              style={styles.syncIconContainer}
                              onPress={() => {
                                if (gateCheck.syncStatus === 'FAILED') {
                                  handleRetrySync(gateCheck.id);
                                } else {
                                  Alert.alert(
                                    'Status Sync',
                                    syncInfo.text + '\n\n' +
                                    `Dibuat: ${new Date(gateCheck.createdAt).toLocaleString('id-ID')}`
                                  );
                                }
                              }}
                            >
                              <Icon
                                name={syncInfo.icon}
                                size={16}
                                color={syncInfo.color}
                              />
                            </TouchableOpacity>
                            <Menu
                              visible={showMenuFor === gateCheck.id}
                              onDismiss={() => setShowMenuFor(null)}
                              anchor={
                                <TouchableOpacity
                                  onPress={() => setShowMenuFor(gateCheck.id)}
                                  style={styles.menuButton}
                                >
                                  <Icon name="more-vert" size={20} color="#666" />
                                </TouchableOpacity>
                              }
                            >
                              <Menu.Item
                                onPress={() => handleEdit(gateCheck)}
                                title="Edit"
                                leadingIcon="edit"
                              />
                              {gateCheck.syncStatus === 'FAILED' && (
                                <Menu.Item
                                  onPress={() => handleRetrySync(gateCheck.id)}
                                  title="Retry Sync"
                                  leadingIcon="sync"
                                />
                              )}
                              <Menu.Item
                                onPress={() => handleDelete(gateCheck)}
                                title="Hapus"
                                leadingIcon="delete"
                              />
                            </Menu>
                          </View>
                        </View>
                      )}
                      onPress={() => {
                        Alert.alert(
                          'Detail Gate Check',
                          `Aktivitas: ${gateCheck.jenisAktivitas}\n` +
                          `Nomor Polisi: ${gateCheck.nomorPolisi}\n` +
                          `Supir: ${gateCheck.supirNama}\n` +
                          `DO: ${gateCheck.nomorDO}\n` +
                          `Blok: ${gateCheck.blokTujuan || 'N/A'}\n` +
                          `Muatan: ${gateCheck.estimasiMuatan} ton\n` +
                          `Waktu: ${new Date(gateCheck.waktuMasuk).toLocaleString('id-ID')}\n` +
                          `Status: ${gateCheck.status}\n` +
                          `Sync: ${syncInfo.text}\n` +
                          (gateCheck.catatanTambahan ? `\nCatatan: ${gateCheck.catatanTambahan}` : '') +
                          (gateCheck.validationNotes ? `\nValidation Notes: ${gateCheck.validationNotes}` : ''),
                          [{ text: 'OK' }]
                        );
                      }}
                    />
                    {index < filteredHistory.length - 1 && <Divider />}
                  </View>
                );
              })
            )}
          </Card.Content>
        </Card>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Date Picker */}
      {showDatePicker && (
        <DateTimePicker
          value={
            showDatePicker === 'start'
              ? filters.dateRange?.startDate || new Date()
              : filters.dateRange?.endDate || new Date()
          }
          mode="date"
          display="default"
          onChange={handleDateChange}
          maximumDate={new Date()}
        />
      )}

      {/* FAB for new gate check */}
      <FAB
        style={styles.fab}
        icon="add"
        onPress={() => navigation.navigate('GateCheck')}
      />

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
  searchContainer: {
    padding: 16,
    paddingBottom: 8,
  },
  searchBar: {
    elevation: 2,
  },
  filterToggleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  filterCard: {
    margin: 16,
    marginTop: 8,
  },
  filterTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  filterSubtitle: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  dateRangeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  dateButton: {
    flex: 1,
    padding: 12,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    alignItems: 'center',
  },
  dateLabel: {
    fontSize: 12,
    color: '#666',
  },
  dateValue: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    marginRight: 4,
    marginBottom: 4,
  },
  statsCard: {
    margin: 16,
    marginTop: 8,
  },
  statsTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  statsDivider: {
    marginVertical: 16,
  },
  totalMuatan: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  muatanLabel: {
    fontSize: 14,
    color: '#666',
  },
  muatanValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  historyCard: {
    margin: 16,
    marginTop: 8,
  },
  historyTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  emptyText: {
    textAlign: 'center',
    fontStyle: 'italic',
    color: '#666',
    paddingVertical: 32,
  },
  listIconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 40,
  },
  listRightContainer: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusChip: {
    height: 24,
  },
  syncIconContainer: {
    padding: 4,
  },
  menuButton: {
    padding: 4,
  },
  bottomSpacing: {
    height: 80,
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
    backgroundColor: '#f57c00',
  },
});