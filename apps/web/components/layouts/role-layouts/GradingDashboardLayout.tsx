'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/hooks/use-auth';
import { GradingSidebar } from '@/components/sidebars/role-sidebars/GradingSidebar';
import { Topbar } from '@/components/layout/topbar';
import {
    SidebarProvider,
    SidebarInset
} from '@/components/ui/sidebar';

interface GradingDashboardLayoutProps {
    children: React.ReactNode;
    title?: string;
    description?: string;
    actions?: React.ReactNode;
    showBreadcrumb?: boolean;
    breadcrumbItems?: Array<{ label: string; href?: string }>;
}

export function GradingDashboardLayout({
    children,
    title = 'Dashboard Grading',
    description = 'Inspeksi kualitas TBS dan penilaian mutu',
    actions,
    showBreadcrumb = true,
    breadcrumbItems = [],
}: GradingDashboardLayoutProps) {
    const { user } = useAuth();
    const [isFullscreen, setIsFullscreen] = React.useState(false);

    const toggleFullscreen = React.useCallback(() => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
            setIsFullscreen(true);
        } else {
            document.exitFullscreen();
            setIsFullscreen(false);
        }
    }, []);

    React.useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };

        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const defaultBreadcrumbs = React.useMemo(() => [
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Grading' }
    ], []);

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
            <GradingSidebar user={user as any} />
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
                    className="flex-1 overflow-auto bg-gradient-to-br from-rose-50/30 via-pink-50/20 to-red-50/30 dark:from-rose-950/30 dark:via-pink-950/20 dark:to-red-950/30 min-h-screen"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.1 }}
                >
                    <div className="p-6 lg:p-8 max-w-6xl mx-auto">
                        <div className="space-y-6">
                            {/* Status indicator for quality inspection */}
                            <div className="hidden lg:flex items-center justify-end">
                                <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                                    <div className="flex items-center space-x-2">
                                        <div className="h-2 w-2 bg-rose-500 rounded-full"></div>
                                        <span>Inspeksi: Aktif</span>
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
