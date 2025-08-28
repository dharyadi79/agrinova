import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import {
  Card,
  Title,
  Text,
  Button,
  FAB,
  Chip,
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';

interface StatCard {
  title: string;
  value: string;
  icon: string;
  color: string;
}

export const MandorHomeScreen = ({ navigation }: any) => {
  const { user } = useAuthStore();
  const { isSyncing, networkStatus, lastSyncTime, startSync } = useSyncStore();
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<StatCard[]>([
    { title: 'Panen Hari Ini', value: '0', icon: 'agriculture', color: '#4caf50' },
    { title: 'Total TBS', value: '0', icon: 'eco', color: '#ff9800' },
    { title: 'Tonase', value: '0 Ton', icon: 'scale', color: '#2196f3' },
    { title: 'Pending Approval', value: '0', icon: 'pending', color: '#f44336' },
  ]);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    // TODO: Load actual data from local database
    // This would query SQLite for today's panen data
    setStats([
      { title: 'Panen Hari Ini', value: '5', icon: 'agriculture', color: '#4caf50' },
      { title: 'Total TBS', value: '150', icon: 'eco', color: '#ff9800' },
      { title: 'Tonase', value: '2.5 Ton', icon: 'scale', color: '#2196f3' },
      { title: 'Pending Approval', value: '2', icon: 'pending', color: '#f44336' },
    ]);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await startSync();
      await loadDashboardData();
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const getNetworkStatusColor = () => {
    if (networkStatus.isConnected && networkStatus.isInternetReachable) {
      return '#4caf50';
    }
    return '#f44336';
  };

  const getNetworkStatusText = () => {
    if (networkStatus.isConnected && networkStatus.isInternetReachable) {
      return 'Online';
    }
    return 'Offline';
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <Card style={styles.headerCard}>
          <Card.Content>
            <View style={styles.headerContent}>
              <View>
                <Title>Selamat Datang, {user?.name}</Title>
                <Text style={styles.subtitle}>Mandor - {user?.estateId}</Text>
              </View>
              <Button
                icon="notifications"
                mode="outlined"
                onPress={() => navigation.navigate('Notification')}
              >
                Notif
              </Button>
            </View>
          </Card.Content>
        </Card>

        {/* Status Cards */}
        <View style={styles.statusContainer}>
          <Chip
            icon="wifi"
            style={[styles.statusChip, { backgroundColor: getNetworkStatusColor() }]}
            textStyle={{ color: 'white' }}
          >
            {getNetworkStatusText()}
          </Chip>
          {isSyncing && (
            <Chip
              icon="sync"
              style={[styles.statusChip, { backgroundColor: '#ff9800' }]}
              textStyle={{ color: 'white' }}
            >
              Syncing...
            </Chip>
          )}
        </View>

        {/* Statistics */}
        <View style={styles.statsContainer}>
          {stats.map((stat, index) => (
            <Card key={index} style={styles.statCard}>
              <Card.Content style={styles.statContent}>
                <View style={[styles.statIcon, { backgroundColor: stat.color }]}>
                  <Icon name={stat.icon} size={24} color="white" />
                </View>
                <View style={styles.statText}>
                  <Text style={styles.statValue}>{stat.value}</Text>
                  <Text style={styles.statTitle}>{stat.title}</Text>
                </View>
              </Card.Content>
            </Card>
          ))}
        </View>

        {/* Quick Actions */}
        <Card style={styles.actionCard}>
          <Card.Content>
            <Title style={styles.sectionTitle}>Aksi Cepat</Title>
            <View style={styles.actionButtons}>
              <Button
                mode="contained"
                icon="add"
                style={styles.actionButton}
                onPress={() => navigation.navigate('InputPanen')}
              >
                Input Panen
              </Button>
              <Button
                mode="outlined"
                icon="history"
                style={styles.actionButton}
                onPress={() => navigation.navigate('HistoryTab')}
              >
                Lihat Riwayat
              </Button>
            </View>
          </Card.Content>
        </Card>

        {/* Sync Info */}
        {lastSyncTime && (
          <Card style={styles.syncCard}>
            <Card.Content>
              <Text style={styles.syncText}>
                Terakhir sync: {new Date(lastSyncTime).toLocaleString('id-ID')}
              </Text>
            </Card.Content>
          </Card>
        )}
      </ScrollView>

      <FAB
        style={styles.fab}
        icon="add"
        onPress={() => navigation.navigate('InputPanen')}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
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
    alignItems: 'center',
  },
  subtitle: {
    color: '#666',
    fontSize: 14,
  },
  statusContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  statusChip: {
    marginRight: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    paddingTop: 8,
  },
  statCard: {
    width: '48%',
    margin: '1%',
    marginBottom: 16,
  },
  statContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statText: {
    flex: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  statTitle: {
    fontSize: 12,
    color: '#666',
  },
  actionCard: {
    margin: 16,
    marginTop: 0,
  },
  sectionTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    flex: 1,
    marginHorizontal: 4,
  },
  syncCard: {
    margin: 16,
    marginTop: 0,
  },
  syncText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
    backgroundColor: '#2e7d32',
  },
});