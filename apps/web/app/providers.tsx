'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { ThemeProvider } from '@/components/providers/theme-provider';
import { PureWebSocketProvider } from '@/lib/socket/pure-websocket-provider';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { NotificationProvider } from '@/lib/notifications/notification-provider';
import { GraphQLProvider } from '@/lib/apollo/provider';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            gcTime: 5 * 60 * 1000, // 5 minutes (was cacheTime)
            retry: 3,
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: 1,
          },
        },
      })
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <GraphQLProvider>
          <AuthProvider>
            <PureWebSocketProvider>
              <NotificationProvider>
                {children}
              </NotificationProvider>
            </PureWebSocketProvider>
          </AuthProvider>
        </GraphQLProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}