import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { createClient } from 'graphql-ws';
import { getMainDefinition } from '@apollo/client/utilities';
import { split } from '@apollo/client';

// Create WebSocket link for GraphQL subscriptions
export const createWebSocketLink = () => {
  if (typeof window === 'undefined') {
    // Return null for SSR - subscriptions won't work on server
    return null;
  }

  const wsClient = createClient({
    url: process.env.NEXT_PUBLIC_GRAPHQL_WS_URL || 'ws://localhost:8080/graphql',
    connectionParams: () => {
      // Get auth token from localStorage or cookies
      const token = typeof window !== 'undefined' ? localStorage.getItem('refreshToken') : null;
      
      return {
        authorization: token ? `Bearer ${token}` : '',
      };
    },
    shouldRetry: () => true,
    retryWait: (attempt) => {
      // Exponential backoff: 1s, 2s, 4s, 8s, max 30s
      return Math.min(1000 * Math.pow(2, attempt), 30000);
    },
    onError: (error) => {
      console.error('GraphQL WebSocket error:', error);
    },
    onConnected: () => {
      console.log('GraphQL WebSocket connected');
    },
    onDisconnected: () => {
      console.log('GraphQL WebSocket disconnected');
    },
  });

  return new GraphQLWsLink(wsClient);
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