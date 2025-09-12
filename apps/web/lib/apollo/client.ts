import { ApolloClient, InMemoryCache, createHttpLink, from } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';
import { createWebSocketLink, createSplitLink } from './websocket';

// HTTP Link for GraphQL requests
const httpLink = createHttpLink({
  uri: process.env.NEXT_PUBLIC_GRAPHQL_URL || 'http://localhost:8080/graphql',
  credentials: 'include', // Include cookies for authentication
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// WebSocket Link for GraphQL subscriptions
const wsLink = createWebSocketLink();

// Auth link to add JWT token to headers
const authLink = setContext((_, { headers }) => {
  // Get token from localStorage
  let token: string | null = null;
  
  if (typeof window !== 'undefined') {
    token = localStorage.getItem('refreshToken');
  }

  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
      'content-type': 'application/json',
    },
  };
});

// Error link for global error handling
const errorLink = onError(({ graphQLErrors, networkError, operation, forward }) => {
  console.log('🔍 [Apollo Error Link] Error details:', {
    graphQLErrors,
    networkError,
    operation: operation.operationName,
    variables: operation.variables
  });

  if (graphQLErrors) {
    graphQLErrors.forEach(({ message, locations, path, extensions }) => {
      console.error(`🔍 [Apollo GraphQL Error] Message: ${message}, Location: ${locations}, Path: ${path}, Extensions:`, extensions);
    });
  }

  if (networkError) {
    console.error(`🔍 [Apollo Network Error]`, networkError);
    
    // Log network error details
    if ('result' in networkError) {
      console.error('🔍 [Apollo Network Error Result]', networkError.result);
    }
    if ('statusCode' in networkError) {
      console.error('🔍 [Apollo Network Error Status]', networkError.statusCode);
    }
    
    // Handle authentication errors
    if ('statusCode' in networkError && networkError.statusCode === 401) {
      console.warn('🔍 [Apollo Auth Error] Clearing invalid tokens and redirecting to login');
      // Clear invalid tokens
      if (typeof window !== 'undefined') {
        localStorage.removeItem('refreshToken');
        // Redirect to login page
        window.location.href = '/login';
      }
    }
  }
});

// Create split link for HTTP and WebSocket
const httpWithAuth = authLink.concat(httpLink);
const splitLink = createSplitLink(httpWithAuth, wsLink);

// Combine all links
const link = from([
  errorLink,
  splitLink,
]);

// Create Apollo Client
export const apolloClient = new ApolloClient({
  link,
  cache: new InMemoryCache({
    typePolicies: {
      // Add type policies for better caching if needed
      User: {
        keyFields: ['id'],
      },
      Company: {
        keyFields: ['id'],
      },
      Estate: {
        keyFields: ['id'],
      },
      Division: {
        keyFields: ['id'],
      },
    },
  }),
  defaultOptions: {
    watchQuery: {
      errorPolicy: 'all',
    },
    query: {
      errorPolicy: 'all',
    },
  },
});

// Helper function to update auth token
export const updateAuthToken = (token: string) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('refreshToken', token);
  }
};

// Helper function to clear auth token
export const clearAuthToken = () => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('refreshToken');
  }
};