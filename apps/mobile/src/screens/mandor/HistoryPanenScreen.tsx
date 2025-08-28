/**
 * History Panen Screen
 * Display harvest history for Mandor with offline support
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
  FAB,
  Badge,
  useTheme,
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';

import { PanenService } from '../../domains/panen/usecases/PanenService';
import { PanenEntity, PanenStatus } from '../../domains/panen/entities/PanenEntity';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

interface HistoryPanenScreenProps extends ScreenProps<'HistoryPanen'> {}

interface FilterOptions {
  status?: PanenStatus;
  dateRange?: {
    startDate: Date;
    endDate: Date;
  };
  blokId?: string;
  syncStatus?: 'PENDING' | 'SYNCED' | 'FAILED';
}

export const HistoryPanenScreen: React.FC<HistoryPanenScreenProps> = ({ navigation }) => {
  const theme = useTheme();
  const { user } = useAuthStore();
  const { isSyncing, networkStatus } = useSyncStore();

  const [panenHistory, setPanenHistory] = useState<PanenEntity[]>([]);
  const [filteredHistory, setFilteredHistory] = useState<PanenEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState<'start' | 'end' | null>(null);
  const [filters, setFilters] = useState<FilterOptions>({
    dateRange: {
      startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
      endDate: new Date(),
    }
  });

  // Dependencies
  const panenService = new PanenService(/* dependencies */);

  const loadHistoryData = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      // Load harvest history for current mandor
      const history = await panenService.getPanenByMandor(user?.id || '', {
        startDate: filters.dateRange?.startDate?.toISOString(),
        endDate: filters.dateRange?.endDate?.toISOString(),
        sortBy: 'tanggalPanen',
        sortOrder: 'DESC',
        limit: 100,
      });

      setPanenHistory(history);
      applyFilters(history, filters, searchQuery);
    } catch (error) {
      console.error('Failed to load harvest history:', error);
      Alert.alert('Error', 'Gagal memuat riwayat panen. Silakan coba lagi.');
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
    data: PanenEntity[],
    currentFilters: FilterOptions,
    query: string
  ) => {
    let filtered = [...data];

    // Filter by status
    if (currentFilters.status) {
      filtered = filtered.filter(item => item.status === currentFilters.status);
    }

    // Filter by sync status
    if (currentFilters.syncStatus) {
      filtered = filtered.filter(item => item.syncStatus === currentFilters.syncStatus);
    }

    // Filter by block
    if (currentFilters.blokId) {
      filtered = filtered.filter(item => item.blokId === currentFilters.blokId);
    }

    // Search filter
    if (query) {
      const lowercaseQuery = query.toLowerCase();
      filtered = filtered.filter(item =>
        item.blokId.toLowerCase().includes(lowercaseQuery) ||
        item.kualitasGrade.toLowerCase().includes(lowercaseQuery) ||
        item.catatanTambahan?.toLowerCase().includes(lowercaseQuery)
      );
    }

    setFilteredHistory(filtered);
  };

  // Handle search
  const handleSearch = (query: string) => {
    setSearchQuery(query);
    applyFilters(panenHistory, filters, query);
  };

  // Handle filter change
  const updateFilter = (newFilters: Partial<FilterOptions>) => {
    const updatedFilters = { ...filters, ...newFilters };
    setFilters(updatedFilters);
    applyFilters(panenHistory, updatedFilters, searchQuery);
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
  const getStatusColor = (status: PanenStatus): string => {
    switch (status) {
      case 'PENDING': return '#ff9800';
      case 'APPROVED': return '#4caf50';
      case 'REJECTED': return '#f44336';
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

  // Retry sync for failed items
  const retrySyncItem = async (panenId: string) => {
    try {
      await panenService.retrySync(panenId);
      Alert.alert('Success', 'Data ditambahkan ke antrian sync.');
      loadHistoryData();
    } catch (error) {
      Alert.alert('Error', 'Gagal mencoba sync ulang.');
    }
  };

  // Get summary stats
  const getStats = () => {
    const total = filteredHistory.length;
    const pending = filteredHistory.filter(item => item.status === 'PENDING').length;
    const approved = filteredHistory.filter(item => item.status === 'APPROVED').length;
    const rejected = filteredHistory.filter(item => item.status === 'REJECTED').length;
    const totalJanjang = filteredHistory.reduce((sum, item) => sum + item.janjangPanen, 0);
    const totalTonase = filteredHistory.reduce((sum, item) => sum + item.tonasePanen, 0);

    return { total, pending, approved, rejected, totalJanjang, totalTonase };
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
            placeholder="Cari blok, grade, catatan..."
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
          {(filters.status || filters.syncStatus) && (
            <Button
              mode="text"
              onPress={() => {
                setFilters({
                  dateRange: filters.dateRange,
                });
                applyFilters(panenHistory, { dateRange: filters.dateRange }, searchQuery);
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

              {/* Status Filter */}
              <Text style={styles.filterSubtitle}>Status Approval</Text>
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
                  mode={filters.status === 'PENDING' ? 'flat' : 'outlined'}
                  selected={filters.status === 'PENDING'}
                  onPress={() => updateFilter({ status: 'PENDING' })}
                  style={styles.filterChip}
                >
                  Pending
                </Chip>
                <Chip
                  mode={filters.status === 'APPROVED' ? 'flat' : 'outlined'}
                  selected={filters.status === 'APPROVED'}
                  onPress={() => updateFilter({ status: 'APPROVED' })}
                  style={styles.filterChip}
                >
                  Approved
                </Chip>
                <Chip
                  mode={filters.status === 'REJECTED' ? 'flat' : 'outlined'}
                  selected={filters.status === 'REJECTED'}
                  onPress={() => updateFilter({ status: 'REJECTED' })}
                  style={styles.filterChip}
                >
                  Rejected
                </Chip>
              </View>

              {/* Sync Status Filter */}
              <Text style={styles.filterSubtitle}>Status Sync</Text>
              <View style={styles.chipContainer}>
                <Chip
                  mode={!filters.syncStatus ? 'flat' : 'outlined'}
                  selected={!filters.syncStatus}
                  onPress={() => updateFilter({ syncStatus: undefined })}
                  style={styles.filterChip}
                >
                  Semua
                </Chip>
                <Chip
                  mode={filters.syncStatus === 'PENDING' ? 'flat' : 'outlined'}
                  selected={filters.syncStatus === 'PENDING'}
                  onPress={() => updateFilter({ syncStatus: 'PENDING' })}
                  style={styles.filterChip}
                >
                  Pending
                </Chip>
                <Chip
                  mode={filters.syncStatus === 'SYNCED' ? 'flat' : 'outlined'}
                  selected={filters.syncStatus === 'SYNCED'}
                  onPress={() => updateFilter({ syncStatus: 'SYNCED' })}
                  style={styles.filterChip}
                >
                  Synced
                </Chip>
                <Chip
                  mode={filters.syncStatus === 'FAILED' ? 'flat' : 'outlined'}
                  selected={filters.syncStatus === 'FAILED'}
                  onPress={() => updateFilter({ syncStatus: 'FAILED' })}
                  style={styles.filterChip}
                >
                  Failed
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
                <Text style={styles.statNumber}>{stats.pending}</Text>
                <Text style={styles.statLabel}>Pending</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: '#4caf50' }]}>{stats.approved}</Text>
                <Text style={styles.statLabel}>Approved</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: '#f44336' }]}>{stats.rejected}</Text>
                <Text style={styles.statLabel}>Rejected</Text>
              </View>
            </View>
            <Divider style={styles.statsDivider} />
            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{stats.totalJanjang}</Text>
                <Text style={styles.statLabel}>Total Janjang</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{stats.totalTonase.toFixed(1)}</Text>
                <Text style={styles.statLabel}>Total Tonase</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* History List */}
        <Card style={styles.historyCard}>
          <Card.Content>
            <Title style={styles.historyTitle}>Riwayat Panen</Title>
            {filteredHistory.length === 0 ? (
              <Text style={styles.emptyText}>Tidak ada data panen ditemukan</Text>
            ) : (
              filteredHistory.map((panen, index) => {
                const syncInfo = getSyncStatusInfo(panen.syncStatus);
                return (
                  <View key={panen.id}>
                    <List.Item
                      title={`${panen.janjangPanen} janjang, ${panen.tonasePanen} ton`}
                      description={`Blok: ${panen.blokId} • Grade: ${panen.kualitasGrade} • ${new Date(panen.tanggalPanen).toLocaleDateString('id-ID')}`}
                      left={() => (
                        <View style={styles.listIconContainer}>
                          <Icon name="agriculture" size={24} color={theme.colors.primary} />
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
                                { backgroundColor: getStatusColor(panen.status) + '20' }
                              ]}
                            >
                              {panen.status}
                            </Chip>
                            <TouchableOpacity
                              style={styles.syncIconContainer}
                              onPress={() => {
                                if (panen.syncStatus === 'FAILED') {
                                  retrySyncItem(panen.id);
                                } else {
                                  Alert.alert(
                                    'Status Sync',
                                    syncInfo.text + '\n\n' + 
                                    `Dibuat: ${new Date(panen.createdAt).toLocaleString('id-ID')}`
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
                          </View>
                          {panen.bjrRatio && (
                            <Text style={styles.bjrText}>
                              BJR: {panen.bjrRatio.toFixed(3)}
                            </Text>
                          )}
                        </View>
                      )}
                      onPress={() => {
                        Alert.alert(
                          'Detail Panen',
                          `Tanggal: ${new Date(panen.tanggalPanen).toLocaleDateString('id-ID')}\n` +
                          `Blok: ${panen.blokId}\n` +
                          `Janjang: ${panen.janjangPanen}\n` +
                          `Tonase: ${panen.tonasePanen} ton\n` +
                          `Grade: ${panen.kualitasGrade}\n` +
                          `BJR: ${panen.bjrRatio?.toFixed(3) || 'N/A'}\n` +
                          `Status: ${panen.status}\n` +
                          `Sync: ${syncInfo.text}\n` +
                          (panen.catatanTambahan ? `\nCatatan: ${panen.catatanTambahan}` : ''),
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

      {/* FAB for new input */}
      <FAB
        style={styles.fab}
        icon="add"
        onPress={() => navigation.navigate('InputPanen')}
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
    fontSize: 24,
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
    gap: 8,
  },
  statusChip: {
    height: 24,
  },
  syncIconContainer: {
    padding: 4,
  },
  bjrText: {
    fontSize: 10,
    color: '#666',
    marginTop: 4,
  },
  bottomSpacing: {
    height: 80,
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
    backgroundColor: '#2e7d32',
  },
});