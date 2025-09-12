'use client';

import { useMutation, useLazyQuery } from '@apollo/client/react';
import { 
  LOGIN_MUTATION,
  ENHANCED_LOGIN_MUTATION, 
  LOGOUT_MUTATION, 
  ME_QUERY,
  REFRESH_TOKEN_MUTATION,
  ENHANCED_REFRESH_TOKEN_MUTATION,
  type AuthPayload 
} from '@/lib/apollo/queries/auth';
import graphQLAuthService from '@/lib/auth/graphql-auth-service';
import { LoginFormData, LoginResponse } from '@/types/auth';
import { toast } from 'sonner';

export function useGraphQLAuth() {
  // Mutations
  const [loginMutation, { loading: loginLoading }] = useMutation(LOGIN_MUTATION, {
    errorPolicy: 'all',
  });

  const [enhancedLoginMutation, { loading: enhancedLoginLoading }] = useMutation(ENHANCED_LOGIN_MUTATION, {
    errorPolicy: 'all',
  });

  const [logoutMutation, { loading: logoutLoading }] = useMutation(LOGOUT_MUTATION, {
    errorPolicy: 'all',
  });

  const [refreshTokenMutation] = useMutation(REFRESH_TOKEN_MUTATION, {
    errorPolicy: 'all',
  });

  const [enhancedRefreshTokenMutation] = useMutation(ENHANCED_REFRESH_TOKEN_MUTATION, {
    errorPolicy: 'all',
  });

  // Queries
  const [getMeQuery, { loading: meLoading }] = useLazyQuery(ME_QUERY, {
    errorPolicy: 'all',
    fetchPolicy: 'network-only', // Always fetch fresh data
  });

  // Login function using basic GraphQL mutation
  const login = async (data: LoginFormData): Promise<LoginResponse> => {
    console.log('🔍 [useGraphQLAuth] Starting login process');
    
    try {
      const result = await graphQLAuthService.login(data, loginMutation);
      
      if (result.success) {
        toast.success(result.message);
        console.log('✅ [useGraphQLAuth] Login successful');
      } else {
        toast.error(result.message);
        console.log('❌ [useGraphQLAuth] Login failed:', result.message);
      }
      
      return result;
    } catch (error: any) {
      console.error('❌ [useGraphQLAuth] Login error:', error);
      const errorMessage = error.message || 'Login gagal. Silakan coba lagi.';
      toast.error(errorMessage);
      
      return {
        success: false,
        message: errorMessage,
      };
    }
  };

  // Enhanced login function with profile data
  const enhancedLogin = async (data: LoginFormData): Promise<LoginResponse> => {
    console.log('🔍 [useGraphQLAuth] Starting enhanced login process');
    
    try {
      const result = await graphQLAuthService.login(data, enhancedLoginMutation);
      
      if (result.success) {
        toast.success(result.message);
        console.log('✅ [useGraphQLAuth] Enhanced login successful');
      } else {
        toast.error(result.message);
        console.log('❌ [useGraphQLAuth] Enhanced login failed:', result.message);
      }
      
      return result;
    } catch (error: any) {
      console.error('❌ [useGraphQLAuth] Enhanced login error:', error);
      const errorMessage = error.message || 'Login gagal. Silakan coba lagi.';
      toast.error(errorMessage);
      
      return {
        success: false,
        message: errorMessage,
      };
    }
  };

  // Logout function
  const logout = async (): Promise<{ success: boolean; message: string }> => {
    console.log('🔍 [useGraphQLAuth] Starting logout process');
    
    try {
      const result = await graphQLAuthService.logout(logoutMutation);
      
      if (result.success) {
        toast.success(result.message);
        console.log('✅ [useGraphQLAuth] Logout successful');
      }
      
      return result;
    } catch (error: any) {
      console.error('❌ [useGraphQLAuth] Logout error:', error);
      const errorMessage = error.message || 'Logout berhasil.';
      
      // Even if logout fails on server, clear client session
      return {
        success: true,
        message: errorMessage,
      };
    }
  };

  // Check authentication status
  const checkAuth = async (): Promise<boolean> => {
    console.log('🔍 [useGraphQLAuth] Checking authentication status');
    
    try {
      const isAuthenticated = await graphQLAuthService.checkAuth(getMeQuery);
      console.log('🔍 [useGraphQLAuth] Authentication status:', isAuthenticated);
      return isAuthenticated;
    } catch (error: any) {
      console.error('❌ [useGraphQLAuth] Auth check error:', error);
      return false;
    }
  };

  // Refresh token silently
  const refreshToken = async (): Promise<boolean> => {
    console.log('🔍 [useGraphQLAuth] Refreshing token');
    
    try {
      const currentSession = graphQLAuthService.getCurrentSession();
      if (!currentSession?.refreshToken) {
        console.log('❌ [useGraphQLAuth] No refresh token available');
        return false;
      }

      const { data } = await refreshTokenMutation({
        variables: { refreshToken: currentSession.refreshToken }
      });

      if (data && data.refreshToken) {
        const authPayload = data.refreshToken;
        
        // Update tokens in Apollo Client
        const { updateAuthToken } = await import('@/lib/apollo/client');
        updateAuthToken(authPayload.accessToken);
        
        // Update session with new tokens
        const updatedSession = {
          ...currentSession,
          accessToken: authPayload.accessToken,
          refreshToken: authPayload.refreshToken,
          expiresAt: new Date(authPayload.expiresAt),
          refreshExpiresAt: new Date(authPayload.refreshExpiresAt),
        };
        
        graphQLAuthService.updateCurrentSession(updatedSession);
        
        console.log('✅ [useGraphQLAuth] Token refreshed successfully');
        return true;
      }
      
      console.log('❌ [useGraphQLAuth] Token refresh failed - no data');
      return false;
    } catch (error: any) {
      console.error('❌ [useGraphQLAuth] Token refresh error:', error);
      return false;
    }
  };

  // Enhanced refresh token with profile data
  const enhancedRefreshToken = async (): Promise<boolean> => {
    console.log('🔍 [useGraphQLAuth] Enhanced token refresh');
    
    try {
      const currentSession = graphQLAuthService.getCurrentSession();
      if (!currentSession?.refreshToken) {
        console.log('❌ [useGraphQLAuth] No refresh token available');
        return false;
      }

      const { data } = await enhancedRefreshTokenMutation({
        variables: { refreshToken: currentSession.refreshToken }
      });

      if (data && data.enhancedRefreshToken) {
        const authPayload = data.enhancedRefreshToken;
        
        // Update tokens in Apollo Client
        const { updateAuthToken } = await import('@/lib/apollo/client');
        updateAuthToken(authPayload.accessToken);
        
        // Update session with new tokens and profile data
        const updatedSession = {
          ...currentSession,
          user: {
            ...authPayload.user,
            lastLogin: currentSession.user.lastLogin,
            permissions: currentSession.user.permissions,
          },
          accessToken: authPayload.accessToken,
          refreshToken: authPayload.refreshToken,
          expiresAt: new Date(authPayload.expiresAt),
          refreshExpiresAt: new Date(authPayload.refreshExpiresAt),
        };
        
        graphQLAuthService.updateCurrentSession(updatedSession);
        
        console.log('✅ [useGraphQLAuth] Enhanced token refresh successful');
        return true;
      }
      
      console.log('❌ [useGraphQLAuth] Enhanced token refresh failed - no data');
      return false;
    } catch (error: any) {
      console.error('❌ [useGraphQLAuth] Enhanced token refresh error:', error);
      return false;
    }
  };

  // Get current user session
  const getCurrentSession = () => {
    return graphQLAuthService.getCurrentSession();
  };

  // Get current user data
  const getCurrentUser = () => {
    const session = graphQLAuthService.getCurrentSession();
    return session?.user || null;
  };

  // Check if user is authenticated
  const isAuthenticated = () => {
    const session = graphQLAuthService.getCurrentSession();
    return session?.isAuthenticated && session.expiresAt > new Date() || false;
  };

  return {
    // Basic functions
    login,
    logout,
    checkAuth,
    refreshToken,
    
    // Enhanced functions with profile data
    enhancedLogin,
    enhancedRefreshToken,
    
    // Session management
    getCurrentSession,
    getCurrentUser,
    isAuthenticated,
    
    // Loading states
    loading: loginLoading || logoutLoading || meLoading,
    loginLoading,
    enhancedLoginLoading,
    logoutLoading,
    meLoading,
    
    // GraphQL service instance (for advanced usage)
    authService: graphQLAuthService,
  };
}