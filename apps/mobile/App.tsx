import React, { useEffect, useState } from 'react';
import { StatusBar, Alert, AppState, AppStateStatus } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { Provider as PaperProvider } from 'react-native-paper';
import SplashScreen from 'react-native-splash-screen';

// Store and Services
import { useAuthStore } from './src/store/authStore';
import { useSyncStore } from './src/store/syncStore';
import { initializeDatabase } from './src/services/storage/database';
import { SyncEngine } from './src/services/sync/syncEngine';
import { NetworkStatusService } from './src/services/network/networkStatusService';
import { FirebaseService } from './src/services/notification/firebaseService';
import { BiometricAuthService } from './src/services/auth/biometricAuthService';
import { MasterDataSyncService } from './src/services/sync/masterDataSyncService';

// Components
import { AppNavigator } from './src/navigation/AppNavigator';
import { OfflineBanner } from './src/components/common/OfflineBanner';
import { SyncStatusIndicator } from './src/components/common/SyncStatusIndicator';
import { LoadingScreen } from './src/components/common/LoadingScreen';
import { ErrorBoundary } from './src/components/common/ErrorBoundary';

// Theme
import { theme } from './src/theme/theme';

const App: React.FC = () => {
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  
  const { initializeAuth, restoreOfflineSession } = useAuthStore();
  const { initializeSync, startPeriodicSync } = useSyncStore();

  useEffect(() => {
    initializeApp();
    
    // Handle app state changes for sync optimization
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        // Resume sync when app becomes active
        SyncEngine.resumeSync();
        FirebaseService.refreshFCMToken();
      } else if (nextAppState === 'background') {
        // Optimize for background
        SyncEngine.pauseSync();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    
    return () => {
      subscription.remove();
    };
  }, []);

  const initializeApp = async () => {
    try {
      console.log('🚀 Initializing Agrinova Mobile...');
      
      // 1. Initialize SQLite Database
      await initializeDatabase();
      console.log('✅ Database initialized');

      // 2. Initialize Network Status Service
      await NetworkStatusService.initialize();
      console.log('✅ Network service initialized');

      // 3. Initialize Firebase Services
      await FirebaseService.initialize();
      console.log('✅ Firebase service initialized');

      // 4. Initialize Biometric Authentication
      await BiometricAuthService.initialize();
      console.log('✅ Biometric auth service initialized');

      // 5. Initialize Auth Store and check for cached sessions
      await initializeAuth();
      console.log('✅ Auth store initialized');

      // 6. Restore offline session if available
      await restoreOfflineSession();
      console.log('✅ Offline session checked');

      // 7. Initialize Sync Services
      await initializeSync();
      console.log('✅ Sync services initialized');

      // 8. Start Master Data Sync (critical for offline operation)
      await MasterDataSyncService.syncCriticalData();
      console.log('✅ Critical master data synced');

      // 9. Start periodic sync
      startPeriodicSync();
      console.log('✅ Periodic sync started');

      // 10. Setup push notifications
      await FirebaseService.setupPushNotifications();
      console.log('✅ Push notifications configured');

      console.log('🎉 Agrinova Mobile initialized successfully');
      
    } catch (error) {
      console.error('❌ App initialization failed:', error);
      setInitError(error instanceof Error ? error.message : 'Unknown initialization error');
      
      Alert.alert(
        'Initialization Error',
        'Failed to initialize app. Some features may not work properly.',
        [
          { text: 'Retry', onPress: () => initializeApp() },
          { text: 'Continue Anyway', onPress: () => setIsInitializing(false) }
        ]
      );
    } finally {
      setIsInitializing(false);
      SplashScreen.hide();
    }
  };

  // Show loading screen during initialization
  if (isInitializing) {
    return <LoadingScreen message="Initializing Agrinova..." />;
  }

  // Show error screen if initialization failed critically
  if (initError && initError.includes('Database')) {
    return (
      <LoadingScreen 
        message="Database Error" 
        error={initError}
        onRetry={() => {
          setInitError(null);
          setIsInitializing(true);
          initializeApp();
        }}
      />
    );
  }

  return (
    <ErrorBoundary>
      <PaperProvider theme={theme}>
        <NavigationContainer>
          <StatusBar 
            barStyle="light-content" 
            backgroundColor={theme.colors.primary}
          />
          
          {/* Offline Status Banner */}
          <OfflineBanner />
          
          {/* Main Navigation */}
          <AppNavigator />
          
          {/* Sync Status Indicator */}
          <SyncStatusIndicator />
        </NavigationContainer>
      </PaperProvider>
    </ErrorBoundary>
  );
};

export default App;