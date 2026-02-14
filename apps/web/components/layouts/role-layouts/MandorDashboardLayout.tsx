'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/hooks/use-auth';
import { UnifiedSidebar } from '@/components/dashboard/unified-sidebar';
import { Topbar } from '@/components/layout/topbar';
import {
  SidebarProvider,
  SidebarInset
} from '@/components/ui/sidebar';

interface MandorDashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  showBreadcrumb?: boolean;
  breadcrumbItems?: Array<{ label: string; href?: string }>;
}

export function MandorDashboardLayout({
  children,
  title = 'Dashboard Mandor',
  description = 'Kelola tim dan input data panen harian',
  actions,
  showBreadcrumb = true,
  breadcrumbItems = [],
}: MandorDashboardLayoutProps) {
  // CRITICAL FIX: All hooks must be called unconditionally at the top level
  const { user } = useAuth();
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  // Handle fullscreen toggle
  const toggleFullscreen = React.useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  // Listen for fullscreen changes
  React.useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Default breadcrumbs for Mandor
  const defaultBreadcrumbs = React.useMemo(() => [
    { label: 'Dashboard', href: '/dashboard' },
    { label: 'Mandor' }
  ], []);

  // CRITICAL FIX: Use conditional rendering instead of early return
  // This ensures all hooks are always called in the same order
  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-muted-foreground">Loading user data...</p>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider defaultOpen>
      <UnifiedSidebar
        userRole="MANDOR"
        userName={user.name || user.username}
        isCollapsed={false}
        onToggleCollapse={() => {}}
      />
      <SidebarInset>
        {/* Top navigation */}
        <Topbar
          title={title}
          description={description}
          breadcrumbItems={showBreadcrumb ? [...defaultBreadcrumbs, ...breadcrumbItems] : []}
          actions={actions}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
        />

        {/* Main content area with Mandor styling */}
        <motion.main
          className="flex-1 overflow-auto bg-gradient-to-br from-green-50/30 via-emerald-50/20 to-teal-50/30 dark:from-green-950/30 dark:via-emerald-950/20 dark:to-teal-950/30 min-h-screen"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <div className="p-6 lg:p-8 max-w-6xl mx-auto">
            {/* Mandor specific styling wrapper */}
            <div className="space-y-6">
              {/* Weather/time indicator for field work */}
              <div className="hidden lg:flex items-center justify-end">
                <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                  <div className="flex items-center space-x-2">
                    <div className="h-2 w-2 bg-green-500 rounded-full"></div>
                    <span>Cuaca: Cerah</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="h-2 w-2 bg-blue-500 rounded-full"></div>
                    <span>{new Date().toLocaleDateString('id-ID', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}</span>
                  </div>
                </div>
              </div>

              {children}
            </div>
          </div>
        </motion.main>
      </SidebarInset>
    </SidebarProvider>
  );
}