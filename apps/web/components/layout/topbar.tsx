'use client';

import * as React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { 
  Bell, 
  Settings, 
  LogOut, 
  User, 
  Menu, 
  X,
  ChevronDown,
  RefreshCw,
  Search,
  ChevronRight,
  Home,
  Globe,
  Shield,
  HelpCircle,
  Moon,
  Sun,
  Monitor,
  Maximize2,
  Minimize2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

import { useAuth } from '@/hooks/use-auth';
import { usePermissions } from '@/components/auth/protected-route';
import { PermissionManager } from '@/lib/auth/permissions';
import { useThemeMode } from '@/hooks/use-theme';
import { Button } from '@/components/ui/button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { NotificationCenter } from '../notifications/notification-center';

interface TopbarProps {
  title?: string;
  description?: string;
  breadcrumbItems?: Array<{ label: string; href?: string }>;
  actions?: React.ReactNode;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export function Topbar({
  title,
  description,
  breadcrumbItems = [],
  actions,
  isFullscreen = false,
  onToggleFullscreen,
}: TopbarProps) {
  const { user, logout } = useAuth();
  const { canPerformAction } = usePermissions();
  const { mode, resolvedTheme, setTheme, isDark, isLight, isSystem } = useThemeMode();
  const router = useRouter();
  const pathname = usePathname();
  
  const [showNotifications, setShowNotifications] = React.useState(false);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [isOnline, setIsOnline] = React.useState(true);

  const roleInfo = user ? PermissionManager.getRoleDisplayInfo(user.role) : null;

  // Monitor online status
  React.useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Berhasil logout');
      router.push('/login');
    } catch (error) {
      toast.error('Gagal logout');
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      // Simulate data refresh
      await new Promise(resolve => setTimeout(resolve, 1000));
      toast.success('Data berhasil diperbarui');
      window.location.reload();
    } catch (error) {
      toast.error('Gagal memperbarui data');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  const userInitials = user?.name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase() || 'U';

  const getCurrentTime = () => {
    return new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const [currentTime, setCurrentTime] = React.useState(getCurrentTime());

  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(getCurrentTime());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!user) return null;

  return (
    <>
      <motion.header 
        className="bg-background/95 backdrop-blur-md shadow-sm border-b border-border/80 sticky top-0 z-30 dark:bg-background/90"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Left side */}
          <div className="flex items-center space-x-4 min-w-0 flex-1">
            {/* Sidebar trigger */}
            <SidebarTrigger className="-ml-1" />
            
            {/* Separator */}
            <div className="h-6 w-px bg-border mx-2" />

            {/* Title and Breadcrumb */}
            <div className="min-w-0 flex-1">
              {/* Title */}
              {title && (
                <div className="flex items-center space-x-2 mb-1">
                  <div className="w-1 h-6 bg-gradient-to-b from-primary to-primary/80 rounded-full" />
                  <h1 className="text-xl font-bold text-foreground truncate">
                    {title}
                  </h1>
                </div>
              )}
              
              {/* Breadcrumb */}
              {breadcrumbItems.length > 0 && (
                <nav className="flex items-center space-x-1 text-sm" aria-label="Breadcrumb">
                  <button
                    onClick={() => router.push('/dashboard')}
                    className="flex items-center text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Home className="h-3 w-3 mr-1" />
                    <span className="text-xs">Dashboard</span>
                  </button>
                  {breadcrumbItems.map((item, index) => (
                    <React.Fragment key={index}>
                      <ChevronRight className="h-3 w-3 text-muted-foreground/50" />
                      {item.href ? (
                        <button
                          onClick={() => router.push(item.href!)}
                          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {item.label}
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-primary">
                          {item.label}
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </nav>
              )}
              
              {/* Description */}
              {description && (
                <p className="text-sm text-muted-foreground truncate mt-1">
                  {description}
                </p>
              )}
            </div>

            {/* Search */}
            <div className="hidden md:flex items-center">
              <form onSubmit={handleSearch} className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search..."
                  className="pl-9 pr-4 w-64 h-9 text-sm"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </form>
            </div>
          </div>

          {/* Right side */}
          <div className="flex items-center space-x-3">
            {/* Connection status */}
            <motion.div 
              className={cn(
                "hidden sm:flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs font-medium border",
                isOnline 
                  ? "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800"
                  : "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800"
              )}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
            >
              {isOnline ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <WifiOff className="h-3 w-3" />
              )}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </motion.div>

            {/* Time */}
            <div className="hidden lg:flex items-center text-xs font-mono text-muted-foreground bg-muted px-3 py-1.5 rounded-full border">
              {currentTime}
            </div>

            {/* Fullscreen toggle */}
            {onToggleFullscreen && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onToggleFullscreen}
                className="hidden lg:flex"
                title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </Button>
            )}

            {/* Refresh button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Refresh data"
            >
              <RefreshCw className={cn(
                "h-4 w-4 transition-transform duration-200",
                isRefreshing && "animate-spin"
              )} />
            </Button>

            {/* Notifications */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowNotifications(!showNotifications)}
              className={cn(
                "relative",
                showNotifications && "bg-accent text-accent-foreground"
              )}
              title="Notifications"
            >
              <Bell className="h-5 w-5" />
              <motion.div
                className="absolute -top-1 -right-1"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
              >
                <Badge 
                  variant="destructive" 
                  className="h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs font-semibold"
                >
                  3
                </Badge>
              </motion.div>
            </Button>

            {/* User menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  className="flex items-center space-x-3 h-10 px-3 rounded-xl transition-colors duration-200"
                >
                  <Avatar className="h-8 w-8 ring-2 ring-border">
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback className="text-xs font-semibold bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden md:block text-left">
                    <p className="text-sm font-semibold text-foreground truncate max-w-32">
                      {user.name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {roleInfo?.label}
                    </p>
                  </div>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              
              <DropdownMenuContent 
                align="end" 
                className="w-80 p-4 bg-background/95 backdrop-blur-md border shadow-xl rounded-xl"
              >
                {/* User info header */}
                <div className="flex items-center space-x-3 p-3 bg-muted/50 rounded-lg border mb-3">
                  <Avatar className="h-12 w-12 ring-2 ring-primary/20">
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback className="text-sm font-bold bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{user.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                    <Badge variant="secondary" className="mt-1 text-xs font-medium">
                      {roleInfo?.label}
                    </Badge>
                  </div>
                </div>

                <DropdownMenuGroup>
                  <DropdownMenuItem 
                    onClick={() => router.push('/profile')}
                    className="flex items-center space-x-3 px-3 py-2.5 rounded-lg cursor-pointer"
                  >
                    <User className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium text-foreground">Profil Saya</p>
                      <p className="text-xs text-muted-foreground">Kelola informasi profil</p>
                    </div>
                  </DropdownMenuItem>
                  
                  {canPerformAction('manage_users') && (
                    <DropdownMenuItem 
                      onClick={() => router.push('/settings')}
                      className="flex items-center space-x-3 px-3 py-2.5 rounded-lg cursor-pointer"
                    >
                      <Settings className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium text-foreground">Pengaturan</p>
                        <p className="text-xs text-muted-foreground">Konfigurasi sistem</p>
                      </div>
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuItem className="flex items-center space-x-3 px-3 py-2.5 rounded-lg cursor-pointer">
                    <HelpCircle className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium text-foreground">Bantuan</p>
                      <p className="text-xs text-muted-foreground">Panduan penggunaan</p>
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuGroup>

                <DropdownMenuSeparator className="my-3" />

                {/* Theme selector */}
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3">
                    Appearance
                  </DropdownMenuLabel>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-muted rounded-lg mb-3">
                    {[
                      { value: 'light', icon: Sun, label: 'Light' },
                      { value: 'dark', icon: Moon, label: 'Dark' },
                      { value: 'system', icon: Monitor, label: 'System' },
                    ].map((option) => (
                      <button
                        key={option.value}
                        onClick={() => setTheme(option.value as any)}
                        className={cn(
                          "flex flex-col items-center space-y-1 px-3 py-2 rounded-md text-xs font-medium transition-colors duration-200",
                          mode === option.value
                            ? "bg-background text-foreground shadow-sm border"
                            : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                        )}
                      >
                        <option.icon className="h-4 w-4" />
                        <span>{option.label}</span>
                      </button>
                    ))}
                  </div>
                  
                  {/* Link to full appearance settings */}
                  <DropdownMenuItem 
                    onClick={() => router.push('/dashboard/settings/appearance')}
                    className="flex items-center space-x-3 px-3 py-2.5 rounded-lg cursor-pointer"
                  >
                    <Settings className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium text-foreground">More Options</p>
                      <p className="text-xs text-muted-foreground">Customize appearance</p>
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuGroup>

                <DropdownMenuSeparator />

                <DropdownMenuItem 
                  onClick={handleLogout}
                  className="flex items-center space-x-3 px-3 py-2.5 rounded-lg cursor-pointer text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                  <LogOut className="h-4 w-4" />
                  <div>
                    <p className="text-sm font-medium">Logout</p>
                    <p className="text-xs text-red-500 dark:text-red-400">Keluar dari sistem</p>
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Custom actions */}
            {actions}
          </div>
        </div>
      </motion.header>

      {/* Notification center */}
      <NotificationCenter 
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
      />
    </>
  );
}