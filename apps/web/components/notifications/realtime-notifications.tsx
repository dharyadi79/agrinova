'use client';

import React, { useEffect, useState } from 'react';
import { useHarvestSubscriptions } from '@/hooks/use-graphql-subscriptions';
import { useAuth } from '@/hooks/use-auth';
import { HarvestRecord } from '@/lib/apollo/queries/harvest';
import { useNotifications } from '@/lib/notifications/notification-provider';

// Simple WebSocket status hook - provides default connection status
function useWebSocketStatus() {
  const [isConnected] = useState(true);
  const [connectionError] = useState<string | null>(null);
  const [reconnectAttempts] = useState(0);

  return { isConnected, connectionError, reconnectAttempts };
}

interface RealtimeNotificationsProps {
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'top-center' | 'bottom-center';
  theme?: 'light' | 'dark' | 'system';
}

/**
 * Real-time notification system that listens to GraphQL subscriptions
 * and displays role-based notifications for all supported roles.
 */
export function RealtimeNotifications({
  position = 'top-right',
  theme = 'system',
}: RealtimeNotificationsProps) {
  void position;
  void theme;

  const { user, isAuthenticated } = useAuth();
  const { showInfo, showSuccess, showWarning, showError } = useNotifications();
  const { isConnected, connectionError, reconnectAttempts } = useWebSocketStatus();

  const rolesAllowedHarvestSubscriptions = new Set([
    'MANDOR',
    'ASISTEN',
    'MANAGER',
    'AREA_MANAGER',
    'COMPANY_ADMIN',
    'SUPER_ADMIN',
  ]);

  const shouldEnableSubscriptions =
    isAuthenticated &&
    !!user &&
    !!user.role &&
    rolesAllowedHarvestSubscriptions.has(user.role);

  const getHarvestValue = (record: HarvestRecord) => record.beratTbs * 2500;

  useHarvestSubscriptions(shouldEnableSubscriptions ? {
    onCreated: (record: HarvestRecord) => {
      if (!user?.role) return;

      const baseMessage = `${record.mandor.name} submit panen ${record.block.name} (${record.beratTbs} kg)`;

      switch (user.role) {
        case 'SUPER_ADMIN':
          if (record.beratTbs > 2500) {
            showWarning('Monitoring Sistem Panen', `${baseMessage}. Volume sangat tinggi, perlu pemantauan lintas perusahaan.`);
          } else {
            showInfo('Update Sistem Panen', `${baseMessage}.`);
          }
          break;

        case 'COMPANY_ADMIN':
          if (record.beratTbs > 1500) {
            showWarning('Alert Produksi Perusahaan', `${baseMessage}. Volume besar terdeteksi.`);
          } else {
            showInfo('Update Produksi Perusahaan', `${baseMessage}.`);
          }
          break;

        case 'AREA_MANAGER':
          if (record.beratTbs > 2000) {
            showWarning('Alert Produksi Area', `${baseMessage}. Perlu oversight area.`);
          } else {
            showInfo('Update Produksi Area', `${baseMessage}.`);
          }
          break;

        case 'MANAGER':
          if (record.beratTbs > 1000) {
            showWarning('Panen Volume Tinggi', `${baseMessage}.`);
          } else {
            showInfo('Update Produksi Estate', `${baseMessage}.`);
          }
          break;

        case 'ASISTEN':
          showWarning('Persetujuan Panen Diperlukan', `${baseMessage}. Mohon review approval.`);
          break;

        case 'MANDOR':
          if (record.mandorId === user.id) {
            showSuccess('Panen Berhasil Dikirim', `Data ${record.block.name} (${record.beratTbs} kg) menunggu persetujuan.`);
          } else {
            showInfo('Update Panen Tim', `${baseMessage}.`);
          }
          break;

        case 'TIMBANGAN':
          showInfo('Antrean Timbangan', `${baseMessage}. Siapkan proses timbang.`);
          break;

        case 'GRADING':
          showInfo('Persiapan Grading', `${baseMessage}. Siapkan quality check.`);
          break;
      }
    },

    onApproved: (record: HarvestRecord) => {
      if (!user?.role) return;

      const harvestValue = getHarvestValue(record);
      const amountText = `Rp ${harvestValue.toLocaleString('id-ID')}`;
      const baseMessage = `Panen ${record.block.name} (${record.beratTbs} kg, ${amountText}) disetujui.`;

      switch (user.role) {
        case 'SUPER_ADMIN':
          if (harvestValue >= 10000000) {
            showWarning('High Value Approval', baseMessage);
          } else {
            showInfo('Approval Tercatat', baseMessage);
          }
          break;

        case 'COMPANY_ADMIN':
          showInfo('Approval Produksi', baseMessage);
          break;

        case 'AREA_MANAGER':
          showInfo('Approval Estate', baseMessage);
          break;

        case 'MANAGER':
          if (harvestValue >= 5000000) {
            showWarning('Approval Nilai Tinggi', baseMessage);
          } else {
            showSuccess('Approval Panen', baseMessage);
          }
          break;

        case 'ASISTEN':
          showSuccess('Approval Berhasil', baseMessage);
          break;

        case 'MANDOR':
          if (record.mandorId === user.id) {
            showSuccess('Panen Disetujui', `Data Anda untuk ${record.block.name} telah disetujui.`);
          } else {
            showInfo('Update Panen Tim', baseMessage);
          }
          break;

        case 'TIMBANGAN':
          showSuccess('Siap Proses Timbang', baseMessage);
          break;

        case 'GRADING':
          showInfo('Siap Proses Grading', baseMessage);
          break;
      }
    },

    onRejected: (record: HarvestRecord) => {
      if (!user?.role) return;

      const reason = record.rejectedReason || 'Alasan tidak tersedia';
      const baseMessage = `Panen ${record.block.name} (${record.beratTbs} kg) ditolak. Alasan: ${reason}`;

      switch (user.role) {
        case 'SUPER_ADMIN':
        case 'COMPANY_ADMIN':
        case 'AREA_MANAGER':
        case 'MANAGER':
          showWarning('Reject Panen', baseMessage);
          break;

        case 'ASISTEN':
          showWarning('Data Ditolak', baseMessage);
          break;

        case 'MANDOR':
          if (record.mandorId === user.id) {
            showError('Panen Ditolak', `Data Anda untuk ${record.block.name} ditolak. ${reason}`);
          } else {
            showWarning('Update Panen Tim', baseMessage);
          }
          break;

        case 'TIMBANGAN':
        case 'GRADING':
          showWarning('Update QC Panen', baseMessage);
          break;
      }
    },
  } : {});

  useEffect(() => {
    if (shouldEnableSubscriptions && connectionError && reconnectAttempts > 0) {
      showError(
        'Real-time Connection Lost',
        `Unable to connect to real-time notifications. Reconnect attempts: ${reconnectAttempts}. Check your connection.`
      );
    }
  }, [shouldEnableSubscriptions, connectionError, reconnectAttempts, showError]);

  useEffect(() => {
    if (shouldEnableSubscriptions && isConnected && reconnectAttempts > 0) {
      showSuccess(
        'Real-time Connection Restored',
        'Real-time notifications are now working properly.'
      );
    }
  }, [shouldEnableSubscriptions, isConnected, reconnectAttempts, showSuccess]);

  return null;
}

export default RealtimeNotifications;
