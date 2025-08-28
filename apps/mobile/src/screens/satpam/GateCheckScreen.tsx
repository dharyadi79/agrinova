/**
 * Gate Check Screen
 * Form for Satpam to record truck entry/exit (offline-first)
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import {
  TextInput,
  Button,
  Card,
  Title,
  Text,
  Chip,
  HelperText,
  Divider,
  SegmentedButtons,
  Switch,
  useTheme,
} from 'react-native-paper';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Icon from 'react-native-vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { launchCamera, ImagePickerResponse } from 'react-native-image-picker';

import { GateCheckService } from '../../domains/gatecheck/usecases/GateCheckService';
import { GateCheckEntity, CreateGateCheckRequest } from '../../domains/gatecheck/entities/GateCheckEntity';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

const gateCheckSchema = z.object({
  jenisAktivitas: z.enum(['MASUK', 'KELUAR']),
  nomorPolisi: z.string().min(3, 'Nomor polisi minimal 3 karakter').max(12, 'Nomor polisi maksimal 12 karakter'),
  supirNama: z.string().min(2, 'Nama supir minimal 2 karakter'),
  supirKTP: z.string().optional(),
  nomorDO: z.string().min(3, 'Nomor DO minimal 3 karakter'),
  blokTujuan: z.string().min(1, 'Blok tujuan harus dipilih'),
  estimasiMuatan: z.number().min(0.1, 'Estimasi muatan minimal 0.1 ton').max(50, 'Estimasi muatan maksimal 50 ton'),
  catatanTambahan: z.string().optional(),
  fotoTruck: z.string().optional(),
  fotoMuatan: z.string().optional(),
});

type GateCheckFormData = z.infer<typeof gateCheckSchema>;

interface GateCheckScreenProps extends ScreenProps<'GateCheck'> {
  route: {
    params?: {
      truckData?: any;
      doData?: any;
      editData?: GateCheckEntity;
    };
  };
}

export const GateCheckScreen: React.FC<GateCheckScreenProps> = ({ navigation, route }) => {
  const theme = useTheme();
  const { user } = useAuthStore();
  const { isSyncing, networkStatus } = useSyncStore();

  const { truckData, doData, editData } = route.params || {};

  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedTime, setSelectedTime] = useState(new Date());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [capturedImages, setCapturedImages] = useState<{ [key: string]: string }>({});
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Services
  const gateCheckService = new GateCheckService(/* dependencies */);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isValid },
  } = useForm<GateCheckFormData>({
    resolver: zodResolver(gateCheckSchema),
    defaultValues: {
      jenisAktivitas: 'MASUK',
      nomorPolisi: truckData?.nomorPolisi || '',
      supirNama: truckData?.supirNama || '',
      supirKTP: truckData?.supirKTP || '',
      nomorDO: doData?.nomorDO || '',
      blokTujuan: doData?.blokTujuan || '',
      estimasiMuatan: doData?.estimasiMuatan || 0,
      catatanTambahan: '',
    },
    mode: 'onChange',
  });

  const watchedAktivitas = watch('jenisAktivitas');
  const watchedNomorPolisi = watch('nomorPolisi');
  const watchedNomorDO = watch('nomorDO');

  // Pre-fill form if editing
  useEffect(() => {
    if (editData) {
      setValue('jenisAktivitas', editData.jenisAktivitas);
      setValue('nomorPolisi', editData.nomorPolisi);
      setValue('supirNama', editData.supirNama);
      setValue('supirKTP', editData.supirKTP || '');
      setValue('nomorDO', editData.nomorDO);
      setValue('blokTujuan', editData.blokTujuan || '');
      setValue('estimasiMuatan', editData.estimasiMuatan);
      setValue('catatanTambahan', editData.catatanTambahan || '');
      setSelectedTime(new Date(editData.waktuMasuk));
    }
  }, [editData, setValue]);

  // Validate against existing approved panen data
  const validateGateCheckData = async (data: GateCheckFormData): Promise<string[]> => {
    const errors: string[] = [];

    try {
      // Check if DO matches approved panen data
      const matchingPanen = await gateCheckService.validateDOAgainstPanen(data.nomorDO);
      
      if (!matchingPanen) {
        errors.push('Nomor DO tidak ditemukan dalam data panen yang sudah diapprove');
      } else {
        // Validate block
        if (data.blokTujuan !== matchingPanen.blokId) {
          errors.push(`Blok tidak sesuai. Expected: ${matchingPanen.blokId}, Got: ${data.blokTujuan}`);
        }

        // Validate estimated load
        const expectedMuatan = matchingPanen.estimasiMuatan;
        const tolerance = expectedMuatan * 0.1; // 10% tolerance
        if (Math.abs(data.estimasiMuatan - expectedMuatan) > tolerance) {
          errors.push(`Estimasi muatan tidak sesuai. Expected: ~${expectedMuatan}ton, Got: ${data.estimasiMuatan}ton`);
        }
      }

      // Check for duplicate entry
      if (watchedAktivitas === 'MASUK') {
        const existingEntry = await gateCheckService.getActiveTruckEntry(data.nomorPolisi);
        if (existingEntry && !editData) {
          errors.push('Truck sudah ada di dalam perkebunan. Record exit terlebih dahulu.');
        }
      }

    } catch (error) {
      console.warn('Validation failed:', error);
      errors.push('Gagal memvalidasi data. Data akan disimpan untuk validasi manual.');
    }

    return errors;
  };

  const handleCapurePhoto = (type: 'truck' | 'muatan') => {
    const options = {
      mediaType: 'photo' as const,
      quality: 0.7,
      maxWidth: 1024,
      maxHeight: 1024,
    };

    launchCamera(options, (response: ImagePickerResponse) => {
      if (response.assets && response.assets[0]) {
        const imageUri = response.assets[0].uri;
        if (imageUri) {
          setCapturedImages(prev => ({
            ...prev,
            [type]: imageUri
          }));
          
          if (type === 'truck') {
            setValue('fotoTruck', imageUri);
          } else {
            setValue('fotoMuatan', imageUri);
          }
        }
      }
    });
  };

  const handleTimeChange = (event: any, selectedDate?: Date) => {
    setShowTimePicker(false);
    if (selectedDate) {
      setSelectedTime(selectedDate);
    }
  };

  const onSubmit = async (data: GateCheckFormData) => {
    try {
      setIsSubmitting(true);
      setValidationErrors([]);

      // Validate data
      const errors = await validateGateCheckData(data);
      if (errors.length > 0) {
        setValidationErrors(errors);
        
        // Show warning but allow user to proceed
        Alert.alert(
          'Peringatan Validasi',
          `Ditemukan ${errors.length} masalah:\n\n${errors.join('\n')}\n\nLanjutkan menyimpan data?`,
          [
            { text: 'Periksa Kembali', style: 'cancel' },
            { text: 'Simpan Tetap', onPress: () => submitData(data, true) }
          ]
        );
        return;
      }

      await submitData(data, false);
    } catch (error) {
      console.error('Failed to submit gate check:', error);
      Alert.alert('Error', 'Gagal menyimpan data gate check. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitData = async (data: GateCheckFormData, hasValidationIssues: boolean) => {
    const gateCheckData: CreateGateCheckRequest = {
      ...data,
      gateId: 'main_gate', // Default gate ID
      satpamId: user?.id || '',
      waktuMasuk: watchedAktivitas === 'MASUK' ? selectedTime.toISOString() : undefined,
      waktuKeluar: watchedAktivitas === 'KELUAR' ? selectedTime.toISOString() : undefined,
      status: hasValidationIssues ? 'FLAGGED' : 'VALIDATED',
      validationNotes: validationErrors.length > 0 ? validationErrors.join('; ') : undefined,
      createdAt: new Date().toISOString(),
      syncStatus: 'PENDING',
    };

    try {
      const result = editData 
        ? await gateCheckService.updateGateCheck(editData.id, gateCheckData)
        : await gateCheckService.createGateCheck(gateCheckData);

      const message = editData 
        ? 'Data gate check berhasil diupdate'
        : `Data gate check berhasil disimpan ${networkStatus.isConnected ? 'dan akan segera disinkronisasi' : 'secara offline'}`;

      Alert.alert(
        'Data Tersimpan',
        message + (hasValidationIssues ? '\n\nData akan direview oleh Asisten/Manager.' : ''),
        [
          {
            text: 'OK',
            onPress: () => {
              reset();
              setCapturedImages({});
              navigation.goBack();
            }
          }
        ]
      );
    } catch (error) {
      throw error;
    }
  };

  const handleScanQR = () => {
    navigation.navigate('QRScanner');
  };

  // Block options (mock data - would come from master data)
  const blokOptions = [
    'A01', 'A02', 'A03', 'B01', 'B02', 'B03', 
    'C01', 'C02', 'C03', 'D01', 'D02', 'D03'
  ];

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <OfflineBanner />
      
      <ScrollView style={styles.scrollView} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <Card style={styles.headerCard}>
          <Card.Content>
            <View style={styles.headerContent}>
              <View>
                <Title>{editData ? 'Edit' : 'Input'} Gate Check</Title>
                <Text style={styles.subtitle}>
                  Satpam: {user?.name} • Gate: Main Gate
                </Text>
                <Text style={styles.subtitle}>
                  {selectedTime.toLocaleString('id-ID')}
                </Text>
              </View>
              <TouchableOpacity onPress={handleScanQR}>
                <Icon name="qr-code-scanner" size={24} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          </Card.Content>
        </Card>

        {/* Validation Errors */}
        {validationErrors.length > 0 && (
          <Card style={styles.warningCard}>
            <Card.Content>
              <View style={styles.warningHeader}>
                <Icon name="warning" size={20} color="#f44336" />
                <Text style={styles.warningTitle}>Peringatan Validasi</Text>
              </View>
              {validationErrors.map((error, index) => (
                <Text key={index} style={styles.warningText}>
                  • {error}
                </Text>
              ))}
            </Card.Content>
          </Card>
        )}

        {/* Form */}
        <Card style={styles.formCard}>
          <Card.Content>
            {/* Activity Type */}
            <Controller
              control={control}
              name="jenisAktivitas"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <Text style={styles.fieldLabel}>Jenis Aktivitas</Text>
                  <SegmentedButtons
                    value={value}
                    onValueChange={onChange}
                    buttons={[
                      { 
                        value: 'MASUK', 
                        label: 'Truck Masuk',
                        icon: 'login'
                      },
                      { 
                        value: 'KELUAR', 
                        label: 'Truck Keluar',
                        icon: 'logout'
                      },
                    ]}
                    style={styles.segmentedButtons}
                  />
                </View>
              )}
            />

            {/* Time Selection */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>
                Waktu {watchedAktivitas === 'MASUK' ? 'Masuk' : 'Keluar'}
              </Text>
              <TouchableOpacity
                style={styles.timeButton}
                onPress={() => setShowTimePicker(true)}
              >
                <Icon name="schedule" size={20} color={theme.colors.primary} />
                <Text style={styles.timeText}>
                  {selectedTime.toLocaleString('id-ID')}
                </Text>
              </TouchableOpacity>
              {showTimePicker && (
                <DateTimePicker
                  value={selectedTime}
                  mode="datetime"
                  display="default"
                  onChange={handleTimeChange}
                />
              )}
            </View>

            <Divider style={styles.divider} />

            {/* Truck Information */}
            <Text style={styles.sectionTitle}>Informasi Kendaraan</Text>
            
            <View style={styles.row}>
              <Controller
                control={control}
                name="nomorPolisi"
                render={({ field: { onChange, value } }) => (
                  <View style={[styles.fieldContainer, styles.halfWidth]}>
                    <TextInput
                      label="Nomor Polisi *"
                      value={value}
                      onChangeText={(text) => onChange(text.toUpperCase())}
                      mode="outlined"
                      error={!!errors.nomorPolisi}
                      autoCapitalize="characters"
                      right={<TextInput.Icon icon="local-shipping" />}
                    />
                    {errors.nomorPolisi && (
                      <HelperText type="error">{errors.nomorPolisi.message}</HelperText>
                    )}
                  </View>
                )}
              />

              <Controller
                control={control}
                name="supirNama"
                render={({ field: { onChange, value } }) => (
                  <View style={[styles.fieldContainer, styles.halfWidth]}>
                    <TextInput
                      label="Nama Supir *"
                      value={value}
                      onChangeText={onChange}
                      mode="outlined"
                      error={!!errors.supirNama}
                      right={<TextInput.Icon icon="person" />}
                    />
                    {errors.supirNama && (
                      <HelperText type="error">{errors.supirNama.message}</HelperText>
                    )}
                  </View>
                )}
              />
            </View>

            <Controller
              control={control}
              name="supirKTP"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <TextInput
                    label="Nomor KTP Supir (Opsional)"
                    value={value}
                    onChangeText={onChange}
                    mode="outlined"
                    keyboardType="numeric"
                    right={<TextInput.Icon icon="badge" />}
                  />
                </View>
              )}
            />

            <Divider style={styles.divider} />

            {/* Delivery Information */}
            <Text style={styles.sectionTitle}>Informasi Pengiriman</Text>

            <Controller
              control={control}
              name="nomorDO"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <TextInput
                    label="Nomor DO *"
                    value={value}
                    onChangeText={onChange}
                    mode="outlined"
                    error={!!errors.nomorDO}
                    right={<TextInput.Icon icon="description" />}
                  />
                  {errors.nomorDO && (
                    <HelperText type="error">{errors.nomorDO.message}</HelperText>
                  )}
                </View>
              )}
            />

            <Controller
              control={control}
              name="blokTujuan"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <Text style={styles.fieldLabel}>Blok Tujuan *</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                    {blokOptions.map((blok) => (
                      <Chip
                        key={blok}
                        mode={value === blok ? 'flat' : 'outlined'}
                        selected={value === blok}
                        onPress={() => onChange(blok)}
                        style={styles.selectionChip}
                      >
                        {blok}
                      </Chip>
                    ))}
                  </ScrollView>
                  {errors.blokTujuan && (
                    <HelperText type="error">{errors.blokTujuan.message}</HelperText>
                  )}
                </View>
              )}
            />

            <Controller
              control={control}
              name="estimasiMuatan"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <TextInput
                    label="Estimasi Muatan (Ton) *"
                    value={value ? value.toString() : ''}
                    onChangeText={(text) => onChange(Number(text) || 0)}
                    mode="outlined"
                    keyboardType="numeric"
                    error={!!errors.estimasiMuatan}
                    right={<TextInput.Icon icon="scale" />}
                  />
                  {errors.estimasiMuatan && (
                    <HelperText type="error">{errors.estimasiMuatan.message}</HelperText>
                  )}
                </View>
              )}
            />

            <Divider style={styles.divider} />

            {/* Photo Documentation */}
            <Text style={styles.sectionTitle}>Dokumentasi Foto</Text>
            
            <View style={styles.photoSection}>
              <View style={styles.photoItem}>
                <Text style={styles.photoLabel}>Foto Truck</Text>
                {capturedImages.truck ? (
                  <View style={styles.imagePreview}>
                    <Image source={{ uri: capturedImages.truck }} style={styles.previewImage} />
                    <Button
                      mode="outlined"
                      icon="camera"
                      onPress={() => handleCapurePhoto('truck')}
                      style={styles.retakeButton}
                      compact
                    >
                      Foto Ulang
                    </Button>
                  </View>
                ) : (
                  <Button
                    mode="outlined"
                    icon="camera"
                    onPress={() => handleCapurePhoto('truck')}
                    style={styles.photoButton}
                  >
                    Ambil Foto Truck
                  </Button>
                )}
              </View>

              <View style={styles.photoItem}>
                <Text style={styles.photoLabel}>Foto Muatan</Text>
                {capturedImages.muatan ? (
                  <View style={styles.imagePreview}>
                    <Image source={{ uri: capturedImages.muatan }} style={styles.previewImage} />
                    <Button
                      mode="outlined"
                      icon="camera"
                      onPress={() => handleCapurePhoto('muatan')}
                      style={styles.retakeButton}
                      compact
                    >
                      Foto Ulang
                    </Button>
                  </View>
                ) : (
                  <Button
                    mode="outlined"
                    icon="camera"
                    onPress={() => handleCapurePhoto('muatan')}
                    style={styles.photoButton}
                  >
                    Ambil Foto Muatan
                  </Button>
                )}
              </View>
            </View>

            {/* Additional Notes */}
            <Controller
              control={control}
              name="catatanTambahan"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <TextInput
                    label="Catatan Tambahan"
                    value={value}
                    onChangeText={onChange}
                    mode="outlined"
                    multiline
                    numberOfLines={3}
                    placeholder="Kondisi truck, muatan, atau informasi lainnya..."
                  />
                </View>
              )}
            />
          </Card.Content>
        </Card>

        {/* Submit Button */}
        <View style={styles.submitContainer}>
          <Button
            mode="contained"
            onPress={handleSubmit(onSubmit)}
            disabled={!isValid || isSubmitting}
            loading={isSubmitting}
            style={styles.submitButton}
            contentStyle={styles.submitButtonContent}
          >
            {isSubmitting ? 'Menyimpan...' : editData ? 'Update Gate Check' : 'Simpan Gate Check'}
          </Button>
          
          <Button
            mode="outlined"
            onPress={() => navigation.goBack()}
            style={styles.cancelButton}
            disabled={isSubmitting}
          >
            Batal
          </Button>
        </View>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      <SyncStatusIndicator />
    </KeyboardAvoidingView>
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
    alignItems: 'flex-start',
  },
  subtitle: {
    color: '#666',
    fontSize: 14,
    marginTop: 4,
  },
  warningCard: {
    margin: 16,
    marginTop: 8,
    backgroundColor: '#fff3e0',
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  warningTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f44336',
    marginLeft: 8,
  },
  warningText: {
    fontSize: 14,
    color: '#e65100',
    marginBottom: 4,
  },
  formCard: {
    margin: 16,
    marginTop: 8,
  },
  fieldContainer: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    color: '#333',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    marginTop: 8,
  },
  segmentedButtons: {
    marginTop: 8,
  },
  timeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    backgroundColor: 'white',
  },
  timeText: {
    marginLeft: 12,
    fontSize: 16,
  },
  divider: {
    marginVertical: 16,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  chipScroll: {
    marginBottom: 8,
  },
  selectionChip: {
    marginRight: 8,
  },
  photoSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 16,
  },
  photoItem: {
    flex: 1,
  },
  photoLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    color: '#333',
  },
  photoButton: {
    borderStyle: 'dashed',
    borderWidth: 2,
    borderColor: '#ccc',
    paddingVertical: 20,
  },
  imagePreview: {
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: 120,
    borderRadius: 8,
    marginBottom: 8,
  },
  retakeButton: {
    width: '100%',
  },
  submitContainer: {
    padding: 16,
    paddingTop: 8,
  },
  submitButton: {
    marginBottom: 12,
  },
  submitButtonContent: {
    paddingVertical: 8,
  },
  cancelButton: {
    borderColor: '#666',
  },
  bottomSpacing: {
    height: 20,
  },
});