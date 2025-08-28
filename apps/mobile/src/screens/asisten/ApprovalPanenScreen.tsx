/**
 * Approval Panen Screen
 * Screen for Asisten to review and approve/reject harvest data
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Alert,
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
  Searchbar,
  Badge,
  FAB,
  useTheme,
  Modal,
  Portal,
  TextInput,
  HelperText,
} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { ApprovalService } from '../../domains/approval/usecases/ApprovalService';
import { PanenService } from '../../domains/panen/usecases/PanenService';
import { ApprovalEntity, CreateApprovalRequest } from '../../domains/approval/entities/ApprovalEntity';
import { PanenEntity } from '../../domains/panen/entities/PanenEntity';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

const rejectionSchema = z.object({
  reason: z.string().min(10, 'Alasan penolakan minimal 10 karakter'),
  category: z.enum(['DATA_TIDAK_AKURAT', 'KUALITAS_BURUK', 'DOKUMENTASI_KURANG', 'LAINNYA']),
  additionalNotes: z.string().optional(),
});

type RejectionFormData = z.infer<typeof rejectionSchema>;

interface ApprovalPanenScreenProps extends ScreenProps<'ApprovalPanen'> {}

export const ApprovalPanenScreen: React.FC<ApprovalPanenScreenProps> = ({ navigation }) => {
  const theme = useTheme();
  const { user } = useAuthStore();
  const { isSyncing, networkStatus } = useSyncStore();

  const [pendingApprovals, setPendingApprovals] = useState<ApprovalEntity[]>([]);
  const [panenDetails, setPanenDetails] = useState<{ [key: string]: PanenEntity }>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredApprovals, setFilteredApprovals] = useState<ApprovalEntity[]>([]);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalEntity | null>(null);
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Services
  const approvalService = new ApprovalService(/* dependencies */);
  const panenService = new PanenService(/* dependencies */);

  // Form for rejection
  const {
    control,
    handleSubmit,
    reset: resetForm,
    formState: { errors, isValid },
  } = useForm<RejectionFormData>({
    resolver: zodResolver(rejectionSchema),
    defaultValues: {
      reason: '',
      category: 'LAINNYA',
      additionalNotes: '',
    },
  });

  const loadPendingApprovals = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      // Get pending approvals for current user
      const approvals = await approvalService.getPendingApprovalsForUser(user?.id || '', {
        sortBy: 'requestedAt',
        sortOrder: 'ASC',
        limit: 50,
      });

      setPendingApprovals(approvals);

      // Load panen details for each approval
      const panenDetailsMap: { [key: string]: PanenEntity } = {};
      for (const approval of approvals) {
        if (approval.entityType === 'PANEN') {
          try {
            const panenDetail = await panenService.getPanenById(approval.entityId);
            if (panenDetail) {
              panenDetailsMap[approval.entityId] = panenDetail;
            }
          } catch (error) {
            console.warn(`Failed to load panen detail for ${approval.entityId}:`, error);
          }
        }
      }

      setPanenDetails(panenDetailsMap);
      applySearch(approvals, searchQuery);
    } catch (error) {
      console.error('Failed to load pending approvals:', error);
      Alert.alert('Error', 'Gagal memuat data approval. Silakan coba lagi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadPendingApprovals();
    }, [])
  );

  // Apply search filter
  const applySearch = (data: ApprovalEntity[], query: string) => {
    if (!query) {
      setFilteredApprovals(data);
      return;
    }

    const lowercaseQuery = query.toLowerCase();
    const filtered = data.filter(approval => {
      const panenDetail = panenDetails[approval.entityId];
      return (
        approval.entityId.toLowerCase().includes(lowercaseQuery) ||
        approval.requestedBy.toLowerCase().includes(lowercaseQuery) ||
        panenDetail?.blokId.toLowerCase().includes(lowercaseQuery) ||
        panenDetail?.kualitasGrade.toLowerCase().includes(lowercaseQuery)
      );
    });

    setFilteredApprovals(filtered);
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    applySearch(pendingApprovals, query);
  };

  const handleApprove = async (approval: ApprovalEntity) => {
    try {
      setActionLoading(approval.id);
      
      Alert.alert(
        'Konfirmasi Approval',
        `Approve data panen dari ${approval.requestedBy}?\n\nData akan disetujui dan masuk ke laporan resmi.`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Approve',
            style: 'default',
            onPress: async () => {
              try {
                await approvalService.approveRequest(approval.id, user?.id || '');
                Alert.alert('Success', 'Data panen berhasil diapprove.');
                loadPendingApprovals();
              } catch (error) {
                Alert.alert('Error', 'Gagal approve data panen.');
              }
            }
          }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Gagal memproses approval.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = (approval: ApprovalEntity) => {
    setSelectedApproval(approval);
    setShowRejectionModal(true);
  };

  const submitRejection = async (data: RejectionFormData) => {
    if (!selectedApproval) return;

    try {
      setActionLoading(selectedApproval.id);

      await approvalService.rejectRequest(
        selectedApproval.id,
        user?.id || '',
        data.reason,
        {
          category: data.category,
          additionalNotes: data.additionalNotes,
        }
      );

      Alert.alert('Success', 'Data panen berhasil ditolak.');
      setShowRejectionModal(false);
      setSelectedApproval(null);
      resetForm();
      loadPendingApprovals();
    } catch (error) {
      Alert.alert('Error', 'Gagal menolak data panen.');
    } finally {
      setActionLoading(null);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT': return '#f44336';
      case 'HIGH': return '#ff9800';
      case 'MEDIUM': return '#2196f3';
      case 'LOW': return '#4caf50';
      default: return '#757575';
    }
  };

  const getTimeDifference = (requestedAt: string) => {
    const now = new Date();
    const requested = new Date(requestedAt);
    const diffMs = now.getTime() - requested.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) {
      return `${diffDays} hari lalu`;
    } else if (diffHours > 0) {
      return `${diffHours} jam lalu`;
    } else {
      return 'Baru saja';
    }
  };

  const isOverdue = (requestedAt: string, deadline?: string) => {
    if (!deadline) return false;
    return new Date() > new Date(deadline);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Loading approvals...</Text>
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
            onRefresh={() => loadPendingApprovals(true)}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Header Stats */}
        <Card style={styles.headerCard}>
          <Card.Content>
            <View style={styles.headerContent}>
              <View>
                <Title>Approval Queue</Title>
                <Text style={styles.subtitle}>
                  {filteredApprovals.length} pending approval(s)
                </Text>
              </View>
              <Icon name="assignment-turned-in" size={32} color={theme.colors.primary} />
            </View>
            
            {/* Quick stats */}
            <View style={styles.quickStats}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{filteredApprovals.length}</Text>
                <Text style={styles.statLabel}>Total</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: '#f44336' }]}>
                  {filteredApprovals.filter(a => isOverdue(a.requestedAt, a.deadline)).length}
                </Text>
                <Text style={styles.statLabel}>Overdue</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: '#ff9800' }]}>
                  {filteredApprovals.filter(a => a.priority === 'URGENT' || a.priority === 'HIGH').length}
                </Text>
                <Text style={styles.statLabel}>Priority</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Search */}
        <View style={styles.searchContainer}>
          <Searchbar
            placeholder="Cari mandor, blok, ID..."
            onChangeText={handleSearch}
            value={searchQuery}
            style={styles.searchBar}
          />
        </View>

        {/* Approval List */}
        <Card style={styles.listCard}>
          <Card.Content>
            {filteredApprovals.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Icon name="check-circle-outline" size={64} color="#ccc" />
                <Text style={styles.emptyTitle}>Semua approval selesai!</Text>
                <Text style={styles.emptySubtitle}>
                  Tidak ada data panen yang menunggu approval
                </Text>
              </View>
            ) : (
              filteredApprovals.map((approval, index) => {
                const panenDetail = panenDetails[approval.entityId];
                const overdue = isOverdue(approval.requestedAt, approval.deadline);
                
                return (
                  <View key={approval.id}>
                    <Card style={[
                      styles.approvalCard,
                      overdue && styles.overdueCard
                    ]}>
                      <Card.Content>
                        <View style={styles.approvalHeader}>
                          <View style={styles.approvalInfo}>
                            <Text style={styles.approvalTitle}>
                              Panen {panenDetail?.blokId || 'Unknown Block'}
                            </Text>
                            <Text style={styles.approvalSubtitle}>
                              Mandor: {approval.requestedBy}
                            </Text>
                            <Text style={styles.approvalTime}>
                              {getTimeDifference(approval.requestedAt)}
                            </Text>
                          </View>
                          
                          <View style={styles.approvalBadges}>
                            <Chip
                              mode="outlined"
                              compact
                              textStyle={{ fontSize: 10 }}
                              style={[
                                styles.priorityChip,
                                { backgroundColor: getPriorityColor(approval.priority) + '20' }
                              ]}
                            >
                              {approval.priority}
                            </Chip>
                            {overdue && (
                              <Badge style={styles.overdueBadge}>OVERDUE</Badge>
                            )}
                          </View>
                        </View>

                        {panenDetail && (
                          <View style={styles.panenDetails}>
                            <Divider style={styles.divider} />
                            <View style={styles.detailRow}>
                              <View style={styles.detailItem}>
                                <Icon name="agriculture" size={16} color="#666" />
                                <Text style={styles.detailText}>
                                  {panenDetail.janjangPanen} janjang
                                </Text>
                              </View>
                              <View style={styles.detailItem}>
                                <Icon name="scale" size={16} color="#666" />
                                <Text style={styles.detailText}>
                                  {panenDetail.tonasePanen} ton
                                </Text>
                              </View>
                              <View style={styles.detailItem}>
                                <Icon name="grade" size={16} color="#666" />
                                <Text style={styles.detailText}>
                                  Grade {panenDetail.kualitasGrade}
                                </Text>
                              </View>
                            </View>
                            
                            {panenDetail.bjrRatio && (
                              <View style={styles.bjrContainer}>
                                <Text style={styles.bjrLabel}>BJR: </Text>
                                <Text style={[
                                  styles.bjrValue,
                                  { color: panenDetail.bjrRatio > 0.5 ? '#f44336' : '#4caf50' }
                                ]}>
                                  {panenDetail.bjrRatio.toFixed(3)}
                                </Text>
                                {panenDetail.bjrRatio > 0.5 && (
                                  <Text style={styles.bjrWarning}> (Tinggi)</Text>
                                )}
                              </View>
                            )}

                            {panenDetail.catatanTambahan && (
                              <Text style={styles.additionalNotes}>
                                Catatan: {panenDetail.catatanTambahan}
                              </Text>
                            )}
                          </View>
                        )}

                        <View style={styles.actionContainer}>
                          <Button
                            mode="outlined"
                            icon="close"
                            onPress={() => handleReject(approval)}
                            style={[styles.actionButton, styles.rejectButton]}
                            disabled={!!actionLoading}
                            loading={actionLoading === approval.id}
                          >
                            Tolak
                          </Button>
                          <Button
                            mode="contained"
                            icon="check"
                            onPress={() => handleApprove(approval)}
                            style={[styles.actionButton, styles.approveButton]}
                            disabled={!!actionLoading}
                            loading={actionLoading === approval.id}
                          >
                            Approve
                          </Button>
                        </View>
                      </Card.Content>
                    </Card>
                    {index < filteredApprovals.length - 1 && <View style={styles.cardSpacing} />}
                  </View>
                );
              })
            )}
          </Card.Content>
        </Card>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Rejection Modal */}
      <Portal>
        <Modal
          visible={showRejectionModal}
          onDismiss={() => {
            setShowRejectionModal(false);
            setSelectedApproval(null);
            resetForm();
          }}
          contentContainerStyle={styles.modalContainer}
        >
          <Card>
            <Card.Content>
              <Title style={styles.modalTitle}>Tolak Approval</Title>
              <Text style={styles.modalSubtitle}>
                Berikan alasan penolakan untuk data panen dari {selectedApproval?.requestedBy}
              </Text>

              {/* Rejection Category */}
              <Controller
                control={control}
                name="category"
                render={({ field: { onChange, value } }) => (
                  <View style={styles.categoryContainer}>
                    <Text style={styles.fieldLabel}>Kategori Penolakan</Text>
                    <View style={styles.categoryChips}>
                      {[
                        { value: 'DATA_TIDAK_AKURAT', label: 'Data Tidak Akurat' },
                        { value: 'KUALITAS_BURUK', label: 'Kualitas Buruk' },
                        { value: 'DOKUMENTASI_KURANG', label: 'Dokumentasi Kurang' },
                        { value: 'LAINNYA', label: 'Lainnya' },
                      ].map((option) => (
                        <Chip
                          key={option.value}
                          mode={value === option.value ? 'flat' : 'outlined'}
                          selected={value === option.value}
                          onPress={() => onChange(option.value)}
                          style={styles.categoryChip}
                        >
                          {option.label}
                        </Chip>
                      ))}
                    </View>
                  </View>
                )}
              />

              {/* Rejection Reason */}
              <Controller
                control={control}
                name="reason"
                render={({ field: { onChange, value } }) => (
                  <View style={styles.fieldContainer}>
                    <TextInput
                      label="Alasan Penolakan *"
                      value={value}
                      onChangeText={onChange}
                      mode="outlined"
                      multiline
                      numberOfLines={4}
                      placeholder="Jelaskan alasan penolakan secara detail..."
                      error={!!errors.reason}
                    />
                    {errors.reason && (
                      <HelperText type="error">{errors.reason.message}</HelperText>
                    )}
                  </View>
                )}
              />

              {/* Additional Notes */}
              <Controller
                control={control}
                name="additionalNotes"
                render={({ field: { onChange, value } }) => (
                  <View style={styles.fieldContainer}>
                    <TextInput
                      label="Catatan Tambahan"
                      value={value}
                      onChangeText={onChange}
                      mode="outlined"
                      multiline
                      numberOfLines={2}
                      placeholder="Saran perbaikan atau catatan tambahan..."
                    />
                  </View>
                )}
              />

              <View style={styles.modalActions}>
                <Button
                  mode="outlined"
                  onPress={() => {
                    setShowRejectionModal(false);
                    setSelectedApproval(null);
                    resetForm();
                  }}
                  style={styles.modalCancelButton}
                  disabled={!!actionLoading}
                >
                  Batal
                </Button>
                <Button
                  mode="contained"
                  onPress={handleSubmit(submitRejection)}
                  disabled={!isValid || !!actionLoading}
                  loading={!!actionLoading}
                  style={styles.modalSubmitButton}
                >
                  Tolak Data
                </Button>
              </View>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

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
  },
  subtitle: {
    color: '#666',
    fontSize: 14,
    marginTop: 4,
  },
  quickStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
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
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  searchBar: {
    elevation: 2,
  },
  listCard: {
    margin: 16,
    marginTop: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  approvalCard: {
    marginVertical: 4,
    elevation: 2,
  },
  overdueCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  approvalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  approvalInfo: {
    flex: 1,
  },
  approvalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  approvalSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  approvalTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  approvalBadges: {
    alignItems: 'flex-end',
    gap: 4,
  },
  priorityChip: {
    height: 24,
  },
  overdueBadge: {
    backgroundColor: '#f44336',
    color: 'white',
  },
  panenDetails: {
    marginTop: 12,
  },
  divider: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: 12,
    color: '#666',
  },
  bjrContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  bjrLabel: {
    fontSize: 12,
    color: '#666',
  },
  bjrValue: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  bjrWarning: {
    fontSize: 12,
    color: '#f44336',
  },
  additionalNotes: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  actionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  rejectButton: {
    borderColor: '#f44336',
  },
  approveButton: {
    backgroundColor: '#4caf50',
  },
  cardSpacing: {
    height: 8,
  },
  bottomSpacing: {
    height: 20,
  },
  modalContainer: {
    margin: 20,
    backgroundColor: 'white',
    borderRadius: 8,
  },
  modalTitle: {
    fontSize: 18,
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  categoryContainer: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    color: '#333',
  },
  categoryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    marginRight: 4,
    marginBottom: 4,
  },
  fieldContainer: {
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 16,
  },
  modalCancelButton: {
    flex: 1,
  },
  modalSubmitButton: {
    flex: 1,
    backgroundColor: '#f44336',
  },
});