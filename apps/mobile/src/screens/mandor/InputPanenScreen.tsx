/**
 * Input Panen Screen
 * Form for Mandor to input harvest data (offline-first)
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
  RadioButton,
  useTheme,
} from 'react-native-paper';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Icon from 'react-native-vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';

import { PanenService } from '../../domains/panen/usecases/PanenService';
import { PanenEntity, CreatePanenRequest } from '../../domains/panen/entities/PanenEntity';
import { useMasterData } from '../../hooks/useMasterData';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { SyncStatusIndicator } from '../../components/common/SyncStatusIndicator';
import { ScreenProps } from '../../types';

const panenSchema = z.object({
  blokId: z.string().min(1, 'Blok harus dipilih'),
  tanggalPanen: z.date(),
  mandorId: z.string().min(1, 'Mandor ID required'),
  karyawanList: z.array(z.string()).min(1, 'Minimal 1 karyawan harus dipilih'),
  janjangPanen: z.number().min(1, 'Jumlah janjang minimal 1').max(9999, 'Jumlah janjang terlalu besar'),
  tonasePanen: z.number().min(0.1, 'Tonase minimal 0.1').max(99, 'Tonase maksimal 99'),
  kualitasGrade: z.enum(['A', 'B', 'C', 'REJECT']),
  estimasiMuatan: z.number().min(0.1, 'Estimasi muatan minimal 0.1').max(50, 'Estimasi muatan maksimal 50 ton'),
  catatanTambahan: z.string().optional(),
});

type PanenFormData = z.infer<typeof panenSchema>;

interface InputPanenScreenProps extends ScreenProps<'InputPanen'> {}

export const InputPanenScreen: React.FC<InputPanenScreenProps> = ({ navigation }) => {
  const theme = useTheme();
  const { user } = useAuthStore();
  const { isSyncing, networkStatus } = useSyncStore();
  const { blokOptions, karyawanOptions, loading: masterDataLoading } = useMasterData();

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedKaryawan, setSelectedKaryawan] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dependencies
  const panenService = new PanenService(/* dependencies */);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isValid },
  } = useForm<PanenFormData>({
    resolver: zodResolver(panenSchema),
    defaultValues: {
      tanggalPanen: new Date(),
      mandorId: user?.id || '',
      karyawanList: [],
      janjangPanen: 0,
      tonasePanen: 0,
      kualitasGrade: 'A',
      estimasiMuatan: 0,
      catatanTambahan: '',
    },
    mode: 'onChange',
  });

  const watchedDate = watch('tanggalPanen');
  const watchedJanjang = watch('janjangPanen');
  const watchedTonase = watch('tonasePanen');

  // Calculate BJR (Bunch-to-Juice Ratio) estimate
  const calculateBJR = (janjang: number, tonase: number): number => {
    if (!janjang || !tonase) return 0;
    return Number((tonase / janjang).toFixed(3));
  };

  // Auto-calculate estimated muatan based on harvest data
  const calculateEstimatedMuatan = (tonase: number): number => {
    // Simple estimation: harvest tonnage * 1.1 (accounting for transport efficiency)
    return Number((tonase * 1.1).toFixed(2));
  };

  useEffect(() => {
    if (watchedJanjang > 0 && watchedTonase > 0) {
      const estimatedMuatan = calculateEstimatedMuatan(watchedTonase);
      setValue('estimasiMuatan', estimatedMuatan);
    }
  }, [watchedJanjang, watchedTonase, setValue]);

  const handleKaryawanToggle = (karyawanId: string) => {
    const newSelection = selectedKaryawan.includes(karyawanId)
      ? selectedKaryawan.filter(id => id !== karyawanId)
      : [...selectedKaryawan, karyawanId];
    
    setSelectedKaryawan(newSelection);
    setValue('karyawanList', newSelection);
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setValue('tanggalPanen', selectedDate);
    }
  };

  const onSubmit = async (data: PanenFormData) => {
    try {
      setIsSubmitting(true);

      // Validate business rules
      if (data.janjangPanen <= 0 || data.tonasePanen <= 0) {
        Alert.alert('Validasi Error', 'Jumlah janjang dan tonase harus lebih dari 0');
        return;
      }

      const bjr = calculateBJR(data.janjangPanen, data.tonasePanen);
      if (bjr > 0.5) { // Typical BJR should be less than 0.5
        Alert.alert(
          'Peringatan BJR',
          `BJR (${bjr}) tampak tidak normal. Periksa kembali data janjang dan tonase.`,
          [
            { text: 'Periksa Kembali', style: 'cancel' },
            { text: 'Lanjutkan', onPress: () => submitData(data, bjr) }
          ]
        );
        return;
      }

      await submitData(data, bjr);
    } catch (error) {
      console.error('Failed to submit panen data:', error);
      Alert.alert('Error', 'Gagal menyimpan data panen. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitData = async (data: PanenFormData, bjr: number) => {
    const panenData: CreatePanenRequest = {
      ...data,
      bjrRatio: bjr,
      createdAt: new Date().toISOString(),
      syncStatus: 'PENDING',
    };

    try {
      const result = await panenService.createPanen(panenData);
      
      Alert.alert(
        'Data Tersimpan',
        `Data panen berhasil disimpan ${networkStatus.isConnected ? 'dan akan segera disinkronisasi' : 'secara offline'}.`,
        [
          {
            text: 'OK',
            onPress: () => {
              reset();
              setSelectedKaryawan([]);
              navigation.goBack();
            }
          }
        ]
      );
    } catch (error) {
      throw error;
    }
  };

  const handleQuickFill = () => {
    // Quick fill with sample data for testing
    Alert.alert(
      'Quick Fill',
      'Isi dengan data contoh?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya',
          onPress: () => {
            setValue('janjangPanen', 120);
            setValue('tonasePanen', 2.5);
            setValue('kualitasGrade', 'A');
            setValue('catatanTambahan', 'Data test untuk development');
          }
        }
      ]
    );
  };

  if (masterDataLoading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Loading master data...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <OfflineBanner />
      
      <ScrollView style={styles.scrollView} keyboardShouldPersistTaps="handled">
        {/* Header Info */}
        <Card style={styles.headerCard}>
          <Card.Content>
            <View style={styles.headerContent}>
              <View>
                <Title>Input Data Panen</Title>
                <Text style={styles.subtitle}>
                  Mandor: {user?.name} • Estate: {user?.estateId}
                </Text>
                <Text style={styles.subtitle}>
                  {watchedDate.toLocaleDateString('id-ID', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </Text>
              </View>
              <TouchableOpacity onPress={handleQuickFill}>
                <Icon name="auto-fix-high" size={24} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          </Card.Content>
        </Card>

        {/* Form */}
        <Card style={styles.formCard}>
          <Card.Content>
            {/* Date Selection */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>Tanggal Panen</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Icon name="calendar-today" size={20} color={theme.colors.primary} />
                <Text style={styles.dateText}>
                  {watchedDate.toLocaleDateString('id-ID')}
                </Text>
              </TouchableOpacity>
              {showDatePicker && (
                <DateTimePicker
                  value={watchedDate}
                  mode="date"
                  display="default"
                  onChange={handleDateChange}
                  maximumDate={new Date()}
                />
              )}
            </View>

            {/* Block Selection */}
            <Controller
              control={control}
              name="blokId"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <Text style={styles.fieldLabel}>Blok Panen</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                    {blokOptions.map((blok) => (
                      <Chip
                        key={blok.id}
                        mode={value === blok.id ? 'flat' : 'outlined'}
                        selected={value === blok.id}
                        onPress={() => onChange(blok.id)}
                        style={styles.selectionChip}
                      >
                        {blok.nama}
                      </Chip>
                    ))}
                  </ScrollView>
                  {errors.blokId && (
                    <HelperText type="error">{errors.blokId.message}</HelperText>
                  )}
                </View>
              )}
            />

            {/* Worker Selection */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>
                Karyawan ({selectedKaryawan.length} dipilih)
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                {karyawanOptions.map((karyawan) => (
                  <Chip
                    key={karyawan.id}
                    mode={selectedKaryawan.includes(karyawan.id) ? 'flat' : 'outlined'}
                    selected={selectedKaryawan.includes(karyawan.id)}
                    onPress={() => handleKaryawanToggle(karyawan.id)}
                    style={styles.selectionChip}
                  >
                    {karyawan.nama}
                  </Chip>
                ))}
              </ScrollView>
              {errors.karyawanList && (
                <HelperText type="error">{errors.karyawanList.message}</HelperText>
              )}
            </View>

            <Divider style={styles.divider} />

            {/* Harvest Data */}
            <View style={styles.row}>
              <Controller
                control={control}
                name="janjangPanen"
                render={({ field: { onChange, value } }) => (
                  <View style={[styles.fieldContainer, styles.halfWidth]}>
                    <TextInput
                      label="Jumlah Janjang"
                      value={value ? value.toString() : ''}
                      onChangeText={(text) => onChange(Number(text) || 0)}
                      mode="outlined"
                      keyboardType="numeric"
                      error={!!errors.janjangPanen}
                      right={<TextInput.Icon icon="agriculture" />}
                    />
                    {errors.janjangPanen && (
                      <HelperText type="error">{errors.janjangPanen.message}</HelperText>
                    )}
                  </View>
                )}
              />

              <Controller
                control={control}
                name="tonasePanen"
                render={({ field: { onChange, value } }) => (
                  <View style={[styles.fieldContainer, styles.halfWidth]}>
                    <TextInput
                      label="Tonase (Ton)"
                      value={value ? value.toString() : ''}
                      onChangeText={(text) => onChange(Number(text) || 0)}
                      mode="outlined"
                      keyboardType="numeric"
                      error={!!errors.tonasePanen}
                      right={<TextInput.Icon icon="scale" />}
                    />
                    {errors.tonasePanen && (
                      <HelperText type="error">{errors.tonasePanen.message}</HelperText>
                    )}
                  </View>
                )}
              />
            </View>

            {/* BJR Display */}
            {watchedJanjang > 0 && watchedTonase > 0 && (
              <Card style={styles.bjrCard}>
                <Card.Content>
                  <View style={styles.bjrContainer}>
                    <Text style={styles.bjrLabel}>BJR (Bunch-to-Juice Ratio)</Text>
                    <Text style={[
                      styles.bjrValue,
                      { color: calculateBJR(watchedJanjang, watchedTonase) > 0.5 ? theme.colors.error : theme.colors.primary }
                    ]}>
                      {calculateBJR(watchedJanjang, watchedTonase).toFixed(3)}
                    </Text>
                  </View>
                  {calculateBJR(watchedJanjang, watchedTonase) > 0.5 && (
                    <Text style={[styles.bjrWarning, { color: theme.colors.error }]}>
                      BJR tinggi - periksa kembali data
                    </Text>
                  )}
                </Card.Content>
              </Card>
            )}

            {/* Quality Grade */}
            <Controller
              control={control}
              name="kualitasGrade"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <Text style={styles.fieldLabel}>Kualitas Grade</Text>
                  <SegmentedButtons
                    value={value}
                    onValueChange={onChange}
                    buttons={[
                      { value: 'A', label: 'A' },
                      { value: 'B', label: 'B' },
                      { value: 'C', label: 'C' },
                      { value: 'REJECT', label: 'Reject' },
                    ]}
                    style={styles.segmentedButtons}
                  />
                </View>
              )}
            />

            {/* Estimated Load */}
            <Controller
              control={control}
              name="estimasiMuatan"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <TextInput
                    label="Estimasi Muatan (Ton)"
                    value={value ? value.toString() : ''}
                    onChangeText={(text) => onChange(Number(text) || 0)}
                    mode="outlined"
                    keyboardType="numeric"
                    error={!!errors.estimasiMuatan}
                    right={<TextInput.Icon icon="local-shipping" />}
                  />
                  {errors.estimasiMuatan && (
                    <HelperText type="error">{errors.estimasiMuatan.message}</HelperText>
                  )}
                  <HelperText type="info">
                    Otomatis dihitung dari tonase panen
                  </HelperText>
                </View>
              )}
            />

            {/* Additional Notes */}
            <Controller
              control={control}
              name="catatanTambahan"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldContainer}>
                  <TextInput
                    label="Catatan Tambahan (Opsional)"
                    value={value}
                    onChangeText={onChange}
                    mode="outlined"
                    multiline
                    numberOfLines={3}
                    placeholder="Kondisi cuaca, kualitas buah, dll..."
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
            disabled={!isValid || isSubmitting || selectedKaryawan.length === 0}
            loading={isSubmitting}
            style={styles.submitButton}
            contentStyle={styles.submitButtonContent}
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan Data Panen'}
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

        {/* Bottom spacing */}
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
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    backgroundColor: 'white',
  },
  dateText: {
    marginLeft: 12,
    fontSize: 16,
  },
  chipScroll: {
    marginBottom: 8,
  },
  selectionChip: {
    marginRight: 8,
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
  bjrCard: {
    backgroundColor: '#f0f8ff',
    marginBottom: 16,
  },
  bjrContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bjrLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  bjrValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  bjrWarning: {
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  segmentedButtons: {
    marginTop: 8,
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