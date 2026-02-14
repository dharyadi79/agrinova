'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  List,
  BarChart3,
  Bell,
  Leaf,
  Calendar,
  RefreshCw,
  Wand2,
  Package
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { MandorDashboardLayout } from '@/components/layouts/role-layouts/MandorDashboardLayout';
import { HarvestList } from './HarvestList';
import { HarvestStats } from './HarvestStats';
import { HarvestWizard } from './wizard/HarvestWizard';
import { useQuery, useSubscription } from '@apollo/client/react';
import {
  // GetHarvestStatisticsDocument,
  OnHarvestRecordCreatedDocument,
  OnHarvestRecordApprovedDocument,
  OnHarvestRecordRejectedDocument,
  type HarvestRecord,
  type OnHarvestRecordApprovedSubscription,
  type OnHarvestRecordRejectedSubscription
} from '@/gql/graphql';

// Utility function to sanitize block display text for MANDOR role
const sanitizeBlockDisplay = (text: string | null | undefined, userRole: string | undefined): string => {
  if (!text) return '';

  // For MANDOR role, remove any potential TPH references
  if (userRole === 'mandor') {
    return text
      .replace(/TPH[^\s]*/gi, '') // Remove any TPH followed by characters
      .replace(/\btph\b/gi, '')   // Remove standalone 'tph' words
      .replace(/tempat penumpukan hasil/gi, '') // Remove full TPH expansion
      .replace(/\s+/g, ' ')       // Clean up multiple spaces
      .trim();
  }

  return text;
};

type ViewMode = 'overview' | 'wizard' | 'list' | 'stats';

export function HarvestDashboard() {
  // HOOKS VIOLATION FIX: All hooks must be called at the top level unconditionally
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState<ViewMode>('overview');
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    message: string;
    type: 'success' | 'info' | 'warning';
    timestamp: Date;
  }>>([]);

  // Fetch harvest statistics with role-based access control
  // const { data: statsData, error: statsError, loading: statsLoading } = useQuery(GetHarvestStatisticsDocument, {
  //   fetchPolicy: 'cache-and-network',
  //   pollInterval: 30000, // Poll every 30 seconds
  // });
  const statsData: any = null;
  const statsError = null;
  const statsLoading = false;
  // Subscriptions for real-time updates
  useSubscription<OnHarvestRecordApprovedSubscription>(OnHarvestRecordApprovedDocument, {
    onData: ({ data }) => {
      const approvedRecord = data.data?.harvestRecordApproved;
      if (approvedRecord && approvedRecord.mandor?.id === user?.id) {
        const blockCode = sanitizeBlockDisplay(approvedRecord.block?.blockCode, user?.role) || 'Blok tidak diketahui';
        const notification = {
          id: Date.now().toString(),
          message: `Data panen Anda untuk blok ${blockCode} telah disetujui`,
          type: 'success' as const,
          timestamp: new Date(),
        };
        setNotifications(prev => [notification, ...prev.slice(0, 4)]);

        toast({
          title: "Data Panen Disetujui",
          description: `Blok ${blockCode} - ${approvedRecord.beratTbs.toFixed(2)} kg`,
        });
      }
    }
  });

  useSubscription<OnHarvestRecordRejectedSubscription>(OnHarvestRecordRejectedDocument, {
    onData: ({ data }) => {
      const rejectedRecord = data.data?.harvestRecordRejected;
      if (rejectedRecord && rejectedRecord.mandor?.id === user?.id) {
        const blockCode = sanitizeBlockDisplay(rejectedRecord.block?.blockCode, user?.role) || 'Blok tidak diketahui';
        const notification = {
          id: Date.now().toString(),
          message: `Data panen Anda untuk blok ${blockCode} ditolak: ${rejectedRecord.rejectedReason}`,
          type: 'warning' as const,
          timestamp: new Date(),
        };
        setNotifications(prev => [notification, ...prev.slice(0, 4)]);

        toast({
          title: "Data Panen Ditolak",
          description: rejectedRecord.rejectedReason || 'Alasan tidak diketahui',
          variant: "destructive",
        });
      }
    },
  });


  const handleWizardComplete = () => {
    toast({
      title: "Data Panen Tersimpan!",
      description: "Data panen berhasil disimpan dengan detail lengkap dan sedang menunggu approval dari Asisten",
    });
    setViewMode('list');
  };

  const handleWizardCancel = () => {
    setViewMode('overview');
  };

  const handleViewRecord = (record: any) => {
    // Could open a modal or navigate to detail page
    console.log('View record:', record);
  };

  const handleEditRecord = (record: any) => {
    // Could pre-populate form for editing
    console.log('Edit record:', record);
    setViewMode('wizard');
  };

  // Show loading while authentication is being checked
  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-pulse text-center">
          <div className="h-8 bg-gray-200 rounded w-64 mx-auto mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-48 mx-auto"></div>
        </div>
      </div>
    );
  }

  // Show authentication prompt if user is not authenticated
  if (!user) {
    return (
      <Card>
        <CardContent className="text-center py-12">
          <Leaf className="h-12 w-12 mx-auto mb-4 text-gray-400" />
          <h3 className="text-lg font-semibold mb-2">Authentication Required</h3>
          <p className="text-gray-600 mb-4">
            Anda harus login untuk mengakses dashboard panen.
          </p>
          <Button onClick={() => window.location.href = '/login'}>
            Login Sekarang
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Show error if harvest statistics query fails
  if (statsError) {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardContent className="text-center py-12">
          <div className="text-red-600 mb-4">
            <h3 className="text-lg font-semibold mb-2">Gagal Memuat Statistik Panen</h3>
            <p>Error: {statsError.message}</p>
          </div>
          <Button
            onClick={() => window.location.reload()}
            variant="outline"
            className="border-red-300 text-red-700 hover:bg-red-100"
          >
            Refresh Halaman
          </Button>
        </CardContent>
      </Card>
    );
  }

  const renderContent = () => {
    switch (viewMode) {
      case 'wizard':
        return (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <HarvestWizard
              onComplete={handleWizardComplete}
              onCancel={handleWizardCancel}
            />
          </motion.div>
        );


      case 'list':
        return (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <HarvestList
              onView={handleViewRecord}
              onEdit={handleEditRecord}
              showActions={user?.role === 'MANDOR'}
            />
          </motion.div>
        );

      case 'stats':
        return (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <HarvestStats />
            <HarvestList
              onView={handleViewRecord}
              showActions={false}
              defaultStatus="APPROVED"
            />
          </motion.div>
        );

      default:
        return (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {/* Quick Stats */}
            <HarvestStats />

            {/* Quick Actions Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Leaf className="h-5 w-5 text-green-600" />
                  Aksi Cepat Panen
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Button
                    onClick={() => setViewMode('wizard')}
                    className="h-20 bg-green-600 hover:bg-green-700"
                    size="lg"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <Wand2 className="h-6 w-6" />
                      <span className="text-center">Input Data<br />Panen</span>
                    </div>
                  </Button>

                  <Button
                    onClick={() => setViewMode('list')}
                    variant="outline"
                    className="h-20"
                    size="lg"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <List className="h-6 w-6" />
                      <span className="text-center">Lihat Data<br />Panen</span>
                    </div>
                  </Button>

                  <Button
                    onClick={() => setViewMode('stats')}
                    variant="outline"
                    className="h-20"
                    size="lg"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <BarChart3 className="h-6 w-6" />
                      <span className="text-center">Laporan &<br />Statistik</span>
                    </div>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Wizard Info */}
            <Card className="bg-gradient-to-r from-green-50 to-blue-50 border-green-200">
              <CardHeader>
                <CardTitle className="text-green-800">Input Data Panen Detail</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Wand2 className="h-5 w-5 text-green-600" />
                      <h4 className="font-semibold text-green-800">Panduan Langkah-demi-Langkah</h4>
                      <Badge className="bg-green-600">Enhanced</Badge>
                    </div>
                    <ul className="text-sm space-y-1 text-gray-700">
                      <li>• Pilih tanggal dan blok panen dengan BJR otomatis</li>
                      <li>• Pilih karyawan dengan validasi kehadiran</li>
                      <li>• Input per kategori TBS (7 kategori berbeda)</li>
                      <li>• Auto-kalkulasi berat berdasarkan BJR blok</li>
                      <li>• Summary lengkap untuk approval</li>
                    </ul>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Package className="h-5 w-5 text-blue-600" />
                      <h4 className="font-semibold text-blue-800">System Panen Terintegrasi</h4>
                      <Badge variant="outline" className="bg-blue-100 text-blue-700">Real-time</Badge>
                    </div>
                    <ul className="text-sm space-y-1 text-gray-700">
                      <li>• Kalkulasi otomatis berdasarkan BJR blok</li>
                      <li>• Validasi data per kategori TBS</li>
                      <li>• Monitoring real-time status approval</li>
                      <li>• Pencatatan hasil panen yang akurat</li>
                      <li>• Integrasi dengan sistem approval workflow</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recent Notifications */}
            {notifications.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="h-5 w-5 text-blue-600" />
                    Notifikasi Terbaru
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {notifications.slice(0, 3).map((notification) => (
                      <Alert key={notification.id}>
                        <Bell className="h-4 w-4" />
                        <AlertDescription>
                          <div className="flex items-start justify-between">
                            <span className="text-sm">{notification.message}</span>
                            <Badge variant="outline" className="text-xs ml-2">
                              {notification.timestamp.toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </Badge>
                          </div>
                        </AlertDescription>
                      </Alert>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}


            {/* Recent Harvest Records Preview */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-green-600" />
                    Data Panen Terbaru
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setViewMode('list')}
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Lihat Semua
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <HarvestList
                  onView={handleViewRecord}
                  onEdit={handleEditRecord}
                  showActions={user?.role === 'MANDOR'}
                />
              </CardContent>
            </Card>

            {/* Quick Tips Card - Shows when no data */}
            <Card className="bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-amber-800">
                  <Bell className="h-5 w-5" />
                  Tips Memulai Panen
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <h4 className="font-semibold text-amber-800">🌱 Persiapan Input Panen</h4>
                    <ul className="text-sm space-y-1 text-amber-700">
                      <li>• Siapkan data karyawan yang sudah hadir</li>
                      <li>• Pastikan blok panen sudah dipetakan</li>
                      <li>• Catat berat TBS per kategori matang</li>
                      <li>• Foto dokumentasi (jika diperlukan)</li>
                    </ul>
                  </div>
                  <div className="space-y-3">
                    <h4 className="font-semibold text-amber-800">📋 Workflow Approval</h4>
                    <ul className="text-sm space-y-1 text-amber-700">
                      <li>• Mandor input data harian</li>
                      <li>• Asisten review & approve</li>
                      <li>• Manager monitoring performa</li>
                      <li>• Export laporan bulanan</li>
                    </ul>
                  </div>
                </div>
                <div className="mt-4 p-3 bg-white rounded border border-amber-200">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-amber-700">
                      💡 <strong>Pro tip:</strong> Input data panen segera setelah selesai untuk akurasi terbaik
                    </span>
                    <Button
                      size="sm"
                      className="bg-amber-600 hover:bg-amber-700"
                      onClick={() => setViewMode('wizard')}
                    >
                      Mulai Sekarang
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
    }
  };

  const breadcrumbItems = [
    { label: 'Panen', href: '/harvest' },
    ...(viewMode === 'wizard' ? [{ label: 'Input Data Panen' }] : []),
    ...(viewMode === 'list' ? [{ label: 'Daftar Data' }] : []),
    ...(viewMode === 'stats' ? [{ label: 'Statistik' }] : []),
  ];

  const getPageTitle = () => {
    switch (viewMode) {
      case 'wizard': return 'Input Data Panen';
      case 'list': return 'Daftar Data Panen';
      case 'stats': return 'Statistik & Laporan Panen';
      default: return 'Dashboard Panen';
    }
  };

  const getPageDescription = () => {
    switch (viewMode) {
      case 'wizard': return 'Input data panen detail dengan panduan langkah demi langkah';
      case 'list': return 'Kelola dan pantau data panen';
      case 'stats': return 'Analisis performa dan tren panen';
      default: return 'Kelola input dan monitoring data panen harian';
    }
  };

  return (
    <MandorDashboardLayout
      title={getPageTitle()}
      description={getPageDescription()}
      breadcrumbItems={breadcrumbItems}
    >
      <AnimatePresence mode="wait">
        {renderContent()}
      </AnimatePresence>
      {/* Hooks debugging panel (development only) - temporarily disabled */}
      {/* <HooksDebugPanel /> */}
    </MandorDashboardLayout>
  );
}
