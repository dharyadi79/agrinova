/**
 * Asisten Home Screen
 * Main dashboard for field assistants managing approval workflows
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  Surface,
  Text,
  Card,
  Button,
  Chip,
  Badge,
  useTheme,
  Title,
  Paragraph,
  Divider,
  List,
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';

import { ApprovalService } from '../../domains/approval/usecases/ApprovalService';
import { PanenService } from '../../domains/panen/usecases/PanenService';
import { GateCheckService } from '../../domains/gatecheck/usecases/GateCheckService';
import { ApprovalEntity, ApprovalSummary } from '../../domains/approval/entities/ApprovalEntity';
import { PanenEntity } from '../../domains/panen/entities/PanenEntity';
import { GateCheckEntity } from '../../domains/gatecheck/entities/GateCheckEntity';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

interface AsistenHomeScreenProps extends ScreenProps<'AsistenHome'> {}

export const AsistenHomeScreen: React.FC<AsistenHomeScreenProps> = ({ navigation }) => {
  const theme = useTheme();

  // State management
  const [approvalSummary, setApprovalSummary] = useState<ApprovalSummary | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<ApprovalEntity[]>([]);
  const [overdueApprovals, setOverdueApprovals] = useState<ApprovalEntity[]>([]);
  const [recentPanen, setRecentPanen] = useState<PanenEntity[]>([]);
  const [flaggedGateChecks, setFlaggedGateChecks] = useState<GateCheckEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Services - would be injected via DI
  const approvalService = new ApprovalService(/* dependencies */);
  const panenService = new PanenService(/* dependencies */);
  const gateCheckService = new GateCheckService(/* dependencies */);

  // Load dashboard data
  const loadDashboardData = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      const currentUserId = 'current_user_id'; // Would get from auth context

      // Load approval summary
      const summary = await approvalService.getApprovalMetrics();
      setApprovalSummary(summary.byApprover.find(a => a.approverId === currentUserId)?.summary || null);

      // Load pending approvals
      const pending = await approvalService.getPendingApprovalsForUser(currentUserId, {
        limit: 10,
        sortBy: 'requestedAt',
        sortOrder: 'ASC'
      });
      setPendingApprovals(pending);

      // Load overdue approvals
      const overdue = await approvalService.getPendingApprovalsForUser(currentUserId, {
        isOverdue: true,
        sortBy: 'deadline',
        sortOrder: 'ASC'
      });
      setOverdueApprovals(overdue);

      // Load recent panen for monitoring
      const recent = await panenService.getPanenByStatus('APPROVED', {
        limit: 5,
        sortBy: 'approvedAt',
        sortOrder: 'DESC'
      });
      setRecentPanen(recent);

      // Load flagged gate checks (data mismatches)
      const flagged = await gateCheckService.getDiscrepancies({
        limit: 5,
        sortBy: 'createdAt',
        sortOrder: 'DESC'
      });
      setFlaggedGateChecks(flagged);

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

  // Handle approval action
  const handleQuickApproval = async (approvalId: string, action: 'APPROVE' | 'REJECT') => {
    try {
      if (action === 'APPROVE') {
        await approvalService.approveRequest(approvalId, 'current_user_id');
        Alert.alert('Success', 'Approval completed successfully.');
      } else {
        // For rejection, we'd typically show a reason input dialog
        Alert.prompt(
          'Rejection Reason',
          'Please provide a reason for rejection:',
          async (reason) => {
            if (reason) {
              await approvalService.rejectRequest(approvalId, 'current_user_id', reason);
              Alert.alert('Success', 'Rejection recorded successfully.');
            }
          },
          'plain-text'
        );
        return;
      }
      loadDashboardData();
    } catch (error) {
      Alert.alert('Error', `Failed to ${action.toLowerCase()} request.`);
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
              <Title style={styles.headerTitle}>Approval Dashboard</Title>
              <Text style={styles.headerSubtitle}>
                Review and manage harvest approvals
              </Text>
            </View>
            <Icon name="assignment" size={48} color="white" />
          </View>
        </Surface>

        {/* Quick Stats */}
        <View style={styles.statsContainer}>
          <Card style={styles.statCard}>
            <Card.Content style={styles.statContent}>
              <Icon name="pending" size={32} color={theme.colors.accent} />
              <View style={styles.statText}>
                <Text style={styles.statNumber}>
                  {approvalSummary?.pendingRequests || 0}
                </Text>
                <Text style={styles.statLabel}>Pending</Text>
              </View>
            </Card.Content>
          </Card>

          <Card style={styles.statCard}>
            <Card.Content style={styles.statContent}>
              <Icon name="schedule" size={32} color={theme.colors.error} />
              <View style={styles.statText}>
                <Text style={[styles.statNumber, { color: theme.colors.error }]}>
                  {overdueApprovals.length}
                </Text>
                <Text style={styles.statLabel}>Overdue</Text>
              </View>
            </Card.Content>
          </Card>

          <Card style={styles.statCard}>
            <Card.Content style={styles.statContent}>
              <Icon name="check-circle" size={32} color={theme.colors.primary} />
              <View style={styles.statText}>
                <Text style={[styles.statNumber, { color: theme.colors.primary }]}>
                  {approvalSummary?.approvedRequests || 0}
                </Text>
                <Text style={styles.statLabel}>Approved</Text>
              </View>
            </Card.Content>
          </Card>
        </View>

        {/* Urgent Approvals */}
        {overdueApprovals.length > 0 && (
          <Card style={[styles.sectionCard, styles.urgentCard]}>
            <Card.Title
              title="Urgent Approvals"
              titleStyle={{ color: theme.colors.error }}
              subtitle={`${overdueApprovals.length} overdue approval(s)`}
              left={() => <Icon name="error" size={24} color={theme.colors.error} />}
            />
            <Card.Content>
              {overdueApprovals.slice(0, 3).map((approval) => (
                <View key={approval.id} style={styles.approvalItem}>
                  <View style={styles.approvalInfo}>
                    <Text style={styles.approvalTitle}>
                      {approval.entityType} - {approval.entityId.substring(0, 8)}...
                    </Text>
                    <Text style={styles.approvalSubtitle}>
                      Requested by: {approval.requestedBy}
                    </Text>
                    <Text style={[styles.approvalDeadline, { color: theme.colors.error }]}>
                      Overdue since: {approval.deadline ? new Date(approval.deadline).toLocaleDateString() : 'N/A'}
                    </Text>
                  </View>
                  <View style={styles.approvalActions}>
                    <Button
                      mode="contained"
                      compact
                      onPress={() => navigation.navigate('ApprovalDetail', { approvalId: approval.id })}
                      style={[styles.actionButton, { backgroundColor: theme.colors.primary }]}
                    >
                      Review
                    </Button>
                  </View>
                </View>
              ))}
            </Card.Content>
          </Card>
        )}

        {/* Pending Approvals */}
        <Card style={styles.sectionCard}>
          <Card.Title
            title="Pending Approvals"
            subtitle={`${pendingApprovals.length} request(s) waiting for review`}
            left={() => <Icon name="assignment" size={24} color={theme.colors.accent} />}
            right={() => (
              <Button onPress={() => navigation.navigate('ApprovalList')}>
                View All
              </Button>
            )}
          />
          <Card.Content>
            {pendingApprovals.length === 0 ? (
              <Paragraph style={styles.emptyText}>
                No pending approvals
              </Paragraph>
            ) : (
              pendingApprovals.slice(0, 5).map((approval) => (
                <View key={approval.id} style={styles.approvalItem}>
                  <View style={styles.approvalInfo}>
                    <Text style={styles.approvalTitle}>
                      {approval.entityType} Approval
                    </Text>
                    <Text style={styles.approvalSubtitle}>
                      Requested: {new Date(approval.requestedAt).toLocaleDateString()}
                    </Text>
                    {approval.deadline && (
                      <Text style={styles.approvalDeadline}>
                        Deadline: {new Date(approval.deadline).toLocaleDateString()}
                      </Text>
                    )}
                  </View>
                  <Chip
                    mode="outlined"
                    textStyle={styles.priorityChip}
                    style={[
                      styles.priorityChip,
                      {
                        backgroundColor: 
                          approval.priority === 'URGENT' ? theme.colors.error + '20' :
                          approval.priority === 'HIGH' ? '#FF9800' + '20' :
                          theme.colors.surface
                      }
                    ]}
                  >
                    {approval.priority}
                  </Chip>
                </View>
              ))
            )}
          </Card.Content>
        </Card>

        {/* Recent Approved Panen */}
        <Card style={styles.sectionCard}>
          <Card.Title
            title="Recently Approved"
            subtitle="Latest approved harvest data"
            left={() => <Icon name="check-circle" size={24} color={theme.colors.primary} />}
          />
          <Card.Content>
            {recentPanen.length === 0 ? (
              <Paragraph style={styles.emptyText}>
                No recent approvals
              </Paragraph>
            ) : (
              recentPanen.map((panen, index) => (
                <View key={panen.id}>
                  <List.Item
                    title={`${panen.janjangPanen} bunches, ${panen.tonasePanen} tons`}
                    description={`Block: ${panen.blokId} • Grade: ${panen.kualitasGrade} • ${new Date(panen.tanggalPanen).toLocaleDateString()}`}
                    left={() => <List.Icon icon="agriculture" color={theme.colors.primary} />}
                    right={() => (
                      <View style={styles.panenStats}>
                        <Text style={styles.panenGrade}>{panen.kualitasGrade}</Text>
                      </View>
                    )}
                    onPress={() => navigation.navigate('PanenDetail', { panenId: panen.id })}
                  />
                  {index < recentPanen.length - 1 && <Divider />}
                </View>
              ))
            )}
          </Card.Content>
        </Card>

        {/* Flagged Gate Checks */}
        {flaggedGateChecks.length > 0 && (
          <Card style={styles.sectionCard}>
            <Card.Title
              title="Gate Check Alerts"
              subtitle={`${flaggedGateChecks.length} discrepancy(ies) found`}
              left={() => <Icon name="warning" size={24} color="#FF9800" />}
            />
            <Card.Content>
              {flaggedGateChecks.map((gateCheck, index) => (
                <View key={gateCheck.id}>
                  <List.Item
                    title={`${gateCheck.nomorPolisi} - ${gateCheck.supirNama}`}
                    description={`DO: ${gateCheck.nomorDO} • Discrepancies: ${gateCheck.matchingDiscrepancies?.length || 0}`}
                    left={() => <List.Icon icon="local-shipping" color="#FF9800" />}
                    right={() => (
                      <Chip
                        mode="outlined"
                        compact
                        style={{ backgroundColor: '#FF9800' + '20' }}
                      >
                        Review
                      </Chip>
                    )}
                    onPress={() => navigation.navigate('GateCheckDetail', { gateCheckId: gateCheck.id })}
                  />
                  {index < flaggedGateChecks.length - 1 && <Divider />}
                </View>
              ))}
            </Card.Content>
          </Card>
        )}

        {/* Bottom spacing */}
        <View style={styles.bottomSpacing} />
      </ScrollView>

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
  statsContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    elevation: 2,
  },
  statContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  statText: {
    marginLeft: 12,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    opacity: 0.7,
  },
  sectionCard: {
    margin: 16,
    marginTop: 0,
    elevation: 2,
  },
  urgentCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#F44336',
  },
  emptyText: {
    textAlign: 'center',
    fontStyle: 'italic',
    opacity: 0.6,
    paddingVertical: 16,
  },
  approvalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  approvalInfo: {
    flex: 1,
  },
  approvalTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  approvalSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  approvalDeadline: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  approvalActions: {
    marginLeft: 16,
  },
  actionButton: {
    minWidth: 80,
  },
  priorityChip: {
    fontSize: 10,
  },
  panenStats: {
    alignItems: 'center',
  },
  panenGrade: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  bottomSpacing: {
    height: 20,
  },
});