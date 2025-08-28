import NetInfo from '@react-native-community/netinfo';
import { SyncEngine } from './syncEngine';

export const setupNetworkListener = (): void => {
  const syncEngine = SyncEngine.getInstance();
  
  NetInfo.addEventListener((state) => {
    console.log('Network state changed:', {
      isConnected: state.isConnected,
      isInternetReachable: state.isInternetReachable,
      type: state.type
    });

    if (state.isConnected && state.isInternetReachable) {
      console.log('Network available, starting sync...');
      syncEngine.startSync();
    }
  });

  // Initialize sync engine
  syncEngine.initialize();
};