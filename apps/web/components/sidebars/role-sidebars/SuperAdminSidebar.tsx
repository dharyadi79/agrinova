'use client';

import * as React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  BarChart3,
  Building,
  Users,
  Shield,
  Settings,
  Activity,
  Terminal,
  Globe,
  UserCheck,
  FileText,
  Leaf,
  Crown,
  Key,
} from 'lucide-react';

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
import { User } from '@/types/auth';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// Super Admin specific navigation items with translation keys
const getSuperAdminNavigation = (t: any) => [
  {
    labelKey: 'items.systemOverview',
    path: '/dashboard',
    icon: BarChart3,
    descriptionKey: 'descriptions.completeSystemMonitoring',
  },
  {
    labelKey: 'items.companyManagement',
    path: '/companies',
    icon: Building,
    descriptionKey: 'descriptions.manageAllCompanies',
  },
  {
    labelKey: 'items.companyAdmins',
    path: '/users',
    icon: UserCheck,
    descriptionKey: 'descriptions.assignCompanyAdmins',
  },
  {
    labelKey: 'items.globalMonitoring',
    path: '/reports',
    icon: Globe,
    descriptionKey: 'descriptions.crossCompanyMonitoring',
  },
  {
    labelKey: 'items.systemAnalytics',
    path: '/reports',
    icon: Activity,
    descriptionKey: 'descriptions.advancedSystemAnalytics',
  },
  {
    labelKey: 'items.systemLogs',
    path: '/settings',
    icon: Terminal,
    descriptionKey: 'descriptions.comprehensiveSystemLogging',
  },
  {
    labelKey: 'items.reports',
    path: '/reports',
    icon: FileText,
    descriptionKey: 'descriptions.executiveReportsExports',
  },
  {
    labelKey: 'items.apiAccess',
    path: '/api-keys',
    icon: Key,
    descriptionKey: 'descriptions.manageApiKeys',
  },
  {
    labelKey: 'items.systemSettings',
    path: '/settings',
    icon: Settings,
    descriptionKey: 'descriptions.globalSystemConfiguration',
  },
];

interface SuperAdminSidebarProps {
  user: User;
}

export function SuperAdminSidebar({ user }: SuperAdminSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { state } = useSidebar();
  const t = useTranslations('navigation');

  const SUPER_ADMIN_NAVIGATION = getSuperAdminNavigation(t);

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
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 text-white shadow-md">
                  <Crown className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold text-blue-600 dark:text-blue-400">AgrInova</span>
                  <span className="truncate text-xs text-purple-600 dark:text-purple-400">Super Admin</span>
                </div>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t('groups.systemManagement.title')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {SUPER_ADMIN_NAVIGATION.map((item, index) => {
                const Icon = item.icon;
                const isActive = pathname === item.path || (pathname?.startsWith(item.path + '/') ?? false);
                const label = t(item.labelKey);
                const description = t(item.descriptionKey);

                return (
                  <SidebarMenuItem key={`${item.path}-${index}`}>
                    <SidebarMenuButton
                      tooltip={`${label} - ${description}`}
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
                          isActive && "text-blue-600 dark:text-blue-400"
                        )} />
                        <span className={cn(
                          "transition-colors",
                          isActive && "text-blue-600 dark:text-blue-400 font-medium"
                        )}>
                          {label}
                        </span>
                        {isActive && (
                          <motion.div
                            className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-blue-500 to-purple-500 rounded-r-md"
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

        {/* System Status Section */}
        {state === "expanded" && (
          <SidebarGroup>
            <SidebarGroupLabel>{t('status.systemActive')}</SidebarGroupLabel>
            <SidebarGroupContent>
              <div className="px-3 py-2 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">API Status</span>
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                    Online
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Database</span>
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                    Healthy
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Active Users</span>
                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                    156
                  </Badge>
                </div>
              </div>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

    </Sidebar>
  );
}