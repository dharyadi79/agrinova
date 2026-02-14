'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Plus,
  Users,
  History,
  Bell,
  CheckCircle,
  Eye,
  Truck,
  FileText,
  QrCode,
  List,
  Calendar,
  TrendingUp,
  PieChart,
  Settings,
  Building,
  GitCompare,
  Map,
  Building2,
  Terminal,
  Leaf,
  Home,
  Shield,
  Activity,
  LogOut,
  Loader2,
  User as UserIcon,
  Circle,
} from 'lucide-react';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { User, ROLE_NAVIGATION } from '@/types/auth';
import { PermissionManager } from '@/lib/auth/permissions';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';

// Icon mapping with additional modern icons
const iconMap = {
  BarChart3,
  Plus,
  Users,
  History,
  Bell,
  CheckCircle,
  Eye,
  Truck,
  FileText,
  QrCode,
  List,
  Calendar,
  TrendingUp,
  PieChart,
  Settings,
  Building,
  GitCompare,
  Map,
  Building2,
  Terminal,
  Home,
  Shield,
  Activity,
  Leaf,
  Circle,
};

interface AgrInovaSidebarProps {
  user: User;
}

export function AgrInovaSidebar({ user }: AgrInovaSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { logout } = useAuth();
  const { state } = useSidebar();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Get navigation items for user role
  const roleNav = ROLE_NAVIGATION[user.role] || [];

  // Filter navigation items based on permissions
  const filteredNavigation = roleNav.filter(item => {
    if (item.permissions && item.permissions.length > 0) {
      return PermissionManager.hasAnyPermission(user, item.permissions);
    }
    return true;
  });

  const handleNavigation = (href: string) => {
    router.push(href);
  };

  const handleLogout = async () => {
    if (isLoggingOut) return; // Prevent double-click

    try {
      setIsLoggingOut(true);
      await logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setIsLoggingOut(false);
      // Use hard redirect to avoid locale prefix
      window.location.href = '/login';
    }
  };

  // Get user role color with theme support
  const getRoleColor = (role: string) => {
    switch (role) {
      case 'area_manager':
        return 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800/50';
      case 'manager':
        return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/50';
      case 'asisten':
        return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800/50';
      case 'mandor':
        return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800/50';
      case 'satpam':
        return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800/50';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-900/30 dark:text-gray-300 dark:border-gray-800/50';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'area_manager':
        return 'Area Manager';
      case 'manager':
        return 'Manager';
      case 'asisten':
        return 'Asisten';
      case 'mandor':
        return 'Mandor';
      case 'satpam':
        return 'Satpam';
      default:
        return role;
    }
  };

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <div className="flex items-center">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
                  <Leaf className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold text-primary">AgrInova</span>
                  <span className="truncate text-xs text-primary/70">Palm Oil Management</span>
                </div>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Dashboard</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredNavigation.map((item, index) => {
                const Icon = iconMap[item.icon as keyof typeof iconMap] || Circle;
                const isActive = pathname === item.path || pathname.startsWith(item.path + '/');

                // Regular menu item (no subitems in current navigation structure)
                return (
                  <SidebarMenuItem key={`${item.path}-${index}`}>
                    <SidebarMenuButton
                      tooltip={item.label}
                      isActive={isActive}
                      asChild
                    >
                      <button
                        onClick={() => handleNavigation(item.path)}
                        className="w-full"
                      >
                        <Icon />
                        <span>{item.label}</span>
                      </button>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>System</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Settings" asChild>
                  <button onClick={() => handleNavigation('/settings')} className="w-full">
                    <Settings />
                    <span>Settings</span>
                  </button>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <div className="flex items-center">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user.avatar} alt={user.name} />
                  <AvatarFallback className="bg-primary/10 text-primary">
                    {user.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{user.name}</span>
                  <span className="truncate text-xs">
                    <Badge 
                      variant="outline" 
                      className={cn("text-xs px-1 py-0", getRoleColor(user.role))}
                    >
                      {getRoleLabel(user.role)}
                    </Badge>
                  </span>
                </div>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
          
          {state === "expanded" && (
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <button
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className={cn(
                    "w-full text-status-error hover:text-status-error/80 hover:bg-status-error-background",
                    isLoggingOut && "opacity-50 cursor-not-allowed"
                  )}
                >
                  {isLoggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut />
                  )}
                  <span>{isLoggingOut ? 'Keluar...' : 'Logout'}</span>
                </button>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}