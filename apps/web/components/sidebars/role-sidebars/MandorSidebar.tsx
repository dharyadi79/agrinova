'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useRouter } from '@/src/i18n/navigation';
import { motion } from 'framer-motion';
import { useLanguageChange } from '@/hooks/useLanguageChange';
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

interface MandorSidebarProps {
  user: User;
}

export function MandorSidebar({ user }: MandorSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguageChange('navigation');
  const { t: tCommon } = useLanguageChange('common');

  const navigationItems = ROLE_NAVIGATION['mandor'] || [];

  const handleNavigation = (href: string) => {
    router.push(href);
  };

  const isItemActive = (path: string): boolean => {
    if (!pathname) return false;
    return pathname === path || pathname.startsWith(path + '/');
  };

  const getUserInitials = () => {
    if (user.name) {
      return user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    }
    return user.username?.substring(0, 2).toUpperCase() || 'MD';
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-border/60" variant="inset">
      <SidebarHeader className="border-b border-border/60">
        <motion.div className="flex items-center gap-3 p-4" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          <Avatar className="h-8 w-8">
            <AvatarImage src={user.avatar} alt={user.name || user.username} />
            <AvatarFallback className="bg-green-600 text-white text-xs">{getUserInitials()}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{user.name || user.username}</p>
            <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">{tCommon('roles.mandor.label')}</Badge>
          </div>
        </motion.div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('groups.fieldOperations.title')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item, index) => {
                const Icon = getIconComponent(item.icon);
                const isActive = isItemActive(item.path);
                const label = t(item.label);
                return (
                  <SidebarMenuItem key={item.path}>
                    <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, delay: index * 0.05 }}>
                      <SidebarMenuButton isActive={isActive} tooltip={label} className={cn("w-full transition-colors duration-200", isActive && "bg-green-50 text-green-700 font-medium")} onClick={() => handleNavigation(item.path)}>
                        <Icon className={cn("h-4 w-4", isActive ? "text-green-600" : "text-gray-600")} />
                        <span>{label}</span>
                        {isActive && <motion.div className="absolute left-0 top-0 h-full w-1 bg-green-500 rounded-r-md" layoutId="activeIndicator" initial={false} transition={{ type: "spring", bounce: 0.2, duration: 0.6 }} />}
                      </SidebarMenuButton>
                    </motion.div>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-border/60">
        <div className="p-4 space-y-3">
          <div className="flex justify-center"><LanguageSwitcher variant="toggle" showFlag={true} showName={false} className="w-full justify-center" /></div>
          <div className="flex items-center space-x-2 text-xs text-muted-foreground">
            <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></div>
            <span>{t('status.active')}</span>
          </div>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}