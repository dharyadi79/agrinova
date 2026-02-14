'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useRouter } from '@/src/i18n/navigation';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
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
  useSidebar,
} from '@/components/ui/sidebar';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User, ROLE_NAVIGATION } from '@/types/auth';
import { getIconComponent } from '@/lib/utils/icon-mapper';
import { ROLE_SPECIFIC_NAVIGATION, getNavigationForRole } from '@/lib/constants/navigation';
import { cn } from '@/lib/utils';
import LanguageSwitcher from '@/components/ui/language-switcher';

interface UniversalSidebarProps {
  user: User;
}

export function UniversalSidebar({ user }: UniversalSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { state } = useSidebar();
  const { t } = useLanguageChange('navigation');
  const { t: tCommon } = useLanguageChange('common');

  // Get role-specific navigation from our new system with permission filtering
  const navigationItems = getNavigationForRole(user.role, user.permissions || []);

  // Handle navigation
  const handleNavigation = (href: string) => {
    router.push(href);
  };

  // Check if a menu item is active - enhanced for clean URLs
  const isItemActive = (path: string): boolean => {
    if (!pathname) return false;

    // Extract clean path without locale for comparison
    const cleanPathname = pathname.replace(/^\/[a-z]{2}/, '') || '/dashboard';
    const cleanItemPath = path.startsWith('/') ? path : `/${path}`;

    // Exact match or starts with path (for nested routes)
    return cleanPathname === cleanItemPath || cleanPathname.startsWith(cleanItemPath + '/');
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
    return user.role.substring(0, 2).toUpperCase();
  };

  // Get role-specific sidebar styling
  const getRoleSidebarClass = () => {
    switch (user.role) {
      case 'SUPER_ADMIN':
        return 'border-r-purple-200';
      case 'COMPANY_ADMIN':
        return 'border-r-blue-200';
      case 'AREA_MANAGER':
        return 'border-r-indigo-200';
      case 'MANAGER':
        return 'border-r-green-200';
      case 'ASISTEN':
        return 'border-orange-200';
      case 'MANDOR':
        return 'border-r-emerald-200';
      case 'SATPAM':
        return 'border-r-red-200';
      case 'TIMBANGAN':
        return 'border-r-cyan-200';
      case 'GRADING':
        return 'border-r-amber-200';
      default:
        return 'border-r-border/60';
    }
  };

  // Get role-specific avatar color
  const getRoleAvatarClass = () => {
    switch (user.role) {
      case 'SUPER_ADMIN':
        return 'bg-purple-600 text-white';
      case 'COMPANY_ADMIN':
        return 'bg-blue-600 text-white';
      case 'AREA_MANAGER':
        return 'bg-indigo-600 text-white';
      case 'MANAGER':
        return 'bg-green-600 text-white';
      case 'ASISTEN':
        return 'bg-orange-600 text-white';
      case 'MANDOR':
        return 'bg-emerald-600 text-white';
      case 'SATPAM':
        return 'bg-red-600 text-white';
      case 'TIMBANGAN':
        return 'bg-cyan-600 text-white';
      case 'GRADING':
        return 'bg-amber-600 text-white';
      default:
        return 'bg-primary text-primary-foreground';
    }
  };

  return (
    <Sidebar
      collapsible="icon"
      className={cn("border-r", getRoleSidebarClass())}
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
            <AvatarFallback className={cn("text-xs", getRoleAvatarClass())}>
              {getUserInitials()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              {user.name || user.username}
            </p>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                {tCommon(`roles.${user.role}.label`)}
              </Badge>
            </div>
          </div>
        </motion.div>
      </SidebarHeader>

      {/* Navigation Content */}
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t('groups.menu.title')}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item, index) => {
                const Icon = getIconComponent(item.icon);
                const itemPath = item.path || '/dashboard';
                const isActive = isItemActive(itemPath);
                const label = t(item.title);
                const hasBadge = item.badge;

                return (
                  <SidebarMenuItem key={itemPath}>
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                    >
                      <SidebarMenuButton
                        isActive={isActive}
                        tooltip={label}
                        className={cn(
                          "w-full transition-colors duration-200 relative",
                          isActive && "bg-primary/10 text-primary font-medium"
                        )}
                        onClick={() => handleNavigation(itemPath)}
                      >
                        <Icon className={cn(
                          "h-4 w-4 flex-shrink-0",
                          isActive ? "text-primary" : "text-gray-600"
                        )} />
                        <span className="truncate flex-1">{label}</span>

                        {/* Badge for notifications or pending items */}
                        {hasBadge && (
                          <Badge
                            variant={isActive ? "default" : "destructive"}
                            className="ml-auto text-xs px-1.5 py-0.5 h-5 min-w-5 flex items-center justify-center"
                          >
                            {hasBadge === 'new' && (
                              <span className="w-2 h-2 bg-current rounded-full animate-pulse" />
                            )}
                            {hasBadge === 'pending' && (
                              <span className="w-2 h-2 bg-current rounded-full" />
                            )}
                          </Badge>
                        )}

                        {/* Active indicator */}
                        {isActive && (
                          <motion.div
                            className="absolute left-0 top-0 h-full w-1 bg-primary rounded-r-md"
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

        {/* Role-specific quick actions - completely different per role */}
        {(user.role === 'MANDOR' || user.role === 'TIMBANGAN' || user.role === 'GRADING') && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t('groups.quickActions.title')}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {user.role === 'MANDOR' && (() => {
                  const PlusCircleIcon = getIconComponent('plus-circle');
                  return (
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => handleNavigation('/harvest')}
                        className="w-full transition-colors duration-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                      >
                        <PlusCircleIcon className="h-4 w-4" />
                        <span>{t('quickActions.newHarvest')}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })()}
                {user.role === 'TIMBANGAN' && (() => {
                  const ScaleIcon = getIconComponent('scale');
                  return (
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => handleNavigation('/harvest')}
                        className="w-full transition-colors duration-200 bg-blue-50 hover:bg-blue-100 text-blue-700"
                      >
                        <ScaleIcon className="h-4 w-4" />
                        <span>{t('quickActions.newWeighing')}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })()}
                {user.role === 'GRADING' && (() => {
                  const ClipboardCheckIcon = getIconComponent('clipboard-check');
                  return (
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => handleNavigation('/harvest')}
                        className="w-full transition-colors duration-200 bg-orange-50 hover:bg-orange-100 text-orange-700"
                      >
                        <ClipboardCheckIcon className="h-4 w-4" />
                        <span>{t('quickActions.newGrading')}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })()}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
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
            <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></div>
            <span>{t('status.active')}</span>
          </div>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}