'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, usePathname } from '@/src/i18n/navigation';
import { motion } from 'framer-motion';
import { Award } from 'lucide-react';

import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { User, ROLE_NAVIGATION } from '@/types/auth';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getIconComponent } from '@/lib/utils/icon-mapper';

interface GradingSidebarProps {
    user: User;
}

export function GradingSidebar({ user }: GradingSidebarProps) {
    const t = useTranslations('navigation');
    const router = useRouter();
    const pathname = usePathname();
    const { state } = useSidebar();

    // Get navigation items for grading role
    const navigationItems = ROLE_NAVIGATION['grading'] || [];

    const handleNavigation = (href: string) => {
        router.push(href);
    };

    return (
        <Sidebar variant="inset" collapsible="icon">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <div className="flex items-center">
                                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-md">
                                    <Award className="size-4" />
                                </div>
                                <div className="grid flex-1 text-left text-sm leading-tight">
                                    <span className="truncate font-semibold text-rose-600 dark:text-rose-400">AgrInova</span>
                                    <span className="truncate text-xs text-pink-600 dark:text-pink-400">Grading</span>
                                </div>
                            </div>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <SidebarGroup>
                    <SidebarGroupLabel>Menu Utama</SidebarGroupLabel>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            {navigationItems.map((item, index) => {
                                const Icon = getIconComponent(item.icon);
                                const isActive = pathname === item.path || (pathname?.startsWith(item.path + '/') ?? false);

                                return (
                                    <SidebarMenuItem key={`${item.path}-${index}`}>
                                        <SidebarMenuButton
                                            tooltip={t(item.label)}
                                            isActive={isActive}
                                            asChild
                                        >
                                            <motion.button
                                                onClick={() => handleNavigation(item.path)}
                                                className="w-full"
                                                whileHover={{ scale: 1.02 }}
                                                whileTap={{ scale: 0.98 }}
                                            >
                                                <Icon className={cn(
                                                    "transition-colors",
                                                    isActive && "text-rose-600 dark:text-rose-400"
                                                )} />
                                                <span className={cn(
                                                    "transition-colors",
                                                    isActive && "text-rose-600 dark:text-rose-400 font-medium"
                                                )}>
                                                    {t(item.label)}
                                                </span>
                                                {isActive && (
                                                    <motion.div
                                                        className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-rose-500 to-pink-500 rounded-r-md"
                                                        layoutId="activeIndicator"
                                                        initial={false}
                                                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                                    />
                                                )}
                                            </motion.button>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                );
                            })}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>

                {/* Quality Status Section */}
                <SidebarGroup className={state === "expanded" ? "block" : "hidden"}>
                    <SidebarGroupLabel>Status Inspeksi</SidebarGroupLabel>
                    <SidebarGroupContent>
                        <div className="px-3 py-2 space-y-2">
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">Inspeksi Hari Ini</span>
                                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                                    38
                                </Badge>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">Pending Approval</span>
                                <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                                    8
                                </Badge>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">Rata-rata Mutu</span>
                                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                    A
                                </Badge>
                            </div>
                        </div>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

        </Sidebar>
    );
}
