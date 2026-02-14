'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useRouter } from '@/src/i18n/navigation';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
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
  SidebarRail,
  SidebarFooter,
} from '@/components/ui/sidebar';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User, ROLE_NAVIGATION } from '@/types/auth';
import { getIconComponent } from '@/lib/utils/icon-mapper';
import { cn } from '@/lib/utils';
import LanguageSwitcher from '@/components/ui/language-switcher';

interface CompanyAdminSidebarProps {
  user: User;
}

export function CompanyAdminSidebar({ user }: CompanyAdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations('navigation');
  const tCommon = useTranslations('common');

  // Get Company Admin navigation from centralized config
  const navigationItems = ROLE_NAVIGATION['company_admin'] || [];

  // Handle navigation
  const handleNavigation = (href: string) => {
    router.push(href);
  };

  // Check if a menu item is active
  const isItemActive = (path: string): boolean => {
    if (!pathname) return false;
    return pathname === path || pathname.startsWith(path + '/');
  };

  // Get user initials for avatar
  const getUserInitials = () => {
    if (user.name) {
      return user.name
        .split(' ')
        .map(n => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase();
    }
    if (user.username) {
      return user.username.substring(0, 2).toUpperCase();
    }
    return 'CA';
  };

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-border/60"
      variant="sidebar"
    >
      {/* Header */}
      <SidebarHeader className="border-b border-border/60">
        <motion.div
          className="flex items-center gap-3 p-4"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Avatar className="h-8 w-8">
            <AvatarImage src={user.avatar} alt={user.name || user.username} />
            <AvatarFallback className="bg-orange-500 text-white text-xs">
              {getUserInitials()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              {user.name || user.username}
            </p>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
                {tCommon('roles.company_admin.label')}
              </Badge>
            </div>
          </div>
        </motion.div>
      </SidebarHeader>

      {/* Navigation Content */}
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t('groups.companyManagement.title')}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item, index) => {
                const Icon = getIconComponent(item.icon);
                const isActive = isItemActive(item.path);
                const label = t(item.label);

                return (
                  <SidebarMenuItem key={item.path}>
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                    >
                      <SidebarMenuButton
                        isActive={isActive}
                        tooltip={label}
                        className={cn(
                          "w-full transition-colors duration-200",
                          isActive && "bg-orange-50 text-orange-700 font-medium border-orange-200"
                        )}
                        onClick={() => handleNavigation(item.path)}
                      >
                        <Icon className={cn(
                          "h-4 w-4",
                          isActive ? "text-orange-600" : "text-gray-600"
                        )} />
                        <span>{label}</span>
                        {isActive && (
                          <motion.div
                            className="absolute left-0 top-0 h-full w-1 bg-orange-500 rounded-r-md"
                            layoutId="activeIndicator"
                            initial={false}
                            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                          />
                        )}
                      </SidebarMenuButton>
                    </motion.div>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Footer */}
      <SidebarFooter className="border-t border-border/60">
        <div className="p-4 space-y-3">
          {/* Language Switcher */}
          <div className="flex justify-center">
            <LanguageSwitcher
              variant="toggle"
              showFlag={true}
              showName={false}
              className="w-full justify-center"
            />
          </div>

          {/* Status */}
          <div className="flex items-center space-x-2 text-xs text-muted-foreground">
            <div className="h-2 w-2 rounded-full bg-orange-500 animate-pulse"></div>
            <span>{t('status.systemActive')}</span>
          </div>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}