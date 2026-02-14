import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { createClient, Client } from 'graphql-ws';
import { getMainDefinition } from '@apollo/client/utilities';
import { split } from '@apollo/client/core';

// Module-level WebSocket client instance for logout handling
let wsClientInstance: Client | null = null;
let logoutListenerRegistered = false;

// Disconnect WebSocket connection (called during logout)
export const disconnectWebSocket = () => {
  if (wsClientInstance) {
    console.log('🔌 [WebSocket] Disconnecting WebSocket due to logout...');
    wsClientInstance.terminate();
    wsClientInstance = null;
  }
};

// Create WebSocket link for GraphQL subscriptions
export const createWebSocketLink = () => {
  if (typeof window === 'undefined') {
    // Return null for SSR - subscriptions won't work on server
    return null;
  }

  // Determine WebSocket URL based on proxy configuration
  let wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080/graphql';

  // If using proxy, we need to handle WebSocket connections specially
  const useProxy = process.env.NEXT_PUBLIC_USE_API_PROXY === 'true';

  if (useProxy) {
    // For WebSocket connections through Next.js proxy, we need special handling
    // Note: This requires additional server configuration or direct connection
    console.log('🔌 [WebSocket] Using proxy configuration:', wsUrl);

    // For now, we'll try to connect directly to the backend for WebSocket
    // because Next.js API routes don't support WebSocket upgrades easily
    const backendHost = window.location.hostname === 'localhost'
      ? 'localhost:8080'
      : `${window.location.hostname}:8080`;

    wsUrl = `ws://${backendHost}/graphql`;
    console.log('🔌 [WebSocket] Falling back to direct WebSocket connection:', wsUrl);
  }

  // Create WebSocket client and store reference for logout handling
  wsClientInstance = createClient({
    url: wsUrl,
    connectionParams: () => {
      // Get auth token from localStorage or cookies
      const token = typeof window !== 'undefined' ? localStorage.getItem('refreshToken') : null;

      return {
        authorization: token ? `Bearer ${token}` : '',
      };
    },
    shouldRetry: () => true,
    retryWait: async (retries) => {
      // Exponential backoff: 1s, 2s, 4s, 8s, max 30s
      const delay = Math.min(1000 * Math.pow(2, retries), 30000);
      await new Promise(resolve => setTimeout(resolve, delay));
    },
    on: {
      error: (error) => {
        console.error('🔌 [WebSocket] GraphQL WebSocket error:', error);
      },
      connected: () => {
        console.log('🔌 [WebSocket] GraphQL WebSocket connected to:', wsUrl);
      },
      closed: () => {
        console.log('🔌 [WebSocket] GraphQL WebSocket disconnected');
      },
    },
  });

  // Register logout event listener (only once)
  if (!logoutListenerRegistered) {
    window.addEventListener('auth:logout', () => {
      console.log('🔌 [WebSocket] Received auth:logout event, terminating connection...');
      disconnectWebSocket();
    });
    logoutListenerRegistered = true;
  }

  return new GraphQLWsLink(wsClientInstance);
};

// Create split link to route subscriptions through WebSocket and queries/mutations through HTTP
export const createSplitLink = (httpLink: any, wsLink: any) => {
  if (!wsLink) {
    // No WebSocket link available (SSR), use only HTTP
    return httpLink;
  }

  return split(
    ({ query }) => {
      const definition = getMainDefinition(query);
      return (
        definition.kind === 'OperationDefinition' &&
        definition.operation === 'subscription'
      );
    },
    wsLink,
    httpLink
  );
};