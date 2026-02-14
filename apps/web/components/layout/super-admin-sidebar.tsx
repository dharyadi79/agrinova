'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart3,
  Users,
  Building2,
  GitBranch,
  Activity,
  Settings,
  ChevronDown,
  ChevronRight,
  Home,
  Bell,
  Shield,
  Database,
  Clock,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Key
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { User } from '@/types/auth';

interface NavigationItem {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  badge?: number;
  badgeVariant?: 'default' | 'destructive' | 'secondary' | 'outline';
  isActive?: boolean;
  subItems?: {
    title: string;
    href: string;
    badge?: number;
    icon?: React.ComponentType<{ className?: string }>;
  }[];
}

interface SuperAdminSidebarProps {
  user: User;
}

export function SuperAdminSidebar({ user }: SuperAdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { state } = useSidebar();

  // State for managing expanded submenus
  const [expandedMenus, setExpandedMenus] = React.useState<Set<string>>(new Set());

  // Mock notification counts - in real app these would come from API/context
  const [notifications, setNotifications] = React.useState({
    users: 12,
    companies: 0,
    hierarchy: 3,
    system: 5,
    monitoring: 2
  });

  // Mock system health status - in real app this would come from API
  const [systemStatus, setSystemStatus] = React.useState<'healthy' | 'warning' | 'critical'>('healthy');

  // Auto-expand menus based on current pathname
  React.useEffect(() => {
    const newExpandedMenus = new Set<string>();

    // Check if current path matches any submenu items and expand parent
    if (pathname.startsWith('/users/')) {
      newExpandedMenus.add('Pengguna');
    }
    if (pathname.startsWith('/companies/')) {
      newExpandedMenus.add('Perusahaan');
    }
    if (pathname.startsWith('/reports/')) {
      newExpandedMenus.add('Pemantauan Sistem');
    }

    setExpandedMenus(newExpandedMenus);
  }, [pathname]);

  const toggleMenu = (menuTitle: string) => {
    setExpandedMenus(prev => {
      const newSet = new Set(prev);
      if (newSet.has(menuTitle)) {
        newSet.delete(menuTitle);
      } else {
        newSet.add(menuTitle);
      }
      return newSet;
    });
  };

  const navigation: NavigationItem[] = [
    {
      title: 'Dasbor',
      icon: Home,
      href: '/dashboard',
      isActive: pathname === '/dashboard',
    },
    {
      title: 'Analitik',
      icon: TrendingUp,
      href: '/analytics',
      isActive: pathname === '/analytics',
    },
    {
      title: 'Pengguna',
      icon: Users,
      badge: notifications.users,
      badgeVariant: notifications.users > 0 ? 'destructive' : undefined,
      subItems: [
        {
          title: 'Semua Pengguna',
          href: '/users',
          icon: Users,
        },
        {
          title: 'Manajemen Peran',
          href: '/users/roles',
          icon: Shield,
        },
        {
          title: 'Menunggu Persetujuan',
          href: '/users/approvals',
          badge: notifications.users,
          icon: Clock,
        },
      ],
    },
    {
      title: 'Perusahaan',
      icon: Building2,
      badge: notifications.companies,
      badgeVariant: notifications.companies > 0 ? 'destructive' : undefined,
      subItems: [
        {
          title: 'Semua Perusahaan',
          href: '/companies',
          icon: Building2,
        },
        {
          title: 'Estate & Divisi',
          href: '/companies/hierarchy',
          icon: GitBranch,
        },
        {
          title: 'Multi-Penugasan',
          href: '/companies/assignments',
          icon: Users,
        },
      ],
    },
    {
      title: 'Struktur Organisasi',
      icon: GitBranch,
      href: '/hierarchy',
      badge: notifications.hierarchy,
      badgeVariant: notifications.hierarchy > 0 ? 'secondary' : undefined,
      isActive: pathname === '/hierarchy',
    },
    {
      title: 'Manajemen API',
      icon: Key,
      href: '/api-keys',
      isActive: pathname === '/api-keys',
    },
    {
      title: 'Pemantauan Sistem',
      icon: Activity,
      badge: notifications.system,
      badgeVariant: notifications.system > 0 ? 'destructive' : undefined,
      subItems: [
        {
          title: 'Kesehatan Sistem',
          href: '/reports',
          icon: systemStatus === 'healthy' ? CheckCircle2 :
                systemStatus === 'warning' ? AlertTriangle : XCircle,
        },
        {
          title: 'Kinerja',
          href: '/reports/performance',
          icon: BarChart3,
        },
        {
          title: 'Database',
          href: '/reports/database',
          icon: Database,
        },
        {
          title: 'Log API',
          href: '/reports/logs',
          icon: Activity,
        },
      ],
    },
  ];

  const handleNavigation = (href: string) => {
    router.push(href);
  };

  const getStatusIcon = () => {
    switch (systemStatus) {
      case 'healthy':
        return <CheckCircle2 className="h-3 w-3 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="h-3 w-3 text-yellow-500" />;
      case 'critical':
        return <XCircle className="h-3 w-3 text-red-500" />;
    }
  };

  const getStatusText = () => {
    switch (systemStatus) {
      case 'healthy':
        return 'Semua sistem beroperasi normal';
      case 'warning':
        return 'Beberapa masalah terdeteksi';
      case 'critical':
        return 'Masalah kritis terdeteksi';
    }
  };

  return (
    <Sidebar variant="inset" className="border-r border-border/40">
      <SidebarHeader className="border-b border-border/40 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Shield className="h-4 w-4" />
          </div>
          {state === 'expanded' && (
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                Super Admin
              </span>
              <div className="flex items-center gap-1">
                {getStatusIcon()}
                <span className="text-xs text-gray-600 dark:text-gray-400">
                  {getStatusText()}
                </span>
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <div className="h-full">
          <SidebarGroup>
            <SidebarGroupLabel>Navigasi</SidebarGroupLabel>
            <SidebarMenu>
              {navigation.map((item) => (
                <SidebarMenuItem key={item.title}>
                  {item.subItems ? (
                    <div className="w-full">
                      <SidebarMenuButton
                        onClick={() => toggleMenu(item.title)}
                        tooltip={item.title}
                        className={cn(
                          'w-full justify-between hover:bg-blue-50 dark:hover:bg-blue-950/50',
                          item.isActive && 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300',
                          expandedMenus.has(item.title) && 'bg-blue-50 dark:bg-blue-950/30'
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.badge && item.badge > 0 && (
                            <Badge 
                              variant={item.badgeVariant || 'secondary'} 
                              className="h-5 px-1.5 text-xs"
                            >
                              {item.badge}
                            </Badge>
                          )}
                          <ChevronDown className={cn(
                            "h-4 w-4 transition-transform duration-200",
                            expandedMenus.has(item.title) && "rotate-180"
                          )} />
                        </div>
                      </SidebarMenuButton>
                      <AnimatePresence>
                        {expandedMenus.has(item.title) && (
                          <motion.div 
                            className="mt-1"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2, ease: "easeInOut" }}
                          >
                            <SidebarMenuSub>
                              {item.subItems.map((subItem) => (
                                <SidebarMenuSubItem key={subItem.href}>
                                  <SidebarMenuSubButton
                                    onClick={() => handleNavigation(subItem.href)}
                                    className={cn(
                                      'hover:bg-blue-50 dark:hover:bg-blue-950/30',
                                      pathname === subItem.href && 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                                    )}
                                  >
                                    <div className="flex items-center gap-3">
                                      {subItem.icon && <subItem.icon className="h-3 w-3" />}
                                      <span>{subItem.title}</span>
                                    </div>
                                    {subItem.badge && subItem.badge > 0 && (
                                      <Badge 
                                        variant="destructive" 
                                        className="ml-auto h-4 px-1 text-xs"
                                      >
                                        {subItem.badge}
                                      </Badge>
                                    )}
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              ))}
                            </SidebarMenuSub>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ) : (
                    <SidebarMenuButton
                      onClick={() => item.href && handleNavigation(item.href)}
                      tooltip={item.title}
                      className={cn(
                        'hover:bg-blue-50 dark:hover:bg-blue-950/50',
                        item.isActive && 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </div>
                      {item.badge && item.badge > 0 && (
                        <Badge 
                          variant={item.badgeVariant || 'secondary'} 
                          className="ml-auto h-5 px-1.5 text-xs"
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </SidebarMenuButton>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>

          <Separator className="my-4" />

          <SidebarGroup>
            <SidebarGroupLabel>Sistem</SidebarGroupLabel>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => handleNavigation('/settings')}
                  tooltip="Pengaturan"
                  className="hover:bg-gray-50 dark:hover:bg-gray-900/50"
                >
                  <div className="flex items-center gap-3">
                    <Settings className="h-4 w-4" />
                    <span>Pengaturan</span>
                  </div>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => handleNavigation('/notifications')}
                  tooltip="Notifikasi"
                  className="hover:bg-gray-50 dark:hover:bg-gray-900/50"
                >
                  <div className="flex items-center gap-3">
                    <Bell className="h-4 w-4" />
                    <span>Notifikasi</span>
                  </div>
                  {notifications.monitoring > 0 && (
                    <Badge
                      variant="destructive"
                      className="ml-auto h-5 px-1.5 text-xs"
                    >
                      {notifications.monitoring}
                    </Badge>
                  )}
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}