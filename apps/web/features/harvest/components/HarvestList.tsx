'use client';

import React, { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Loader2,
  Search,
  Filter,
  Calendar,
  User,
  MapPin,
  Weight,
  Package,
  Clock,
  CircleAlert,
  CheckCircle,
  XCircle,
  Edit2,
  Trash2,
  Eye
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { GraphQLErrorWrapper } from '@/components/ui/graphql-error-handler';
import { useQuery, useMutation } from '@apollo/client/react';
import { GetHarvestRecordsDocument, GetHarvestRecordsByStatusDocument, HarvestStatus, DeleteHarvestRecordDocument } from '@/gql/graphql';

// Utility function to sanitize block display text for MANDOR role
const sanitizeBlockDisplay = (text: string | null | undefined, userRole: string | undefined): string => {
  if (!text) return '';

  // For MANDOR role, remove any potential TPH references
  if (userRole === 'MANDOR') {
    return text
      .replace(/TPH[^\s]*/gi, '') // Remove any TPH followed by characters
      .replace(/\btph\b/gi, '')   // Remove standalone 'tph' words
      .replace(/tempat penumpukan hasil/gi, '') // Remove full TPH expansion
      .replace(/\s+/g, ' ')       // Clean up multiple spaces
      .trim();
  }

  return text;
};

interface HarvestListProps {
  onEdit?: (record: any) => void;
  onView?: (record: any) => void;
  showActions?: boolean;
  defaultStatus?: 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
}

const statusColors = {
  PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  APPROVED: 'bg-green-100 text-green-800 border-green-300',
  REJECTED: 'bg-red-100 text-red-800 border-red-300',
};

const statusIcons = {
  PENDING: Clock,
  APPROVED: CheckCircle,
  REJECTED: XCircle,
};

export function HarvestList({
  onEdit,
  onView,
  showActions = true,
  defaultStatus = 'ALL'
}: HarvestListProps) {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>(defaultStatus);
  const [sortBy, setSortBy] = useState<'tanggal' | 'createdAt' | 'beratTbs'>('createdAt');

  // Use generated hooks
  const { data: allData, loading: allLoading, error: allError, refetch: refetchAll } = useQuery(GetHarvestRecordsDocument, {
    skip: statusFilter !== 'ALL',
    pollInterval: 30000,
    fetchPolicy: 'cache-and-network',
  });

  const { data: statusData, loading: statusLoading, error: statusError, refetch: refetchStatus } = useQuery(GetHarvestRecordsByStatusDocument, {
    skip: statusFilter === 'ALL',
    variables: { status: statusFilter as HarvestStatus }, // Cast to generated enum
    pollInterval: 30000,
    fetchPolicy: 'cache-and-network',
  });

  const loading = statusFilter === 'ALL' ? allLoading : statusLoading;
  const error = statusFilter === 'ALL' ? allError : statusError;
  const refetch = statusFilter === 'ALL' ? refetchAll : refetchStatus;

  // Delete mutation
  const [deleteRecord, { loading: deleteLoading }] = useMutation(DeleteHarvestRecordDocument, {
    onCompleted: () => {
      refetch();
    },
  });

  const handleDelete = async (id: string) => {
    if (confirm('Apakah Anda yakin ingin menghapus data panen ini?')) {
      await deleteRecord({ variables: { id } });
    }
  };

  // Get harvest records from query
  const harvestRecords = React.useMemo(() => {
    const records = statusFilter === 'ALL'
      ? allData?.harvestRecords || []
      : statusData?.harvestRecordsByStatus || [];

    // Filter by search term with role-based sanitization
    let filteredRecords = records.filter((record: any) => {
      const searchLower = searchTerm.toLowerCase();

      // Apply sanitization for MANDOR role in search
      const sanitizedKodeBlok = sanitizeBlockDisplay(record.block?.blockCode, user?.role)?.toLowerCase() || '';
      const sanitizedNamaBlok = sanitizeBlockDisplay(record.block?.name, user?.role)?.toLowerCase() || '';
      const sanitizedDivisiNama = sanitizeBlockDisplay(record.block?.division?.name, user?.role)?.toLowerCase() || '';

      return (
        sanitizedKodeBlok.includes(searchLower) ||
        sanitizedNamaBlok.includes(searchLower) ||
        sanitizedDivisiNama.includes(searchLower) ||
        record.karyawan?.toLowerCase().includes(searchLower) ||
        record.mandor?.name?.toLowerCase().includes(searchLower) // Changed from nama to name based on schema
      );
    });

    // Sort records
    filteredRecords = [...filteredRecords].sort((a: any, b: any) => {
      switch (sortBy) {
        case 'tanggal':
          return new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime();
        case 'beratTbs':
          return b.berat_tbs - a.berat_tbs; // Changed to match schema
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime(); // Changed to match schema
      }
    });

    return filteredRecords;
  }, [allData, statusData, searchTerm, statusFilter, sortBy, user]);

  // Check for authentication errors specifically
  const isAuthError = (error as any)?.graphQLErrors?.some((err: any) =>
    err.message?.includes('authentication required') ||
    err.message?.includes('unauthorized') ||
    err.message?.includes('authentication') ||
    err.extensions?.code === 'UNAUTHENTICATED'
  );

  // Show loading only for initial load, not for auth errors
  if (loading && !allData && !statusData && !error) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span>Memuat data panen...</span>
        </CardContent>
      </Card>
    );
  }

  // Show authentication prompt if not logged in
  if (isAuthError) {
    return (
      <Card>
        <CardContent className="text-center py-8">
          <Alert>
            <AlertDescription>
              Anda harus login untuk melihat data panen. Silakan <a href="/login" className="text-blue-600 underline">login terlebih dahulu</a>.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent>
          <GraphQLErrorWrapper
            error={error}
            onRetry={() => refetch()}
            title="Gagal Memuat Data Panen"
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-green-600" />
            Data Panen
          </CardTitle>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cari blok, divisi, karyawan..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 w-full sm:w-64"
              />
            </div>

            {/* Status Filter */}
            <Select value={statusFilter} onValueChange={(value: any) => setStatusFilter(value)}>
              <SelectTrigger className="w-full sm:w-40">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
              </SelectContent>
            </Select>

            {/* Sort */}
            <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="createdAt">Terbaru</SelectItem>
                <SelectItem value="tanggal">Tanggal Panen</SelectItem>
                <SelectItem value="beratTbs">Berat TBS</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {harvestRecords.length === 0 ? (
          <div className="text-center py-12">
            <Package className="h-16 w-16 mx-auto mb-6 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-semibold mb-3">Tidak Ada Data Panen</h3>

            {/* Different messages based on filter and search state */}
            {searchTerm ? (
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  Tidak ditemukan data panen dengan kata kunci: <strong>"{searchTerm}"</strong>
                </p>
                <p className="text-sm text-muted-foreground mb-4">
                  💡 Coba gunakan kata kunci pencarian yang berbeda atau reset filter
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchTerm('');
                    setStatusFilter('ALL');
                  }}
                  className="mb-4"
                >
                  Reset Filter
                </Button>
              </div>
            ) : statusFilter !== 'ALL' ? (
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  Tidak ada data panen dengan status <strong>{statusFilter.toLowerCase()}</strong>
                </p>
                <p className="text-sm text-muted-foreground mb-4">
                  💡 Semua data panen dengan status ini akan muncul di sini
                </p>
                <Button
                  variant="outline"
                  onClick={() => setStatusFilter('ALL')}
                  className="mb-4"
                >
                  Lihat Semua Status
                </Button>
              </div>
            ) : (
              <div className="space-y-4 max-w-md mx-auto">
                <p className="text-muted-foreground">
                  Belum ada data panen yang tersedia di sistem
                </p>

                {/* Role-based guidance */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
                  <h4 className="font-semibold text-blue-800 mb-2 flex items-center gap-2">
                    <CircleAlert className="h-4 w-4" />
                    Panduan {user?.role === 'MANDOR' ? 'Mandor' : user?.role === 'ASISTEN' ? 'Asisten' : 'User'}
                  </h4>
                  {user?.role === 'MANDOR' && (
                    <ul className="text-sm text-blue-700 space-y-1">
                      <li>• Klik tombol <strong>"Input Data Panen"</strong> untuk mulai mencatat hasil panen</li>
                      <li>• Pastikan Anda telah login dengan akun Mandor yang valid</li>
                      <li>• Data yang diinput akan menunggu approval dari Asisten</li>
                    </ul>
                  )}
                  {user?.role === 'ASISTEN' && (
                    <ul className="text-sm text-blue-700 space-y-1">
                      <li>• Data panen dari Mandor akan muncul di sini setelah diinput</li>
                      <li>• Anda dapat melakukan approval/reject pada data dengan status <strong>PENDING</strong></li>
                      <li>• Pastikan Mandor telah menginput data panen hari ini</li>
                    </ul>
                  )}
                  {user?.role === 'MANAGER' && (
                    <ul className="text-sm text-blue-700 space-y-1">
                      <li>• Monitor data panen yang telah disetujui oleh Asisten</li>
                      <li>• Data dengan status <strong>APPROVED</strong> akan muncul di statistik</li>
                      <li>• Pastikan tim lapangan (Mandor/Asisten) sudah input data</li>
                    </ul>
                  )}
                  {(!user?.role || !['MANDOR', 'ASISTEN', 'MANAGER'].includes(user.role)) && (
                    <ul className="text-sm text-blue-700 space-y-1">
                      <li>• Pastikan tim lapangan telah menginput data panen</li>
                      <li>• Data akan muncul sesuai dengan role dan akses Anda</li>
                      <li>• Hubungi administrator jika Anda butuh akses tambahan</li>
                    </ul>
                  )}
                </div>

                {/* Quick action for Mandor */}
                {user?.role === 'MANDOR' && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <h4 className="font-semibold text-green-800 mb-2">🚀 Mulai Input Panen</h4>
                    <p className="text-sm text-green-700 mb-3">
                      Siap mencatat hasil panen hari ini?
                    </p>
                    <Button
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => window.location.href = '/harvest?action=input'}
                    >
                      Input Data Panen Sekarang
                    </Button>
                  </div>
                )}

                {/* System info */}
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>📅 Data akan refresh otomatis setiap 30 detik</p>
                  <p>🔄 Terakhir diperbarui: {new Date().toLocaleTimeString('id-ID')}</p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Blok</TableHead>
                  <TableHead>Karyawan</TableHead>
                  <TableHead>Berat TBS</TableHead>
                  <TableHead>Janjang</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Mandor</TableHead>
                  {showActions && <TableHead className="text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {harvestRecords.map((record: any) => {
                  const StatusIcon = statusIcons[record.status as keyof typeof statusIcons];
                  const canEdit = user?.role === 'MANDOR' &&
                    record.status === 'PENDING' &&
                    record.mandor?.id === user.id;

                  return (
                    <TableRow key={record.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <div className="font-medium">
                              {format(parseISO(record.tanggal), 'dd MMM yyyy', { locale: idLocale })}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Input: {format(parseISO(record.created_at), 'HH:mm')}
                            </div>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <div className="font-medium">
                              {sanitizeBlockDisplay(record.block?.name, user?.role) || 'Blok tidak tersedia'}
                            </div>
                            {/* Division info removed as it's not in the simple query yet, or needs to be added to query */}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <div className="text-sm">
                            {record.karyawan.length > 30
                              ? `${record.karyawan.substring(0, 30)}...`
                              : record.karyawan
                            }
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Weight className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{record.berat_tbs.toFixed(2)} kg</span>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Package className="h-4 w-4 text-muted-foreground" />
                          <span>{record.jumlah_janjang}</span>
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge className={statusColors[record.status as keyof typeof statusColors]}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {record.status}
                        </Badge>
                        {/* Approval info would need to be added to query if needed */}
                      </TableCell>

                      <TableCell>
                        <div className="text-sm">
                          {record.mandor?.name || 'Mandor tidak tersedia'}
                        </div>
                      </TableCell>

                      {showActions && (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {onView && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onView(record)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            )}

                            {canEdit && onEdit && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onEdit(record)}
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                            )}

                            {canEdit && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(record.id)}
                                disabled={deleteLoading}
                              >
                                {deleteLoading ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
