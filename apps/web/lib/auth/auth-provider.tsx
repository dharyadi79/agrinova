'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, AuthSession } from '@/types/auth';
import { GraphQLOnlyAuthService } from '@/lib/auth/graphql-only-auth-service';
import { UpdateUserProfileInput, ChangePasswordInput } from '@/lib/apollo/queries/auth';
import { useApolloClient } from '@apollo/client/react';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (authSession: AuthSession) => void;
  logout: () => Promise<void>;
  updateProfile: (userData: Partial<User>) => Promise<void>;
  updateUserProfile: (input: UpdateUserProfileInput) => Promise<{ success: boolean; user?: User; message: string }>;
  changePassword: (input: ChangePasswordInput) => Promise<{ success: boolean; message: string }>;
  logoutAllDevices: () => Promise<{ success: boolean; message: string }>;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  login: () => {},
  logout: async () => {},
  updateProfile: async () => {},
  updateUserProfile: async () => ({ success: false, message: 'Not implemented' }),
  changePassword: async () => ({ success: false, message: 'Not implemented' }),
  logoutAllDevices: async () => ({ success: false, message: 'Not implemented' }),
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
  const [isMounted, setIsMounted] = useState(false);
  const apolloClient = useApolloClient();
  
  // Initialize GraphQL-only auth service
  const [graphQLAuthService] = useState(() => {
    const service = new GraphQLOnlyAuthService(apolloClient);
    return service;
  });
  
  // Debug configuration setup
  React.useEffect(() => {
    console.log('🔍 Auth Provider Configuration:', {
      nodeEnv: process.env.NODE_ENV,
      authMode: 'GRAPHQL_ONLY'
    });
  }, []);

  console.log('AuthProvider component rendering');


  // Check if current route is public (no authentication required)
  const isPublicRoute = useCallback(() => {
    if (typeof window === 'undefined') return false;
    const pathname = window.location.pathname;
    const publicRoutes = ['/login', '/change-password', '/forgot-password', '/reset-password'];
    return publicRoutes.some(route => pathname.startsWith(route));
  }, []);

  // Simplified session restoration using pure GraphQL authentication
  const restoreSessionFromGraphQL = useCallback(async () => {
    try {
      // Skip authentication checks on public routes (like login page)
      if (isPublicRoute()) {
        console.log('🔍 [AuthProvider] On public route - skipping authentication check');
        return null;
      }

      console.log('🚀 [AuthProvider] Starting GraphQL session restoration...');
      
      // Step 1: Check for existing cached session first (fast path)
      const currentSession = graphQLAuthService.getCurrentSession();
      if (currentSession?.user && currentSession.expiresAt > new Date()) {
        console.log('✅ [AuthProvider] Valid cached session found:', currentSession.user.email);
        return currentSession.user;
      }
      
      // Step 2: Check for session tokens
      if (typeof window !== 'undefined') {
        console.log('🔍 [AuthProvider] Checking for session tokens...');
        
        const storedTokens = localStorage.getItem('refreshToken');
        const hasTokens = !!storedTokens;
        
        console.log('🍪 [AuthProvider] Token detection:', {
          hasTokens,
          tokenPreview: storedTokens ? storedTokens.substring(0, 20) + '...' : 'None'
        });
        
        if (hasTokens) {
          console.log('🍪 [AuthProvider] Session tokens found, validating with GraphQL API...');
          
          // Make API call to validate session and get user data
          try {
            const isAuthenticated = await graphQLAuthService.checkAuth();
            if (isAuthenticated) {
              const validatedSession = graphQLAuthService.getCurrentSession();
              if (validatedSession?.user) {
                console.log('✅ [AuthProvider] Session validated successfully:', validatedSession.user.email);
                return validatedSession.user;
              }
            }
          } catch (apiError) {
            console.warn('⚠️ [AuthProvider] API validation failed:', apiError.message);
            return null;
          }
        } else {
          console.log('❌ [AuthProvider] No session tokens found');
        }
      }
      
      console.log('❌ [AuthProvider] No valid session found');
      return null;
      
    } catch (error) {
      console.error('❌ [AuthProvider] Session restoration error:', {
        message: error.message,
        name: error.name
      });
      return null;
    }
  }, [isPublicRoute, graphQLAuthService]);

  // CRITICAL FIX: Enhanced initialization with improved session restoration
  useEffect(() => {
    console.log('🔄 [AuthProvider] Initializing authentication...');
    
    const initializeAuth = async () => {
      setIsLoading(true);

      // Prevent accessing window during SSR
      if (typeof window === 'undefined') {
        console.log('🔄 [AuthProvider] SSR mode - skipping initialization');
        setIsLoading(false);
        return;
      }

      setIsMounted(true);
      
      try {
        // Clean up legacy tokens and JWT-related storage
        localStorage.removeItem('agrinova_auth');
        localStorage.removeItem('agrinova_access_token');
        localStorage.removeItem('agrinova_refresh_token');
        localStorage.removeItem('agrinova_session');
        sessionStorage.removeItem('agrinova_jwt_access');
        
        console.log('🚀 [AuthProvider] Starting enhanced session restoration...');
        
        // CRITICAL FIX: Enhanced session cache restoration with proper loading state management
        const cachedSession = graphQLAuthService.getCurrentSession();
        if (cachedSession?.isAuthenticated && cachedSession.expiresAt > new Date()) {
          console.log('⚡ [AuthProvider] Using cached session for immediate restoration');
          setUser(cachedSession.user);
          
          // CRITICAL FIX: Don't set loading=false until background validation completes
          // Background validation with proper loading state management
          try {
            const isValid = await graphQLAuthService.checkAuth();
            if (!isValid) {
              console.log('⚠️ [AuthProvider] Background validation failed, clearing session');
              setUser(null);
            } else {
              console.log('✅ [AuthProvider] Background validation successful, session confirmed');
            }
          } catch (error) {
            console.warn('⚠️ [AuthProvider] Background validation error:', error);
            // Keep user session if it's a network error
            if (error.code !== 'NETWORK_ERROR' && !error.message?.includes('Network')) {
              setUser(null);
            }
          } finally {
            setIsLoading(false); // Only set loading=false after validation completes
          }
          
          return;
        }
        
        // Fallback to full restoration process
        const restoredUser = await restoreSessionFromGraphQL();
        
        if (restoredUser) {
          console.log('✅ [AuthProvider] Session restored successfully:', {
            email: restoredUser.email,
            role: restoredUser.role,
            hasPermissions: !!(restoredUser.permissions?.length)
          });
          setUser(restoredUser);
        } else {
          console.log('❌ [AuthProvider] No valid session found');
          setUser(null);
        }

      } catch (error) {
        console.error('❌ [AuthProvider] Initialization error:', {
          message: error.message,
          name: error.name
        });
        setUser(null);
      } finally {
        setIsLoading(false);
        console.log('✅ [AuthProvider] Initialization complete');
      }
    };

    initializeAuth();

    // Cleanup on unmount
    return () => {
      graphQLAuthService.destroy();
    };
  }, []); // Run only once on mount

  // Method to authenticate users (performs GraphQL API call)
  const authenticate = useCallback(async (loginData: { email: string; password: string; rememberMe?: boolean }) => {
    try {
      console.log('🔐 GraphQL-only login - attempting authentication:', loginData.email);
      
      const response = await graphQLAuthService.login(loginData);
      
      if (response.success && response.data?.user) {
        console.log('✅ GraphQL-only login successful:', response.data.user.email, response.data.user.role);
        setUser(response.data.user);
        return response;
      } else {
        console.log('❌ GraphQL-only login failed:', response.message);
        throw new Error(response.message);
      }
    } catch (error) {
      console.error('❌ Error during GraphQL-only login:', error);
      throw error;
    }
  }, [graphQLAuthService]);

  // Method to set user state after successful authentication (matches interface)
  const login = useCallback((authSession: AuthSession) => {
    console.log('🔐 Setting user state after successful authentication:', authSession.user.email, authSession.user.role);
    setUser(authSession.user);
  }, []);

  const logout = useCallback(async (reason = 'Manual logout') => {
    console.log('🚪 GraphQL-only logout - Reason:', reason, 'Timestamp:', new Date().toLocaleTimeString());
    
    try {
      // Call GraphQL auth service logout
      await graphQLAuthService.logout();
    } catch (error) {
      console.error('❌ Error during GraphQL logout:', error);
    } finally {
      // Clear local state
      console.log('🧹 Clearing authentication state...');
      setUser(null);
      console.log('✅ GraphQL-only logout complete');
    }
  }, [graphQLAuthService]);

  const updateProfile = useCallback(async (userData: Partial<User>) => {
    if (!user) {
      throw new Error('No user logged in');
    }

    try {
      // For now, we'll just update the local state since we don't have a specific GraphQL mutation for this
      const updatedUser = { ...user, ...userData };
      setUser(updatedUser);
      
      // Also update the session in the auth service
      const currentSession = graphQLAuthService.getCurrentSession();
      if (currentSession) {
        graphQLAuthService.updateCurrentSession({
          ...currentSession,
          user: updatedUser
        });
      }
    } catch (error: any) {
      console.error('❌ Error updating profile:', error);
      throw new Error(error.message || 'Gagal memperbarui profil');
    }
  }, [user, graphQLAuthService]);

  const updateUserProfile = useCallback(async (input: UpdateUserProfileInput): Promise<{ success: boolean; user?: User; message: string }> => {
    try {
      const result = await graphQLAuthService.updateProfile(input);
      if (result.success && result.user) {
        setUser(result.user);
      }
      return result;
    } catch (error: any) {
      console.error('❌ Error updating user profile:', error);
      return {
        success: false,
        message: error.message || 'Gagal memperbarui profil'
      };
    }
  }, [graphQLAuthService]);

  const changePassword = useCallback(async (input: ChangePasswordInput): Promise<{ success: boolean; message: string }> => {
    try {
      return await graphQLAuthService.changePassword(input);
    } catch (error: any) {
      console.error('❌ Error changing password:', error);
      return {
        success: false,
        message: error.message || 'Gagal mengubah password'
      };
    }
  }, [graphQLAuthService]);

  const logoutAllDevices = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    try {
      const result = await graphQLAuthService.logoutAllDevices();
      if (result.success) {
        setUser(null);
      }
      return result;
    } catch (error: any) {
      console.error('❌ Error logging out from all devices:', error);
      return {
        success: false,
        message: error.message || 'Gagal logout dari semua perangkat'
      };
    }
  }, [graphQLAuthService]);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      // First check local session
      const currentSession = graphQLAuthService.getCurrentSession();
      if (currentSession?.user) {
        setUser(currentSession.user);
        return true;
      }

      // Only make API call if user explicitly requests refresh
      console.log('🔄 Making API call to refresh session...');
      const isAuthenticated = await graphQLAuthService.checkAuth();
      console.log('🔄 Session refresh result:', isAuthenticated);
      
      if (isAuthenticated) {
        const newSession = graphQLAuthService.getCurrentSession();
        if (newSession?.user) {
          setUser(newSession.user);
          return true;
        } else {
          console.log('❌ Session refresh returned true but no user data found');
        }
      }
      
      return false;
    } catch (error) {
      console.error('❌ Error refreshing GraphQL session:', error);
      return false;
    }
  }, [graphQLAuthService]);

  const isAuthenticated = user !== null;
  
  // Debug logging for auth state changes
  useEffect(() => {
    console.log('🔐 GraphQL-only Auth State Update:', {
      isLoading,
      isAuthenticated,
      user: user?.email || null,
      role: user?.role || null,
      authMethod: 'GRAPHQL_ONLY',
      timestamp: new Date().toLocaleTimeString()
    });
  }, [isLoading, isAuthenticated, user]);

  return (
    <AuthContext.Provider 
      value={{ 
        user, 
        isLoading, 
        isAuthenticated, 
        login, 
        logout, 
        updateProfile, 
        updateUserProfile,
        changePassword,
        logoutAllDevices,
        refreshSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}