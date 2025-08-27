'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, AuthSession } from '@/types/auth';
import { authService } from '@/lib/auth/auth-service';
import apiClient from '@/lib/api/client';
import { secureTokenStorage } from '@/lib/auth/secure-storage';
import { tokenRefreshManager } from '@/lib/auth/token-refresh-manager';
import { StorageMigration } from '@/lib/auth/storage-migration';
import { runtimeConfig } from '@/lib/config/runtime-config';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isApiOnline: boolean;
  login: (authSession: AuthSession) => void;
  logout: () => Promise<void>;
  updateProfile: (userData: Partial<User>) => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  isApiOnline: false,
  login: () => {},
  logout: async () => {},
  updateProfile: async () => {},
  refreshSession: async () => false,
});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isApiOnline, setIsApiOnline] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  
  // Environment-based storage strategy
  const useSecureStorage = process.env.NODE_ENV === 'production' || runtimeConfig.useSecureStorage;

  // Check API health status
  const checkApiHealth = useCallback(async () => {
    try {
      const isOnline = await authService.checkApiHealth();
      console.log('API Health Check Result:', isOnline);
      setIsApiOnline(isOnline);
      return isOnline;
    } catch (error) {
      console.error('API Health Check Error:', error);
      setIsApiOnline(false);
      return false;
    }
  }, []);

  // Validate and restore session from stored tokens (simplified)
  const validateStoredSession = useCallback(async () => {
    try {
      console.log('🔍 validateStoredSession called - API online:', isApiOnline);
      
      // If API is not online, use localStorage session only
      if (!isApiOnline) {
        const storedAuth = localStorage.getItem('agrinova_auth');
        if (storedAuth) {
          try {
            const authSession: AuthSession = JSON.parse(storedAuth);
            if (new Date() < new Date(authSession.expiresAt)) {
              console.log('✅ Offline: Using valid localStorage session');
              return authSession.user;
            } else {
              console.log('❌ Offline: Session expired, clearing');
              localStorage.removeItem('agrinova_auth');
            }
          } catch (error) {
            console.error('Error parsing stored auth session:', error);
            localStorage.removeItem('agrinova_auth');
          }
        }
        return null;
      }

      // API is online - validate with API
      if (!apiClient.hasValidToken()) {
        console.log('❌ No valid API token');
        return null;
      }

      const { isValid, user: validatedUser } = await authService.validateSession();
      
      if (isValid && validatedUser) {
        console.log('✅ API validation successful');
        return validatedUser;
      }

      console.log('❌ API validation failed, clearing tokens');
      apiClient.clearAuthTokens();
      return null;
    } catch (error) {
      console.error('Error validating stored session:', error);
      apiClient.clearAuthTokens();
      return null;
    }
  }, [isApiOnline]);

  // Initialize authentication state - run only once on mount
  useEffect(() => {
    const initializeAuth = async () => {
      setIsLoading(true);

      // Prevent accessing localStorage during SSR
      if (typeof window === 'undefined') {
        setIsLoading(false);
        return;
      }

      // Set mounted state
      setIsMounted(true);

      try {
        // Run storage migration before anything else
        console.log('🔄 Checking storage migration...');
        if (StorageMigration.needsMigration()) {
          StorageMigration.migrateToSecureStorage();
        }

        console.log('🔍 Auth initialization - Storage mode:', useSecureStorage ? 'SECURE' : 'DEVELOPMENT');
        
        // Step 1: Try to restore user from stored tokens/session
        let validatedUser = null;
        let hasValidTokens = false;
        
        if (useSecureStorage) {
          // Production: Check secure storage first
          console.log('🔒 Checking secure storage...');
          const token = secureTokenStorage.getAccessToken();
          
          if (token && !secureTokenStorage.isTokenExpired()) {
            console.log('✅ Valid secure tokens found');
            hasValidTokens = true;
            
            // Try to get user data from localStorage fallback (user data is always stored there)
            try {
              const storedAuth = localStorage.getItem('agrinova_auth');
              if (storedAuth) {
                const authSession: AuthSession = JSON.parse(storedAuth);
                if (new Date() < new Date(authSession.expiresAt)) {
                  validatedUser = authSession.user;
                  console.log('✅ User data restored from localStorage:', validatedUser.email);
                } else {
                  console.log('❌ Auth session expired, clearing');
                  localStorage.removeItem('agrinova_auth');
                }
              }
            } catch (error) {
              console.error('Error parsing localStorage auth session:', error);
              localStorage.removeItem('agrinova_auth');
            }
          } else {
            console.log('❌ No valid secure tokens');
            secureTokenStorage.clearTokens();
          }
        } else {
          // Development: Check localStorage
          console.log('🔓 Checking localStorage...');
          const storedAuth = localStorage.getItem('agrinova_auth');
          
          if (storedAuth) {
            try {
              const authSession: AuthSession = JSON.parse(storedAuth);
              
              if (new Date() < new Date(authSession.expiresAt)) {
                console.log('✅ Valid localStorage session found');
                validatedUser = authSession.user;
                hasValidTokens = !!(authSession.accessToken && authSession.refreshToken);
                
                // Set tokens in API client for localStorage mode
                if (hasValidTokens) {
                  apiClient.setAuthTokens(authSession.accessToken, authSession.refreshToken);
                }
              } else {
                console.log('❌ Session expired, clearing localStorage');
                localStorage.removeItem('agrinova_auth');
              }
            } catch (error) {
              console.error('Error parsing stored auth session:', error);
              localStorage.removeItem('agrinova_auth');
            }
          }
        }
        
        // Step 2: If we have user and tokens, try API validation (if available)
        if (validatedUser && hasValidTokens) {
          console.log('✅ Auth Provider: User and tokens found, setting user:', validatedUser.email, validatedUser.role);
          setUser(validatedUser);
          
          // Check API health and start monitoring in background
          const checkAndStartMonitoring = async () => {
            try {
              const apiIsOnline = await checkApiHealth();
              console.log('🌐 API Status:', apiIsOnline ? 'ONLINE' : 'OFFLINE');
              
              if (apiIsOnline) {
                // Optionally validate session with API (non-blocking)
                try {
                  const { isValid, user: apiUser } = await authService.validateSession();
                  if (isValid && apiUser) {
                    console.log('✅ API session validation successful');
                    // Update user with latest data from API
                    setUser(apiUser);
                  } else {
                    console.warn('⚠️ API session validation failed, keeping local session');
                  }
                } catch (error) {
                  console.warn('⚠️ API validation error, keeping local session:', error.message);
                }
                
                // Start appropriate session monitoring
                if (useSecureStorage) {
                  console.log('🔄 Starting token auto-refresh manager');
                  tokenRefreshManager.startAutoRefresh(() => {
                    console.log('Token expired via auto-refresh, logging out...');
                    logout('Token expired via auto-refresh');
                  });
                } else {
                  console.log('🔍 Starting traditional session check');
                  authService.startSessionCheck(() => {
                    console.log('Session expired, logging out...');
                    logout('Session expired via traditional check');
                  });
                }
              } else {
                console.log('📱 API offline, using offline session only');
              }
            } catch (error) {
              console.error('❌ Error in API health check/monitoring setup:', error);
            }
          };
          
          // Start monitoring in background (non-blocking)
          checkAndStartMonitoring();
          
        } else if (validatedUser && !hasValidTokens) {
          console.log('⚠️ User data found but no valid tokens, clearing session');
          localStorage.removeItem('agrinova_auth');
          secureTokenStorage.clearTokens();
          setUser(null);
        } else {
          console.log('❌ No valid session found');
        }
        
      } catch (error) {
        console.error('❌ Error initializing auth:', error);
        // Clear any potentially corrupted state
        localStorage.removeItem('agrinova_auth');
        secureTokenStorage.clearTokens();
      } finally {
        console.log('🔄 Auth Provider: Initialization complete, isLoading set to false');
        setIsLoading(false);
      }
    };

    initializeAuth();

    // Periodic API health check (every 30 seconds)
    const healthCheckInterval = setInterval(checkApiHealth, 30000);

    return () => {
      clearInterval(healthCheckInterval);
      authService.stopSessionCheck();
      tokenRefreshManager.stopAutoRefresh();
    };
  }, []); // Empty dependency array - run only once on mount

  const login = useCallback((authSession: AuthSession) => {
    console.log('🔐 Login callback - setting user:', authSession.user?.email, authSession.user?.role);
    console.log('🔐 Storage mode:', useSecureStorage ? 'SECURE' : 'DEVELOPMENT');
    setUser(authSession.user);
    
    // Store tokens in API client (handles secure/dev mode internally)
    if (authSession.accessToken && authSession.refreshToken) {
      console.log('🔑 Storing tokens via API client');
      apiClient.setAuthTokens(
        authSession.accessToken, 
        authSession.refreshToken, 
        authSession.expiresAt.toString()
      );
    } else {
      console.warn('⚠️ Missing tokens in auth session');
    }
    
    // Keep localStorage for user data and backward compatibility
    console.log('💾 Storing auth session in localStorage (user data)');
    localStorage.setItem('agrinova_auth', JSON.stringify(authSession));

    // Start session monitoring based on storage type and API status
    if (isApiOnline) {
      if (useSecureStorage) {
        // Use auto-refresh manager for secure storage
        console.log('🔄 Starting token auto-refresh manager (login)');
        tokenRefreshManager.startAutoRefresh(() => {
          console.log('Token expired via auto-refresh (login), logging out...');
          logout('Token expired via auto-refresh (login)');
        });
      } else {
        // Use traditional session check for development
        console.log('🔍 Starting traditional session check (login)');
        authService.startSessionCheck(() => {
          console.log('Session expired (login), logging out...');
          logout('Session expired (login)');
        });
      }
    } else {
      console.log('📱 API offline (login), skipping session monitoring');
    }
  }, [isApiOnline]);

  const logout = useCallback(async (reason = 'Manual logout') => {
    console.log('🚪 Logout called - Reason:', reason, 'Timestamp:', new Date().toLocaleTimeString());
    console.trace('Logout stack trace'); // This will show who called logout
    
    try {
      // Only call API logout if API is online
      if (isApiOnline) {
        console.log('🌐 Calling API logout...');
        await authService.logout();
      }
    } catch (error) {
      console.error('Error during logout:', error);
    } finally {
      // Clear local state regardless of API call result
      console.log('🧹 Clearing authentication state...');
      setUser(null);
      apiClient.clearAuthTokens();
      localStorage.removeItem('agrinova_auth');
      
      // Stop both session monitoring methods
      authService.stopSessionCheck();
      tokenRefreshManager.stopAutoRefresh();
      
      console.log('✅ Logout complete');
    }
  }, [isApiOnline]);

  const updateProfile = useCallback(async (userData: Partial<User>) => {
    if (!user) {
      throw new Error('No user logged in');
    }

    try {
      if (isApiOnline) {
        // Call API to update profile
        const response = await authService.updateProfile(userData);
        
        if (response.success && response.data) {
          const updatedUser = response.data;
          setUser(updatedUser);

          // Update localStorage session for backward compatibility
          const storedAuth = localStorage.getItem('agrinova_auth');
          if (storedAuth) {
            const authSession: AuthSession = JSON.parse(storedAuth);
            const updatedSession = {
              ...authSession,
              user: updatedUser
            };
            localStorage.setItem('agrinova_auth', JSON.stringify(updatedSession));
          }
        } else {
          throw new Error(response.message || 'Gagal memperbarui profil');
        }
      } else {
        // Offline mode: update localStorage directly
        const updatedUser = { ...user, ...userData };
        setUser(updatedUser);

        // Update localStorage session
        const storedAuth = localStorage.getItem('agrinova_auth');
        if (storedAuth) {
          const authSession: AuthSession = JSON.parse(storedAuth);
          const updatedSession = {
            ...authSession,
            user: updatedUser
          };
          localStorage.setItem('agrinova_auth', JSON.stringify(updatedSession));
        }
      }
    } catch (error: any) {
      console.error('Error updating profile:', error);
      throw new Error(error.message || 'Gagal memperbarui profil');
    }
  }, [user, isApiOnline]);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      // If API is not online, try to refresh from localStorage
      if (!isApiOnline) {
        const storedAuth = localStorage.getItem('agrinova_auth');
        if (storedAuth) {
          try {
            const authSession: AuthSession = JSON.parse(storedAuth);
            
            // Check if session is still valid
            if (new Date() < new Date(authSession.expiresAt)) {
              setUser(authSession.user);
              return true;
            }
          } catch (error) {
            console.error('Error parsing stored auth session during refresh:', error);
          }
        }
        return false;
      }

      const { isValid, user: refreshedUser } = await authService.validateSession();
      
      if (isValid && refreshedUser) {
        setUser(refreshedUser);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Error refreshing session:', error);
      return false;
    }
  }, [isApiOnline]);

  const isAuthenticated = user !== null;
  
  // Debug logging for auth state changes
  useEffect(() => {
    console.log('🔐 Auth State Update:', {
      isLoading,
      isAuthenticated,
      user: user?.email || null,
      role: user?.role || null,
      timestamp: new Date().toLocaleTimeString()
    });
    
    // Extra debugging for unexpected state changes
    if (!isLoading && !isAuthenticated && user === null) {
      console.log('⚠️ User became null - checking storage states...');
      
      // Check what's in storage
      const localAuth = localStorage.getItem('agrinova_auth');
      const secureToken = useSecureStorage ? secureTokenStorage.getAccessToken() : null;
      const regularToken = localStorage.getItem('agrinova_access_token');
      
      console.log('📱 Storage debug:', {
        hasLocalAuth: !!localAuth,
        hasSecureToken: !!secureToken,
        hasRegularToken: !!regularToken,
        useSecureStorage,
        localAuthData: localAuth ? JSON.parse(localAuth).user?.email : null
      });
    }
  }, [isLoading, isAuthenticated, user, useSecureStorage]);

  return (
    <AuthContext.Provider 
      value={{ 
        user, 
        isLoading, 
        isAuthenticated, 
        isApiOnline, 
        login, 
        logout, 
        updateProfile, 
        refreshSession 
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}