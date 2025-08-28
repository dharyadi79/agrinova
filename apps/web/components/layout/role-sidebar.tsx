'use client';

import * as React from 'react';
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
  X,
  Leaf,
  UserCheck,
  Globe,
  MapPin,
  Grid3X3,
  Square,
  UserCog,
} from 'lucide-react';

import { User, ROLE_NAVIGATION } from '@/types/auth';
import { PermissionManager } from '@/lib/auth/permissions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// Icon mapping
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
  UserCheck,
  Globe,
  MapPin,
  Grid3X3,
  Square,
  UserCog,
};

interface RoleSidebarProps {
  user: User;
  onClose?: () => void;
}

export function RoleSidebar({ user, onClose }: RoleSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  
  const roleInfo = PermissionManager.getRoleDisplayInfo(user.role);
  const navigationItems = ROLE_NAVIGATION[user.role] || [];

  const handleNavigation = (path: string) => {
    router.push(path);
    onClose?.();
  };

  return (
    <div className="h-full bg-white dark:bg-gray-900 shadow-lg flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
              <Leaf className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Agrinova</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Dashboard System</p>
            </div>
          </div>
          {onClose && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="lg:hidden"
            >
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>
        
        {/* User role badge */}
        <div className="mt-4">
          <Badge className={`${roleInfo.color} text-xs font-medium`}>
            {roleInfo.label}
          </Badge>
          <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{roleInfo.description}</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
        {navigationItems.map((item, index) => {
          const IconComponent = iconMap[item.icon as keyof typeof iconMap] || BarChart3;
          const isActive = pathname === item.path || pathname.startsWith(item.path + '/');
          
          return (
            <motion.div
              key={item.path}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, delay: index * 0.05 }}
            >
              <button
                onClick={() => handleNavigation(item.path)}
                className={cn(
                  'w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800/50'
                    : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800'
                )}
              >
                <IconComponent className="h-5 w-5" />
                <span className="flex-1 text-left">{item.label}</span>
                {isActive && (
                  <div className="w-2 h-2 bg-green-600 dark:bg-green-400 rounded-full" />
                )}
              </button>
            </motion.div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-3">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-xs font-medium text-gray-700 dark:text-gray-300">Status Sistem</span>
          </div>
          <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
            Terhubung & Real-time aktif
          </p>
        </div>
        
        {/* User info */}
        <div className="mt-3 text-center">
          <p className="text-xs font-medium text-gray-900 dark:text-white">{user.name}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{user.estate || user.company}</p>
        </div>
      </div>
    </div>
  );
}