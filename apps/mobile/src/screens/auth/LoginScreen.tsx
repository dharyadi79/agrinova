import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import {
  TextInput,
  Button,
  Card,
  Title,
  Text,
  ActivityIndicator,
  Chip,
  IconButton,
  Switch,
  Divider,
} from 'react-native-paper';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import NetInfo from '@react-native-community/netinfo';
import * as LocalAuthentication from 'expo-local-authentication';

import { useAuthStore } from '../../store/authStore';
import { LoginRequest } from '../../../../domains/auth/entities/User';
import { BiometricAuthService } from '../../services/auth/biometricAuthService';
import { NetworkStatusService } from '../../services/network/networkStatusService';

const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const LoginScreen = () => {
  const { 
    login, 
    loginOffline,
    isLoading, 
    error, 
    clearError,
    isNetworkAvailable,
    lastOfflineUser,
    checkOfflineAuthAvailability,
    getLastOfflineUser
  } = useAuthStore();
  
  const [showPassword, setShowPassword] = useState(false);
  const [networkStatus, setNetworkStatus] = useState<'online' | 'offline' | 'checking'>('checking');
  const [offlineMode, setOfflineMode] = useState(false);
  const [canUseOffline, setCanUseOffline] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [useBiometric, setUseBiometric] = useState(false);
  const [quickLoginEmail, setQuickLoginEmail] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const watchedEmail = watch('email');

  // Initialize component
  useEffect(() => {
    initializeComponent();
    setupNetworkListener();
  }, []);

  // Check offline availability when email changes
  useEffect(() => {
    if (watchedEmail) {
      checkOfflineAvailability(watchedEmail);
    } else {
      setCanUseOffline(false);
    }
  }, [watchedEmail]);

  const initializeComponent = async () => {
    // Initialize network status service
    const networkService = NetworkStatusService.getInstance();
    await networkService.initialize();

    // Check biometric support
    const biometricSupport = await BiometricAuthService.isBiometricSupported();
    setBiometricSupported(biometricSupport.isSupported && biometricSupport.isEnrolled);

    // Get last offline user
    await getLastOfflineUser();
    if (lastOfflineUser) {
      setQuickLoginEmail(lastOfflineUser);
      setValue('email', lastOfflineUser);
    }

    // Check initial network status
    const currentStatus = networkService.getCurrentStatus();
    if (currentStatus) {
      updateNetworkStatus(currentStatus.isConnected && currentStatus.isInternetReachable);
    } else {
      const netInfo = await NetInfo.fetch();
      updateNetworkStatus(netInfo.isConnected && netInfo.isInternetReachable);
    }
  };

  const setupNetworkListener = () => {
    const networkService = NetworkStatusService.getInstance();
    const unsubscribe = networkService.addListener((status) => {
      updateNetworkStatus(status.isConnected && status.isInternetReachable);
    });

    return unsubscribe;
  };

  const updateNetworkStatus = (isOnline: boolean | null) => {
    if (isOnline === null) {
      setNetworkStatus('checking');
    } else if (isOnline) {
      setNetworkStatus('online');
      setOfflineMode(false);
    } else {
      setNetworkStatus('offline');
    }
  };

  const checkOfflineAvailability = async (email: string) => {
    try {
      const available = await checkOfflineAuthAvailability(email);
      setCanUseOffline(available);
    } catch (error) {
      console.error('Failed to check offline availability:', error);
      setCanUseOffline(false);
    }
  };

  const onSubmit = async (data: LoginFormData) => {
    try {
      clearError();
      
      if (offlineMode || networkStatus === 'offline') {
        await loginOffline(data as LoginRequest);
      } else {
        await login(data as LoginRequest);
      }

      // After successful login, offer to store biometric credentials
      if (biometricSupported && !await BiometricAuthService.hasBiometricCredentials(data.email)) {
        setTimeout(() => {
          Alert.alert(
            'Aktifkan Login Biometrik?',
            'Simpan kredensial untuk login cepat dengan sidik jari atau pengenalan wajah?',
            [
              { text: 'Tidak', style: 'cancel' },
              { 
                text: 'Ya, Aktifkan', 
                onPress: () => storeBiometricCredentials(data)
              }
            ]
          );
        }, 1000);
      }
    } catch (error) {
      Alert.alert(
        'Login Gagal',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat login'
      );
    }
  };

  const storeBiometricCredentials = async (credentials: LoginFormData) => {
    try {
      await BiometricAuthService.storeBiometricCredentials(
        credentials.email,
        credentials.password
      );
      Alert.alert(
        'Berhasil',
        'Login biometrik telah diaktifkan. Anda dapat menggunakan sidik jari atau pengenalan wajah untuk login selanjutnya.'
      );
    } catch (error) {
      console.error('Failed to store biometric credentials:', error);
      Alert.alert(
        'Error',
        'Gagal mengaktifkan login biometrik: ' + (error instanceof Error ? error.message : 'Unknown error')
      );
    }
  };

  const handleBiometricLogin = async () => {
    if (!biometricSupported) {
      Alert.alert('Error', 'Autentikasi biometrik tidak tersedia');
      return;
    }

    try {
      const credentials = await BiometricAuthService.authenticateWithBiometric(
        quickLoginEmail || undefined,
        {
          promptMessage: 'Login dengan biometrik',
          cancelLabel: 'Batal',
          fallbackLabel: 'Gunakan password'
        }
      );

      if (credentials) {
        // Use the retrieved credentials to login
        setValue('email', credentials.email);
        setValue('password', credentials.password);
        
        // Automatically submit the form
        await onSubmit(credentials);
      }
    } catch (error) {
      console.error('Biometric authentication failed:', error);
      Alert.alert('Error', 'Gagal melakukan autentikasi biometrik: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const handleQuickLogin = () => {
    if (quickLoginEmail) {
      setValue('email', quickLoginEmail);
      // Focus on password field after setting email
    }
  };

  const toggleOfflineMode = () => {
    if (!canUseOffline) {
      Alert.alert(
        'Mode Offline Tidak Tersedia',
        'Anda belum pernah login dengan email ini. Login online terlebih dahulu untuk mengaktifkan mode offline.'
      );
      return;
    }
    
    setOfflineMode(!offlineMode);
  };

  const getNetworkStatusColor = () => {
    switch (networkStatus) {
      case 'online': return '#4caf50';
      case 'offline': return '#f44336';
      default: return '#ff9800';
    }
  };

  const getNetworkStatusText = () => {
    if (offlineMode) return 'Mode Offline';
    switch (networkStatus) {
      case 'online': return 'Online';
      case 'offline': return 'Offline';
      default: return 'Memeriksa...';
    }
  };

  const getLoginButtonText = () => {
    if (isLoading) return <ActivityIndicator color="white" />;
    if (offlineMode || networkStatus === 'offline') return 'Masuk Offline';
    return 'Masuk';
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <Title style={styles.title}>Agrinova Mobile</Title>
            <Text style={styles.subtitle}>
              Sistem Digital Panen & Gate Check
            </Text>
            
            {/* Network Status Indicator */}
            <View style={styles.statusContainer}>
              <Chip 
                icon={networkStatus === 'online' ? 'wifi' : 'wifi-off'}
                style={[styles.statusChip, { backgroundColor: getNetworkStatusColor() }]}
                textStyle={styles.statusText}
              >
                {getNetworkStatusText()}
              </Chip>
            </View>
          </View>

          {/* Quick Login Section */}
          {quickLoginEmail && (
            <Card style={styles.quickLoginCard}>
              <Card.Content>
                <View style={styles.quickLoginHeader}>
                  <Text style={styles.quickLoginTitle}>Login Cepat</Text>
                  {biometricSupported && (
                    <IconButton
                      icon="fingerprint"
                      size={24}
                      onPress={handleBiometricLogin}
                    />
                  )}
                </View>
                <TouchableOpacity 
                  style={styles.quickLoginButton}
                  onPress={handleQuickLogin}
                >
                  <Text style={styles.quickLoginEmail}>{quickLoginEmail}</Text>
                  <Text style={styles.quickLoginSubtext}>Ketuk untuk login cepat</Text>
                </TouchableOpacity>
              </Card.Content>
            </Card>
          )}

          {/* Login Form */}
          <Card style={styles.card}>
            <Card.Content>
              {/* Offline Mode Toggle */}
              {canUseOffline && networkStatus === 'online' && (
                <View style={styles.offlineModeContainer}>
                  <Text style={styles.offlineModeLabel}>Mode Offline</Text>
                  <Switch
                    value={offlineMode}
                    onValueChange={toggleOfflineMode}
                  />
                </View>
              )}
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    label="Email"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    mode="outlined"
                    style={styles.input}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    error={!!errors.email}
                    right={
                      canUseOffline ? (
                        <TextInput.Icon
                          icon="check-circle"
                          iconColor="#4caf50"
                        />
                      ) : null
                    }
                  />
                )}
              />
              {errors.email && (
                <Text style={styles.errorText}>{errors.email.message}</Text>
              )}
              {canUseOffline && (
                <Text style={styles.offlineAvailableText}>
                  Login offline tersedia untuk email ini
                </Text>
              )}

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    label="Password"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    mode="outlined"
                    style={styles.input}
                    secureTextEntry={!showPassword}
                    right={
                      <TextInput.Icon
                        icon={showPassword ? 'eye-off' : 'eye'}
                        onPress={() => setShowPassword(!showPassword)}
                      />
                    }
                    error={!!errors.password}
                  />
                )}
              />
              {errors.password && (
                <Text style={styles.errorText}>{errors.password.message}</Text>
              )}

              {/* Offline Mode Info */}
              {(offlineMode || networkStatus === 'offline') && (
                <View style={styles.offlineInfoContainer}>
                  <Text style={styles.offlineInfoText}>
                    {networkStatus === 'offline' 
                      ? 'Tidak ada koneksi internet. Menggunakan mode offline.'
                      : 'Mode offline aktif. Data akan disinkronkan saat online.'}
                  </Text>
                </View>
              )}

              {error && (
                <Text style={styles.errorText}>{error}</Text>
              )}

              <Button
                mode="contained"
                onPress={handleSubmit(onSubmit)}
                style={[
                  styles.button,
                  (offlineMode || networkStatus === 'offline') && styles.offlineButton
                ]}
                disabled={isLoading}
              >
                {getLoginButtonText()}
              </Button>

              {/* Alternative Login Options */}
              {biometricSupported && quickLoginEmail && (
                <>
                  <Divider style={styles.divider} />
                  <Button
                    mode="outlined"
                    icon="fingerprint"
                    onPress={handleBiometricLogin}
                    style={styles.biometricButton}
                    disabled={isLoading}
                  >
                    Login dengan Biometrik
                  </Button>
                </>
              )}
            </Card.Content>
          </Card>

          {/* Status Information */}
          <Card style={styles.infoCard}>
            <Card.Content>
              <Text style={styles.infoTitle}>Status Sistem</Text>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Koneksi:</Text>
                <Text style={[styles.infoValue, { color: getNetworkStatusColor() }]}>
                  {getNetworkStatusText()}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Mode:</Text>
                <Text style={styles.infoValue}>
                  {offlineMode || networkStatus === 'offline' ? 'Offline' : 'Online'}
                </Text>
              </View>
              {biometricSupported && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Biometrik:</Text>
                  <Text style={styles.infoValue}>Tersedia</Text>
                </View>
              )}
            </Card.Content>
          </Card>

          <Text style={styles.footerText}>
            Version 1.0.0 - Agrinova Mobile
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  content: {
    padding: 20,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    textAlign: 'center',
    marginBottom: 8,
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2e7d32',
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: 16,
    fontSize: 16,
    color: '#666',
  },
  statusContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  statusChip: {
    alignSelf: 'center',
  },
  statusText: {
    color: 'white',
    fontWeight: 'bold',
  },
  quickLoginCard: {
    marginBottom: 16,
    backgroundColor: '#e8f5e8',
  },
  quickLoginHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  quickLoginTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2e7d32',
  },
  quickLoginButton: {
    padding: 12,
    backgroundColor: 'white',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2e7d32',
  },
  quickLoginEmail: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2e7d32',
  },
  quickLoginSubtext: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  card: {
    marginBottom: 16,
  },
  offlineModeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#fff3e0',
    borderRadius: 8,
  },
  offlineModeLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#e65100',
  },
  input: {
    marginBottom: 8,
  },
  offlineAvailableText: {
    color: '#4caf50',
    fontSize: 12,
    marginBottom: 16,
  },
  offlineInfoContainer: {
    backgroundColor: '#e3f2fd',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  offlineInfoText: {
    color: '#1976d2',
    fontSize: 14,
    textAlign: 'center',
  },
  button: {
    marginTop: 16,
    paddingVertical: 8,
  },
  offlineButton: {
    backgroundColor: '#ff9800',
  },
  divider: {
    marginVertical: 16,
  },
  biometricButton: {
    marginTop: 8,
  },
  infoCard: {
    marginBottom: 16,
    backgroundColor: '#fafafa',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#333',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 14,
    color: '#666',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  errorText: {
    color: '#d32f2f',
    fontSize: 12,
    marginBottom: 8,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 12,
    color: '#999',
    marginTop: 8,
  },
});