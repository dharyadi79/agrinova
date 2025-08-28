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
  ChevronLeft,
  ChevronRight,
  Home,
  Shield,
  Activity,
} from 'lucide-react';

import { User, ROLE_NAVIGATION } from '@/types/auth';
import { PermissionManager } from '@/lib/auth/permissions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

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
};

interface SidebarProps {
  user: User;
  onClose?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function Sidebar({ 
  user, 
  onClose, 
  isCollapsed = false, 
  onToggleCollapse 
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  
  const roleInfo = PermissionManager.getRoleDisplayInfo(user.role);
  const navigationItems = ROLE_NAVIGATION[user.role] || [];

  const handleNavigation = (path: string) => {
    router.push(path);
    onClose?.();
  };

  return (
    <motion.div 
      className={cn(
        "h-full bg-gradient-to-b from-background via-muted/10 to-background shadow-xl flex flex-col border-r border-border",
        "dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 dark:border-slate-700/50",
        "transition-all duration-300 ease-in-out",
        isCollapsed ? "w-20" : "w-64"
      )}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Header */}
      <div className={cn(
        "p-6 border-b border-border dark:border-slate-700/50 relative",
        isCollapsed && "p-4"
      )}>
        <div className="flex items-center justify-between">
          <motion.div 
            className="flex items-center space-x-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            <div className="relative">
              <div className="p-2.5 bg-gradient-to-br from-emerald-400 to-green-500 rounded-xl shadow-lg">
                <Leaf className="h-6 w-6 text-white" />
              </div>
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-slate-900 flex items-center justify-center">
                <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
              </div>
            </div>
            {!isCollapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
              >
                <h2 className="text-xl font-bold text-foreground dark:text-white">AgrInova</h2>
                <p className="text-xs text-muted-foreground dark:text-slate-400 font-medium">Digital Palm Oil System</p>
              </motion.div>
            )}
          </motion.div>
          
          {/* Close button for mobile */}
          {onClose && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="lg:hidden text-muted-foreground hover:text-foreground hover:bg-muted dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700/50"
            >
              <X className="h-5 w-5" />
            </Button>
          )}

          {/* Collapse toggle for desktop */}
          {onToggleCollapse && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleCollapse}
              className="hidden lg:flex text-muted-foreground hover:text-foreground hover:bg-muted dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700/50 p-2"
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </Button>
          )}
        </div>
        
        {/* User role badge */}
        {!isCollapsed && (
          <motion.div 
            className="mt-4"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Badge className={cn(
              "text-xs font-semibold px-3 py-1.5 rounded-full",
              roleInfo.color === 'bg-blue-100 text-blue-800 border-blue-200' 
                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' 
                : roleInfo.color === 'bg-green-100 text-green-800 border-green-200'
                ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                : roleInfo.color === 'bg-purple-100 text-purple-800 border-purple-200'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : roleInfo.color === 'bg-orange-100 text-orange-800 border-orange-200'
                ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30'
                : 'bg-red-500/20 text-red-300 border border-red-500/30'
            )}>
              {roleInfo.label}
            </Badge>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              {roleInfo.description}
            </p>
          </motion.div>
        )}
      </div>

      {/* Navigation */}
      <nav className={cn(
        "flex-1 px-4 py-6 space-y-1 overflow-y-auto scrollbar-thin scrollbar-thumb-muted-foreground scrollbar-track-transparent dark:scrollbar-thumb-slate-600",
        isCollapsed && "px-2"
      )}>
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
              <div className="relative group">
                <button
                  onClick={() => handleNavigation(item.path)}
                  className={cn(
                    "w-full flex items-center space-x-3 px-3 py-3 rounded-xl text-sm font-medium transition-all duration-200 relative overflow-hidden",
                    isActive
                      ? "bg-gradient-to-r from-emerald-500/20 to-green-500/20 text-emerald-600 dark:text-emerald-300 shadow-lg border border-emerald-500/30"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700/50 hover:shadow-md",
                    isCollapsed && "justify-center px-3"
                  )}
                >
                  {/* Active indicator */}
                  {isActive && (
                    <motion.div
                      className="absolute left-0 top-0 w-1 h-full bg-gradient-to-b from-emerald-400 to-green-500 rounded-r-full"
                      layoutId="activeIndicator"
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                  )}
                  
                  <div className={cn(
                    "relative",
                    isActive && "drop-shadow-sm"
                  )}>
                    <IconComponent className="h-5 w-5 flex-shrink-0" />
                    {isActive && (
                      <motion.div
                        className="absolute inset-0 bg-emerald-400/30 rounded-full"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.2 }}
                      />
                    )}
                  </div>
                  
                  {!isCollapsed && (
                    <span className="flex-1 text-left truncate">{item.label}</span>
                  )}
                  
                  {!isCollapsed && isActive && (
                    <motion.div 
                      className="w-2 h-2 bg-emerald-400 rounded-full shadow-sm"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.1 }}
                    />
                  )}
                </button>
                
                {/* Tooltip for collapsed state */}
                {isCollapsed && (
                  <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-2 bg-background dark:bg-slate-800 text-foreground dark:text-white text-sm rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap border border-border dark:border-slate-600 z-50">
                    {item.label}
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-2 h-2 bg-background dark:bg-slate-800 border-l border-b border-border dark:border-slate-600 rotate-45" />
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className={cn(
        "p-4 border-t border-border dark:border-slate-700/50 space-y-3",
        isCollapsed && "p-2"
      )}>
        {/* System status */}
        <motion.div
          className={cn(
            "bg-muted/50 dark:bg-slate-800/50 rounded-xl p-3 border border-border dark:border-slate-700/50",
            isCollapsed && "p-2"
          )}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className={cn(
            "flex items-center space-x-2",
            isCollapsed && "justify-center"
          )}>
            <div className="relative">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              <div className="absolute inset-0 w-2 h-2 bg-emerald-400 rounded-full animate-ping opacity-30" />
            </div>
            {!isCollapsed && (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">Real-time Active</span>
            )}
          </div>
          {!isCollapsed && (
            <p className="text-xs text-muted-foreground dark:text-slate-400 mt-1.5">
              System connected & syncing
            </p>
          )}
        </motion.div>
        
      </div>
    </motion.div>
  );
}