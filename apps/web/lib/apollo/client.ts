import { ApolloClient, InMemoryCache, createHttpLink, from } from '@apollo/client/core';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';
import { createWebSocketLink, createSplitLink } from './websocket';

const LOGOUT_IN_PROGRESS_KEY = 'agrinova_logout_in_progress';
const LOGOUT_MARKER_KEY = 'agrinova_logged_out';
const LOGOUT_RECENT_TS_KEY = 'agrinova_logged_out_at';
const LOGOUT_MARKER_TTL_MS = 15_000;

const isAuthGraphQLError = (error: { message?: string; extensions?: Record<string, unknown> }) => {
  const message = (error.message || '').toLowerCase();
  const code = String(error.extensions?.code || '').toUpperCase();
  return (
    code === 'UNAUTHENTICATED' ||
    message.includes('unauthorized') ||
    message.includes('authentication') ||
    message.includes('no token') ||
    message.includes('session not found')
  );
};

const isLogoutTransitionActive = (): boolean => {
  if (typeof window === 'undefined') return false;

  const logoutInProgress = sessionStorage.getItem(LOGOUT_IN_PROGRESS_KEY) === 'true';
  const logoutMarker = sessionStorage.getItem(LOGOUT_MARKER_KEY) === 'true';
  const logoutTsRaw = sessionStorage.getItem(LOGOUT_RECENT_TS_KEY);
  const logoutTs = logoutTsRaw ? Number(logoutTsRaw) : NaN;
  const isRecentLogout = Number.isFinite(logoutTs) && Date.now() - logoutTs <= LOGOUT_MARKER_TTL_MS;

  return logoutInProgress || logoutMarker || isRecentLogout;
};

const isIntentionalLogoutOperation = (operationName?: string): boolean => {
  if (!operationName) return false;
  return operationName === 'Logout' || operationName === 'LogoutAllDevices';
};

// Determine GraphQL endpoint
// CRITICAL FIX: Always use the Next.js API proxy in browser to ensure cookies work correctly
const getGraphQLUri = () => {
  // Browser requests must go through Next.js proxy so Set-Cookie is same-origin.
  if (typeof window !== 'undefined') {
    return '/api/graphql';
  }

  // Server-side fallback (primarily for tests/non-browser usage).
  return process.env.BACKEND_GRAPHQL_URL || 'http://127.0.0.1:8080/graphql';
};

console.log('[Apollo Client] Using GraphQL endpoint:', getGraphQLUri());

// HTTP Link for GraphQL requests
const httpLink = createHttpLink({
  uri: getGraphQLUri(),
  credentials: 'include', // Include cookies for authentication
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// WebSocket Link for GraphQL subscriptions
const wsLink = createWebSocketLink();

// CRITICAL FIX: Remove localStorage token mixing for web authentication
// Web should use only cookies, not localStorage tokens
const authLink = setContext((_, { headers }) => {
  return {
    headers: {
      ...headers,
      'content-type': 'application/json',
    },
  };
});

// Error link for global error handling
const errorLink = onError(({ graphQLErrors, networkError, operation, forward }) => {
  void forward;

  const operationName = operation.operationName;
  const suppressAuthNoise =
    isIntentionalLogoutOperation(operationName) || isLogoutTransitionActive();

  console.log('[Apollo Error Link] Error details:', {
    graphQLErrors,
    networkError,
    operation: operationName,
    variables: operation.variables,
  });

  if (graphQLErrors) {
    const hasAuthError = graphQLErrors.some((err) => isAuthGraphQLError(err));
    if (!(suppressAuthNoise && hasAuthError)) {
      graphQLErrors.forEach(({ message, locations, path, extensions }) => {
        console.error(
          `[Apollo GraphQL Error] Message: ${message}, Location: ${locations}, Path: ${path}, Extensions:`,
          extensions
        );
      });
    }
  }

  if (networkError) {
    // Handle authentication errors
    if ('statusCode' in networkError && networkError.statusCode === 401) {
      if (suppressAuthNoise) {
        console.info('[Apollo Auth Error] Suppressed 401 during logout transition');
        return;
      }

      console.warn('[Apollo Auth Error] Authentication failed - redirecting to login');
      // For web authentication with cookies, just redirect to login
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      return;
    }

    console.error('[Apollo Network Error]', networkError);

    // Log network error details
    if ('result' in networkError) {
      console.error('[Apollo Network Error Result]', networkError.result);
    }
    if ('statusCode' in networkError) {
      console.error('[Apollo Network Error Status]', networkError.statusCode);
    }
  }
});

// Create split link for HTTP and WebSocket
const httpWithAuth = authLink.concat(httpLink);
const splitLink = createSplitLink(httpWithAuth, wsLink);

// Combine all links
const link = from([errorLink, splitLink]);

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

// Update authentication token (for compatibility - web uses cookies)
export const updateAuthToken = (_token: string) => {
  // For web applications, tokens are managed via HTTP-only cookies
  // This function is kept for compatibility with existing code
  console.log('[Apollo Client] Token update requested - using cookie-based auth');
};

// Clear authentication cookies for logout
export const clearAuthToken = () => {
  if (typeof window !== 'undefined') {
    // Clear all auth-related cookies by setting them to expire
    const cookies = ['access_token', 'refresh_token', 'session_id', 'auth_token'];
    cookies.forEach((cookie) => {
      document.cookie = `${cookie}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
    });

    // Clear Apollo cache
    apolloClient.clearStore();
  }
};

// CRITICAL FIX: Web authentication uses cookies only - localStorage helpers for compatibility
// Authentication is handled via HTTP-only cookies set by the backend
