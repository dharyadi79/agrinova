'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  User,
  Mail,
  Phone,
  Building,
  MapPin,
  Grid3X3,
  CreditCard,
  Calendar,
  Clock,
  Settings,
  Bell,
  Shield,
  Eye,
  EyeOff,
  Save,
  Edit2,
  Camera,
  Globe,
  Moon,
  Sun,
  Monitor,
  RefreshCw,
  LogOut
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { User as UserType, UserRole, USER_ROLE_LABELS, USER_ROLE_DESCRIPTIONS } from '@/types/auth';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface ProfileFormData {
  name: string;
  email: string;
  phoneNumber: string;
  position: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  preferences: {
    language: 'id' | 'en';
    theme: 'light' | 'dark' | 'auto';
    notifications: {
      email: boolean;
      push: boolean;
      sms: boolean;
    };
    dashboard: {
      defaultView: string;
      autoRefresh: boolean;
      refreshInterval: number;
    };
  };
}

export default function ProfilePage() {
  const { user, updateProfile, logout } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  
  const [formData, setFormData] = useState<ProfileFormData>({
    name: '',
    email: '',
    phoneNumber: '',
    position: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    preferences: {
      language: 'id',
      theme: 'auto',
      notifications: {
        email: true,
        push: true,
        sms: false,
      },
      dashboard: {
        defaultView: 'overview',
        autoRefresh: true,
        refreshInterval: 30000,
      }
    }
  });

  const [isEditing, setIsEditing] = useState(false);
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);

  // Initialize form data
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: user.name || '',
        email: user.email || '',
        phoneNumber: user.phoneNumber || '',
        position: user.position || '',
        // Load preferences from localStorage or use defaults
        preferences: {
          language: (localStorage.getItem('app-language') as 'id' | 'en') || 'id',
          theme: (localStorage.getItem('app-theme') as 'light' | 'dark' | 'auto') || 'auto',
          notifications: {
            email: JSON.parse(localStorage.getItem('notifications-email') || 'true'),
            push: JSON.parse(localStorage.getItem('notifications-push') || 'true'),
            sms: JSON.parse(localStorage.getItem('notifications-sms') || 'false'),
          },
          dashboard: {
            defaultView: localStorage.getItem('dashboard-default-view') || 'overview',
            autoRefresh: JSON.parse(localStorage.getItem('dashboard-auto-refresh') || 'true'),
            refreshInterval: parseInt(localStorage.getItem('dashboard-refresh-interval') || '30000'),
          }
        }
      }));
    }
  }, [user]);

  // Redirect if no user
  useEffect(() => {
    if (!user) {
      router.push('/login');
    }
  }, [user, router]);

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const handleSaveProfile = async () => {
    try {
      setIsLoading(true);
      
      // Validate passwords if changing
      if (formData.newPassword) {
        if (!formData.currentPassword) {
          toast({
            title: 'Error',
            description: 'Password saat ini wajib diisi untuk mengubah password',
            variant: 'destructive',
          });
          return;
        }
        if (formData.newPassword !== formData.confirmPassword) {
          toast({
            title: 'Error',
            description: 'Password baru dan konfirmasi password tidak sama',
            variant: 'destructive',
          });
          return;
        }
        if (formData.newPassword.length < 6) {
          toast({
            title: 'Error',
            description: 'Password minimal 6 karakter',
            variant: 'destructive',
          });
          return;
        }
      }

      // Prepare update data
      const updateData: Partial<UserType> = {
        name: formData.name,
        phoneNumber: formData.phoneNumber,
        position: formData.position,
      };

      // Include password if changing
      if (formData.newPassword) {
        (updateData as any).currentPassword = formData.currentPassword;
        (updateData as any).newPassword = formData.newPassword;
      }

      // Update profile
      await updateProfile(updateData);
      
      // Save preferences to localStorage
      localStorage.setItem('app-language', formData.preferences.language);
      localStorage.setItem('app-theme', formData.preferences.theme);
      localStorage.setItem('notifications-email', JSON.stringify(formData.preferences.notifications.email));
      localStorage.setItem('notifications-push', JSON.stringify(formData.preferences.notifications.push));
      localStorage.setItem('notifications-sms', JSON.stringify(formData.preferences.notifications.sms));
      localStorage.setItem('dashboard-default-view', formData.preferences.dashboard.defaultView);
      localStorage.setItem('dashboard-auto-refresh', JSON.stringify(formData.preferences.dashboard.autoRefresh));
      localStorage.setItem('dashboard-refresh-interval', formData.preferences.dashboard.refreshInterval.toString());

      // Clear password fields
      setFormData(prev => ({
        ...prev,
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      }));

      setIsEditing(false);
      
      toast({
        title: 'Berhasil',
        description: 'Profil berhasil diperbarui',
      });

    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal memperbarui profil',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.push('/login');
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal logout',
        variant: 'destructive',
      });
    }
  };

  const getRoleAssignmentDisplay = () => {
    const assignments: string[] = [];
    
    if (user.assignedCompanies && Array.isArray(user.assignedCompanies) && user.assignedCompanies.length > 0) {
      assignments.push(`${user.assignedCompanies.length} Perusahaan`);
    }
    
    if (user.assignedEstates && Array.isArray(user.assignedEstates) && user.assignedEstates.length > 0) {
      assignments.push(`${user.assignedEstates.length} Estate`);
    }
    
    if (user.assignedDivisions && Array.isArray(user.assignedDivisions) && user.assignedDivisions.length > 0) {
      assignments.push(`${user.assignedDivisions.length} Divisi`);
    }
    
    return assignments.length > 0 ? assignments.join(' • ') : 'Single Assignment';
  };

  const formatLastLogin = (lastLogin?: Date) => {
    if (!lastLogin) return 'Belum pernah login';
    return new Date(lastLogin).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getThemeIcon = () => {
    switch (formData.preferences.theme) {
      case 'light': return Sun;
      case 'dark': return Moon;
      default: return Monitor;
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Profil Saya</h1>
            <p className="text-gray-600 mt-1">
              Kelola informasi profil dan preferensi akun Anda
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setIsEditing(!isEditing)}
              disabled={isLoading}
            >
              <Edit2 className="h-4 w-4 mr-2" />
              {isEditing ? 'Batalkan' : 'Edit Profil'}
            </Button>
            <Button
              variant="outline"
              onClick={() => setIsLogoutDialogOpen(true)}
              className="text-red-600 hover:text-red-700"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>

        {/* Profile Overview */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-start space-x-4">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                {(user.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="flex-1">
                <div className="flex items-center space-x-3">
                  <h2 className="text-xl font-bold">{user.name || 'User'}</h2>
                  {getRoleAssignmentDisplay() !== 'Single Assignment' && (
                    <Badge variant="secondary" className="text-xs">
                      Multi-Assignment
                    </Badge>
                  )}
                </div>
                <p className="text-gray-600">{user.email || 'No email'}</p>
                <div className="flex items-center space-x-4 mt-2">
                  <Badge className="text-xs">
                    {user.role ? USER_ROLE_LABELS[user.role] || user.role : 'Unknown Role'}
                  </Badge>
                  <span className="text-sm text-gray-500">
                    ID: {user.employeeId || 'N/A'}
                  </span>
                  {user.company && (
                    <span className="text-sm text-gray-500 flex items-center">
                      <Building className="h-3 w-3 mr-1" />
                      {user.company || 'Company'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="flex items-center space-x-2">
                <Calendar className="h-4 w-4 text-gray-400" />
                <div>
                  <span className="text-gray-500">Bergabung:</span>
                  <p className="font-medium">
                    {user.createdAt ? new Date(user.createdAt).toLocaleDateString('id-ID') : 'Tidak diketahui'}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-gray-400" />
                <div>
                  <span className="text-gray-500">Login Terakhir:</span>
                  <p className="font-medium">
                    {formatLastLogin(user.lastLogin)}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Shield className="h-4 w-4 text-gray-400" />
                <div>
                  <span className="text-gray-500">Assignment:</span>
                  <p className="font-medium">{getRoleAssignmentDisplay()}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="basic" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic">Informasi Dasar</TabsTrigger>
            <TabsTrigger value="role">Role & Assignment</TabsTrigger>
            <TabsTrigger value="preferences">Preferensi</TabsTrigger>
            <TabsTrigger value="security">Keamanan</TabsTrigger>
          </TabsList>

          {/* Basic Information */}
          <TabsContent value="basic" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Informasi Personal</CardTitle>
                <CardDescription>
                  Informasi dasar tentang profil Anda
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nama Lengkap</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="name"
                        value={formData.name}
                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                        disabled={!isEditing}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="email"
                        value={formData.email}
                        disabled
                        className="pl-10 bg-gray-50"
                      />
                    </div>
                    <p className="text-xs text-gray-500">Email tidak dapat diubah</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">Nomor Telepon</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="phone"
                        value={formData.phoneNumber}
                        onChange={(e) => setFormData(prev => ({ ...prev, phoneNumber: e.target.value }))}
                        disabled={!isEditing}
                        className="pl-10"
                        placeholder="08123456789"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="position">Jabatan</Label>
                    <div className="relative">
                      <CreditCard className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="position"
                        value={formData.position}
                        onChange={(e) => setFormData(prev => ({ ...prev, position: e.target.value }))}
                        disabled={!isEditing}
                        className="pl-10"
                        placeholder="Contoh: Kepala Mandor"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Role & Assignment */}
          <TabsContent value="role" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Role & Hak Akses</CardTitle>
                <CardDescription>
                  Informasi tentang role dan assignment Anda dalam sistem
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-gray-700">Role Saat Ini</Label>
                    <div className="mt-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-medium text-blue-900">{user.role ? USER_ROLE_LABELS[user.role] || user.role : 'Unknown Role'}</h3>
                          <p className="text-sm text-blue-700">{user.role ? USER_ROLE_DESCRIPTIONS[user.role] || 'No description available' : 'No description available'}</p>
                        </div>
                        <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-300">
                          {user.role || 'Unknown'}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  {/* Company Assignment */}
                  {user.company && (
                    <div>
                      <Label className="text-sm font-medium text-gray-700">Perusahaan</Label>
                      <div className="mt-2 flex items-center space-x-2">
                        <Building className="h-4 w-4 text-gray-400" />
                        <span className="font-medium">{user.company || 'Company'}</span>
                        {user.assignedCompanies && Array.isArray(user.assignedCompanies) && user.assignedCompanies.length > 1 && (
                          <Badge variant="secondary" className="text-xs">
                            +{user.assignedCompanies.length - 1} lainnya
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Estate Assignment */}
                  {user.estate && (
                    <div>
                      <Label className="text-sm font-medium text-gray-700">Estate</Label>
                      <div className="mt-2 flex items-center space-x-2">
                        <MapPin className="h-4 w-4 text-gray-400" />
                        <span className="font-medium">{user.estate || 'Estate'}</span>
                        {user.assignedEstates && Array.isArray(user.assignedEstates) && user.assignedEstates.length > 1 && (
                          <Badge variant="secondary" className="text-xs">
                            +{user.assignedEstates.length - 1} lainnya
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Division Assignment */}
                  {user.divisi && (
                    <div>
                      <Label className="text-sm font-medium text-gray-700">Divisi</Label>
                      <div className="mt-2 flex items-center space-x-2">
                        <Grid3X3 className="h-4 w-4 text-gray-400" />
                        <span className="font-medium">{user.divisi || 'Divisi'}</span>
                        {user.assignedDivisions && Array.isArray(user.assignedDivisions) && user.assignedDivisions.length > 1 && (
                          <Badge variant="secondary" className="text-xs">
                            +{user.assignedDivisions.length - 1} lainnya
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Reporting Relationship */}
                  {user.reportingToAreaManagerName && (
                    <div>
                      <Label className="text-sm font-medium text-gray-700">Atasan Langsung</Label>
                      <div className="mt-2 p-3 bg-orange-50 rounded-lg border border-orange-200">
                        <div className="flex items-center space-x-2">
                          <User className="h-4 w-4 text-orange-500" />
                          <span className="font-medium text-orange-900">{user.reportingToAreaManagerName || 'Area Manager'}</span>
                          <Badge variant="outline" className="text-xs bg-orange-100 text-orange-800 border-orange-300">
                            Area Manager
                          </Badge>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <Separator />

                {/* Permissions */}
                <div>
                  <Label className="text-sm font-medium text-gray-700">Hak Akses</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {user.permissions && Array.isArray(user.permissions) && user.permissions.slice(0, 8).map((permission, index) => (
                      <Badge key={`permission-${index}`} variant="secondary" className="text-xs">
                        {typeof permission === 'string' 
                          ? permission.replace(':', ': ').replace('_', ' ')
                          : String(permission)
                        }
                      </Badge>
                    ))}
                    {user.permissions && Array.isArray(user.permissions) && user.permissions.length > 8 && (
                      <Badge variant="outline" className="text-xs">
                        +{user.permissions.length - 8} lainnya
                      </Badge>
                    )}
                    {(!user.permissions || !Array.isArray(user.permissions) || user.permissions.length === 0) && (
                      <Badge variant="outline" className="text-xs">
                        Tidak ada permissions
                      </Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Preferences */}
          <TabsContent value="preferences" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Preferensi Aplikasi</CardTitle>
                <CardDescription>
                  Sesuaikan pengalaman penggunaan aplikasi Anda
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <Label className="text-sm font-medium">Bahasa</Label>
                      <Select 
                        value={formData.preferences.language}
                        onValueChange={(value: 'id' | 'en') => 
                          setFormData(prev => ({ 
                            ...prev, 
                            preferences: { ...prev.preferences, language: value }
                          }))
                        }
                        disabled={!isEditing}
                      >
                        <SelectTrigger className="mt-2">
                          <div className="flex items-center space-x-2">
                            <Globe className="h-4 w-4" />
                            <SelectValue />
                          </div>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="id">Bahasa Indonesia</SelectItem>
                          <SelectItem value="en">English</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-sm font-medium">Tema</Label>
                      <Select 
                        value={formData.preferences.theme}
                        onValueChange={(value: 'light' | 'dark' | 'auto') => 
                          setFormData(prev => ({ 
                            ...prev, 
                            preferences: { ...prev.preferences, theme: value }
                          }))
                        }
                        disabled={!isEditing}
                      >
                        <SelectTrigger className="mt-2">
                          <div className="flex items-center space-x-2">
                            {React.createElement(getThemeIcon(), { className: "h-4 w-4" })}
                            <SelectValue />
                          </div>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="light">
                            <div className="flex items-center space-x-2">
                              <Sun className="h-4 w-4" />
                              <span>Light</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="dark">
                            <div className="flex items-center space-x-2">
                              <Moon className="h-4 w-4" />
                              <span>Dark</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="auto">
                            <div className="flex items-center space-x-2">
                              <Monitor className="h-4 w-4" />
                              <span>Sistem</span>
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <Label className="text-sm font-medium">Dashboard Default</Label>
                      <Select 
                        value={formData.preferences.dashboard.defaultView}
                        onValueChange={(value) => 
                          setFormData(prev => ({ 
                            ...prev, 
                            preferences: { 
                              ...prev.preferences, 
                              dashboard: { ...prev.preferences.dashboard, defaultView: value }
                            }
                          }))
                        }
                        disabled={!isEditing}
                      >
                        <SelectTrigger className="mt-2">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="overview">Overview</SelectItem>
                          <SelectItem value="analytics">Analytics</SelectItem>
                          <SelectItem value="reports">Reports</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-sm font-medium">Auto Refresh Dashboard</Label>
                        <p className="text-xs text-gray-500">Otomatis memuat data terbaru</p>
                      </div>
                      <Switch
                        checked={formData.preferences.dashboard.autoRefresh}
                        onCheckedChange={(checked) =>
                          setFormData(prev => ({ 
                            ...prev, 
                            preferences: { 
                              ...prev.preferences, 
                              dashboard: { ...prev.preferences.dashboard, autoRefresh: checked }
                            }
                          }))
                        }
                        disabled={!isEditing}
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Notifications */}
                <div>
                  <Label className="text-sm font-medium">Notifikasi</Label>
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Mail className="h-4 w-4 text-gray-400" />
                        <div>
                          <p className="text-sm font-medium">Email</p>
                          <p className="text-xs text-gray-500">Terima notifikasi via email</p>
                        </div>
                      </div>
                      <Switch
                        checked={formData.preferences.notifications.email}
                        onCheckedChange={(checked) =>
                          setFormData(prev => ({ 
                            ...prev, 
                            preferences: { 
                              ...prev.preferences, 
                              notifications: { ...prev.preferences.notifications, email: checked }
                            }
                          }))
                        }
                        disabled={!isEditing}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Bell className="h-4 w-4 text-gray-400" />
                        <div>
                          <p className="text-sm font-medium">Push Notification</p>
                          <p className="text-xs text-gray-500">Notifikasi langsung di browser</p>
                        </div>
                      </div>
                      <Switch
                        checked={formData.preferences.notifications.push}
                        onCheckedChange={(checked) =>
                          setFormData(prev => ({ 
                            ...prev, 
                            preferences: { 
                              ...prev.preferences, 
                              notifications: { ...prev.preferences.notifications, push: checked }
                            }
                          }))
                        }
                        disabled={!isEditing}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Phone className="h-4 w-4 text-gray-400" />
                        <div>
                          <p className="text-sm font-medium">SMS</p>
                          <p className="text-xs text-gray-500">Notifikasi via SMS (premium)</p>
                        </div>
                      </div>
                      <Switch
                        checked={formData.preferences.notifications.sms}
                        onCheckedChange={(checked) =>
                          setFormData(prev => ({ 
                            ...prev, 
                            preferences: { 
                              ...prev.preferences, 
                              notifications: { ...prev.preferences.notifications, sms: checked }
                            }
                          }))
                        }
                        disabled={!isEditing}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Security */}
          <TabsContent value="security" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Keamanan</CardTitle>
                <CardDescription>
                  Kelola password dan pengaturan keamanan akun Anda
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword">Password Saat Ini</Label>
                    <div className="relative">
                      <Input
                        id="currentPassword"
                        type={showPasswords.current ? 'text' : 'password'}
                        value={formData.currentPassword}
                        onChange={(e) => setFormData(prev => ({ ...prev, currentPassword: e.target.value }))}
                        disabled={!isEditing}
                        placeholder={isEditing ? "Masukkan password saat ini" : "••••••••"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(prev => ({ ...prev, current: !prev.current }))}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        disabled={!isEditing}
                      >
                        {showPasswords.current ? (
                          <EyeOff className="h-4 w-4 text-gray-400" />
                        ) : (
                          <Eye className="h-4 w-4 text-gray-400" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="newPassword">Password Baru</Label>
                    <div className="relative">
                      <Input
                        id="newPassword"
                        type={showPasswords.new ? 'text' : 'password'}
                        value={formData.newPassword}
                        onChange={(e) => setFormData(prev => ({ ...prev, newPassword: e.target.value }))}
                        disabled={!isEditing}
                        placeholder={isEditing ? "Masukkan password baru" : "••••••••"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(prev => ({ ...prev, new: !prev.new }))}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        disabled={!isEditing}
                      >
                        {showPasswords.new ? (
                          <EyeOff className="h-4 w-4 text-gray-400" />
                        ) : (
                          <Eye className="h-4 w-4 text-gray-400" />
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-gray-500">Minimal 6 karakter</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Konfirmasi Password Baru</Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showPasswords.confirm ? 'text' : 'password'}
                        value={formData.confirmPassword}
                        onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                        disabled={!isEditing}
                        placeholder={isEditing ? "Ulangi password baru" : "••••••••"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(prev => ({ ...prev, confirm: !prev.confirm }))}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        disabled={!isEditing}
                      >
                        {showPasswords.confirm ? (
                          <EyeOff className="h-4 w-4 text-gray-400" />
                        ) : (
                          <Eye className="h-4 w-4 text-gray-400" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Security Info */}
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <Shield className="h-5 w-5 text-yellow-600 mt-0.5" />
                    <div>
                      <h4 className="font-medium text-yellow-900">Tips Keamanan</h4>
                      <ul className="mt-2 text-sm text-yellow-700 space-y-1">
                        <li>• Gunakan password yang kuat dengan kombinasi huruf, angka, dan simbol</li>
                        <li>• Jangan bagikan password Anda kepada siapapun</li>
                        <li>• Logout dari perangkat yang tidak dikenal</li>
                        <li>• Ganti password secara berkala</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Save Button */}
        {isEditing && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-end space-x-4 pt-4"
          >
            <Button
              variant="outline"
              onClick={() => setIsEditing(false)}
              disabled={isLoading}
            >
              Batal
            </Button>
            <Button onClick={handleSaveProfile} disabled={isLoading}>
              <Save className="h-4 w-4 mr-2" />
              {isLoading ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </motion.div>
        )}
      </motion.div>

      {/* Logout Confirmation Dialog */}
      <Dialog open={isLogoutDialogOpen} onOpenChange={setIsLogoutDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi Logout</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin keluar dari aplikasi? 
              Anda akan diarahkan ke halaman login.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end space-x-2 mt-4">
            <Button 
              variant="outline" 
              onClick={() => setIsLogoutDialogOpen(false)}
            >
              Batal
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}