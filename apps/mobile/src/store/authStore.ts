import { create } from 'zustand';
import NetInfo from '@react-native-community/netinfo';
import { User, LoginRequest } from '../../../domains/auth/entities/User';
import { ApiService } from '../services/api/apiService';
import { StorageService } from '../services/storage/storageService';
import { OfflineAuthService } from '../services/auth/offlineAuthService';
import { LoginTrackingService } from '../services/auth/loginTrackingService';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  isOfflineMode: boolean;
  isNetworkAvailable: boolean;
  lastOfflineUser: string | null;
  
  login: (credentials: LoginRequest) => Promise<void>;
  loginOffline: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  checkAuthStatus: () => Promise<void>;
  checkOfflineAuthAvailability: (email: string) => Promise<boolean>;
  getLastOfflineUser: () => Promise<void>;
  clearError: () => void;
  setNetworkStatus: (isAvailable: boolean) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
  isOfflineMode: false,
  isNetworkAvailable: true,
  lastOfflineUser: null,

  login: async (credentials: LoginRequest) => {
    set({ isLoading: true, error: null });
    
    try {
      // Check network connectivity
      const netInfo = await NetInfo.fetch();
      const isOnline = netInfo.isConnected && netInfo.isInternetReachable;
      
      if (isOnline) {
        // Online login
        const response = await ApiService.login(credentials);
        
        await StorageService.setAuthToken(response.token);
        await StorageService.setUserData(response.user);
        
        // Cache credentials for offline use
        await OfflineAuthService.cacheCredentials(
          credentials.email,
          credentials.password,
          response.user
        );

        // Start login tracking session
        await LoginTrackingService.startSession(
          response.user,
          false,
          LoginTrackingService.getDeviceInfo()
        );
        
        set({ 
          user: response.user, 
          isAuthenticated: true, 
          isLoading: false,
          isOfflineMode: false,
          isNetworkAvailable: true
        });
      } else {
        // Try offline login
        const offlineResult = await OfflineAuthService.authenticateOffline(credentials);
        
        if (offlineResult.success && offlineResult.user) {
          await StorageService.setUserData(offlineResult.user);

          // Start offline login tracking session
          await LoginTrackingService.startSession(
            offlineResult.user,
            true,
            LoginTrackingService.getDeviceInfo()
          );
          
          set({ 
            user: offlineResult.user, 
            isAuthenticated: true, 
            isLoading: false,
            isOfflineMode: true,
            isNetworkAvailable: false
          });
        } else {
          throw new Error(offlineResult.error || 'Offline authentication failed');
        }
      }
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Login failed',
        isLoading: false,
        isOfflineMode: false
      });
      throw error;
    }
  },

  loginOffline: async (credentials: LoginRequest) => {
    set({ isLoading: true, error: null });
    
    try {
      const offlineResult = await OfflineAuthService.authenticateOffline(credentials);
      
      if (offlineResult.success && offlineResult.user) {
        await StorageService.setUserData(offlineResult.user);

        // Start offline login tracking session
        await LoginTrackingService.startSession(
          offlineResult.user,
          true,
          LoginTrackingService.getDeviceInfo()
        );
        
        set({ 
          user: offlineResult.user, 
          isAuthenticated: true, 
          isLoading: false,
          isOfflineMode: true
        });
      } else {
        throw new Error(offlineResult.error || 'Offline authentication failed');
      }
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Offline login failed',
        isLoading: false 
      });
      throw error;
    }
  },

  logout: async () => {
    set({ isLoading: true });
    
    const { isOfflineMode } = get();
    
    try {
      if (!isOfflineMode) {
        await ApiService.logout();
      }
    } catch (error) {
      console.error('Logout API call failed:', error);
    } finally {
      // End login tracking session
      await LoginTrackingService.endSession();

      await StorageService.removeAuthToken();
      await StorageService.removeUserData();
      
      // Note: We don't clear cached credentials on logout to allow offline access
      // Only clear them on explicit user request or security issues
      
      set({ 
        user: null, 
        isAuthenticated: false, 
        isLoading: false,
        isOfflineMode: false
      });
    }
  },

  checkAuthStatus: async () => {
    set({ isLoading: true });
    
    try {
      const token = await StorageService.getAuthToken();
      const userData = await StorageService.getUserData();
      
      // Check network status
      const netInfo = await NetInfo.fetch();
      const isNetworkAvailable = netInfo.isConnected && netInfo.isInternetReachable;
      
      if (token && userData) {
        set({ 
          user: userData, 
          isAuthenticated: true, 
          isLoading: false,
          isNetworkAvailable,
          isOfflineMode: !isNetworkAvailable
        });
      } else {
        set({ 
          user: null, 
          isAuthenticated: false, 
          isLoading: false,
          isNetworkAvailable,
          isOfflineMode: false
        });
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      set({ 
        user: null, 
        isAuthenticated: false, 
        isLoading: false,
        isOfflineMode: false
      });
    }
  },

  checkOfflineAuthAvailability: async (email: string) => {
    return await OfflineAuthService.isOfflineAuthAvailable(email);
  },

  getLastOfflineUser: async () => {
    try {
      const lastUser = await OfflineAuthService.getLastOfflineUser();
      set({ lastOfflineUser: lastUser });
    } catch (error) {
      console.error('Failed to get last offline user:', error);
    }
  },

  setNetworkStatus: (isAvailable: boolean) => {
    set({ 
      isNetworkAvailable: isAvailable,
      isOfflineMode: !isAvailable && get().isAuthenticated
    });
  },

  clearError: () => set({ error: null }),
}));