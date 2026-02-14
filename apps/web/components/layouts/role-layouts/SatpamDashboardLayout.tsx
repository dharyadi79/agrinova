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

interface SatpamDashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  showBreadcrumb?: boolean;
  breadcrumbItems?: Array<{ label: string; href?: string }>;
}

export function SatpamDashboardLayout({
  children,
  title = 'Dashboard Satpam',
  description = 'Pemeriksaan gerbang dan pemantauan keamanan',
  actions,
  showBreadcrumb = true,
  breadcrumbItems = [],
}: SatpamDashboardLayoutProps) {
  const { user } = useAuth();
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  React.useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const defaultBreadcrumbs = [
    { label: 'Dasbor', href: '/dashboard' },
    { label: 'Satpam' }
  ];

  if (!user) return null;

  return (
    <SidebarProvider defaultOpen>
      <UnifiedSidebar
        userRole="SATPAM"
        userName={user.name || user.username}
        isCollapsed={false}
        onToggleCollapse={() => {}}
      />
      <SidebarInset>
        <Topbar
          title={title}
          description={description}
          breadcrumbItems={showBreadcrumb ? [...defaultBreadcrumbs, ...breadcrumbItems] : []}
          actions={actions}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
        />

        <motion.main
          className="flex-1 overflow-auto bg-gradient-to-br from-red-50/30 via-pink-50/20 to-rose-50/30 dark:from-red-950/30 dark:via-pink-950/20 dark:to-rose-950/30 min-h-screen"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <div className="p-6 lg:p-8 max-w-7xl mx-auto">
            <div className="space-y-6">
              <div className="hidden lg:flex items-center justify-end">
                <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                  <div className="h-2 w-2 bg-red-500 rounded-full animate-pulse"></div>
                  <span>Sistem Keamanan: Aktif</span>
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