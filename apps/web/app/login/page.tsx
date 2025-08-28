'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

import { LoginForm } from '@/components/auth/login-form';
import { authService } from '@/lib/auth/auth-service';
import { useAuth } from '@/hooks/use-auth';
import { LoginFormData, DEFAULT_DASHBOARD_PATHS } from '@/types/auth';
import { ApiStatusDebug } from '@/components/debug/api-status-debug';

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isAuthenticated, isApiOnline } = useAuth();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const redirectPath = searchParams.get('redirect') || null;
  const usernameParam = searchParams.get('username') || null;

  // Redirect if already authenticated
  React.useEffect(() => {
    if (isAuthenticated) {
      router.push('/dashboard');
    }
  }, [isAuthenticated, router]);

  const handleLogin = async (data: LoginFormData) => {
    setLoading(true);
    setError(null);

    try {
      // Web login MUST use real API server only - no fallback to mock
      if (!isApiOnline) {
        setError('API server tidak tersedia. Pastikan server berjalan dan coba lagi.');
        toast.error('API server tidak tersedia. Login tidak dapat dilakukan.');
        return;
      }

      // Only use real API server for web login
      const response = await authService.login(data);

      // Debug logging to see what we actually get
      console.log('🔍 Login response:', response);
      console.log('🔍 User data:', response.data?.user);
      console.log('🔍 User name:', response.data?.user?.name);

      if (response.success && response.data) {
        // Safe access to user name with fallback
        const userName = response.data.user?.name || response.data.user?.email || 'User';
        toast.success(`Selamat datang, ${userName}!`);
        
        // Use the auth hook to set the user
        login(response.data);
        
        // Redirect to role-specific dashboard
        const targetPath = redirectPath || DEFAULT_DASHBOARD_PATHS[response.data.user.role];
        router.push(targetPath);
      } else {
        setError(response.message || 'Login gagal. Periksa kredensial Anda.');
        if (response.errors) {
          // Show field-specific errors
          Object.entries(response.errors).forEach(([field, errors]) => {
            errors.forEach((error) => toast.error(error));
          });
        } else {
          toast.error(response.message || 'Login gagal. Periksa kredensial Anda.');
        }
      }
    } catch (error: any) {
      console.error('Login error:', error);
      
      // Check for password change required error
      if (error.message === 'Password change required' || 
          error.details === 'Password change required' ||
          (error.statusCode === 401 && error.message?.includes('Password change required'))) {
        toast.info('Password Anda perlu diubah sebelum melanjutkan.');
        // Redirect to password change page with username
        router.push(`/change-password?username=${encodeURIComponent(data.email)}`);
        return;
      }
      
      setError(error.message || 'Terjadi kesalahan. Silakan coba lagi.');
      toast.error(error.message || 'Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    toast.success('Fitur lupa password akan segera tersedia.');
    // In production, this would navigate to forgot password page
    // router.push('/forgot-password');
  };

  const handleQRLogin = async (data: any) => {
    setLoading(true);
    setError(null);

    try {
      toast.success(`Selamat datang via QR, ${data.user.name}!`);
      
      // Use the auth hook to set the user
      login(data);
      
      // Redirect to role-specific dashboard
      const targetPath = redirectPath || DEFAULT_DASHBOARD_PATHS[data.user.role];
      router.push(targetPath);
    } catch (error) {
      console.error('QR Login error:', error);
      setError('Terjadi kesalahan saat login dengan QR. Silakan coba lagi.');
      toast.error('Terjadi kesalahan saat login dengan QR.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Background Pattern */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.1 }}
          transition={{ duration: 2 }}
          className="absolute -top-40 -right-40 w-80 h-80 bg-green-400 rounded-full blur-3xl"
        />
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.1 }}
          transition={{ duration: 2, delay: 0.5 }}
          className="absolute -bottom-40 -left-40 w-80 h-80 bg-emerald-400 rounded-full blur-3xl"
        />
      </div>

      <div className="relative min-h-screen flex">
        {/* Left Side - Information Card */}
        <div className="hidden lg:flex lg:flex-1 lg:items-center lg:justify-center p-8">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
            className="max-w-lg"
          >
            {/* Logo and Header */}
            <div className="mb-8">
              <div className="flex items-center gap-4 mb-6">
                <div className="p-4 bg-card/90 backdrop-blur-sm rounded-2xl shadow-lg border border-primary/20">
                  <svg
                    className="h-12 w-12 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
                    />
                  </svg>
                </div>
                <div>
                  <h1 className="text-5xl font-black text-primary drop-shadow-sm dark:drop-shadow-[0_0_15px_rgba(251,191,36,0.5)] dark:text-shadow-glow">AgrInova</h1>
                </div>
              </div>
            </div>

            {/* Features Overview */}
            <div className="space-y-6 mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-4">
                Digital Plantation Management System
              </h2>
              
              <div className="grid gap-4">
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="flex items-start gap-4 p-4 bg-card/60 backdrop-blur-sm rounded-xl border border-border/50 transition-all duration-300 hover:bg-card/80 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90 cursor-default"
                >
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <svg className="h-6 w-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Pemantauan Real-time</h3>
                    <p className="text-sm text-muted-foreground">Pelacakan langsung aktivitas panen, pemeriksaan gerbang, dan metrik operasional di berbagai estate.</p>
                  </div>
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="flex items-start gap-4 p-4 bg-card/60 backdrop-blur-sm rounded-xl border border-border/50 transition-all duration-300 hover:bg-card/80 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90 cursor-default"
                >
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Alur Persetujuan</h3>
                    <p className="text-sm text-muted-foreground">Proses persetujuan yang efisien untuk data panen dengan kontrol akses berbasis peran dan notifikasi.</p>
                  </div>
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="flex items-start gap-4 p-4 bg-card/60 backdrop-blur-sm rounded-xl border border-border/50 transition-all duration-300 hover:bg-card/80 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90 cursor-default"
                >
                  <div className="p-2 bg-yellow-100 rounded-lg">
                    <svg className="h-6 w-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Sistem Gate Check</h3>
                    <p className="text-sm text-muted-foreground">Pencatatan komprehensif pergerakan truk dengan validasi terhadap data panen yang telah disetujui.</p>
                  </div>
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                  className="flex items-start gap-4 p-4 bg-card/60 backdrop-blur-sm rounded-xl border border-border/50 transition-all duration-300 hover:bg-card/80 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90 cursor-default"
                >
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <svg className="h-6 w-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Kemampuan Offline-First</h3>
                    <p className="text-sm text-muted-foreground">Bekerja dengan lancar bahkan tanpa koneksi internet. Data sinkronisasi otomatis saat online.</p>
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Role Information */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="p-6 bg-card/80 backdrop-blur-sm rounded-xl border border-border/50 transition-all duration-300 hover:bg-card/90 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90"
            >
              <h3 className="font-semibold text-foreground mb-3">Akses Multi-Peran</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-foreground">Mandor</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span className="text-foreground">Asisten</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                  <span className="text-foreground">Satpam</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                  <span className="text-foreground">Manager</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Setiap peran memiliki dashboard dan izin yang disesuaikan untuk manajemen alur kerja yang optimal.
              </p>
            </motion.div>

            {/* Download Mobile Apps */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
              className="p-6 bg-card/80 backdrop-blur-sm rounded-xl border border-border/50 transition-all duration-300 hover:bg-card/90 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90"
            >
              <h3 className="font-semibold text-foreground mb-3">📱 Download Mobile Apps</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Akses AgrInova dari smartphone untuk kerja lapangan offline-first
              </p>
              
              <div className="space-y-3">
                <button 
                  onClick={() => {
                    toast.info('APK Android akan segera tersedia untuk download');
                  }}
                  className="flex items-center gap-3 p-3 w-full bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg transition-all duration-200"
                >
                  <svg className="h-6 w-6 text-green-600 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.523 15.3414c-.5511-.4875-.9993-.9597-1.3447-1.4166-.3454-.4569-.2479-.9724.2923-1.5465.6773-.7188 1.2074-1.4975 1.5901-2.3362.3827-.8387.5092-1.7566.3795-2.7537-.1297-.997-.5224-1.8721-1.1781-2.6253C16.623 4.0113 15.718 3.4397 14.6747 3.1636c-1.0433-.2761-2.1286-.2071-3.2559.207C10.2915 3.632 9.3748 4.2036 8.6677 4.9568 7.9606 5.71 7.4632 6.5851 7.1761 7.5818c-.287.9968-.1855 2.0149.3045 3.0544.49.9394 1.2074 1.8388 2.1522 2.6986.9448.8598 1.2074 1.3466 1.2074 1.4603 0 .1137-.2623.3407-.7869.6809-.5246.3403-1.3447.8271-2.4601 1.4603C6.5879 17.5295 5.8808 18.0162 5.2841 18.3565c-.5967.3403-.8979.7188-.9036 1.1358-.0057.4171.2623.7947.8035 1.1322.5412.3375 1.2074.5645 2.0015.6809.7941.1164 1.6142.0027 2.4601-.3403.8459-.3429 1.5901-.859 2.2332-1.5465.6431-.6875 1.1677-1.4603 1.5741-2.3185.4064-.8583.5738-1.7566.5014-2.6953-.0724-.9387-.344-1.8111-.8147-2.6186zm-5.1057 0c-.9448 0-1.7109-.7569-1.7109-1.6899s.766-1.6899 1.7109-1.6899 1.7109.7569 1.7109 1.6899-.766 1.6899-1.7109 1.6899z"/>
                  </svg>
                  <div className="text-left flex-grow">
                    <div className="font-semibold text-green-700 dark:text-green-400">Android APK</div>
                    <div className="text-xs text-green-600 dark:text-green-500">Download langsung</div>
                  </div>
                </button>
                
                <button 
                  onClick={() => {
                    toast.info('App Store release akan segera tersedia');
                  }}
                  className="flex items-center gap-3 p-3 w-full bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg transition-all duration-200"
                >
                  <svg className="h-6 w-6 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                  </svg>
                  <div className="text-left flex-grow">
                    <div className="font-semibold text-blue-700 dark:text-blue-400">iOS App Store</div>
                    <div className="text-xs text-blue-600 dark:text-blue-500">Segera tersedia</div>
                  </div>
                </button>
              </div>
              
              <p className="text-xs text-muted-foreground mt-4 text-center">
                💡 Mobile app mendukung kerja offline untuk Mandor, Asisten, dan Satpam
              </p>
            </motion.div>
          </motion.div>
        </div>

        {/* Right Side - Login Form */}
        <div className="flex-1 flex items-center justify-center px-4 py-8 lg:px-8">
          <div className="w-full max-w-md">
            {/* Mobile Info Card - shown only on small screens */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:hidden mb-8"
            >
              <div className="text-center mb-6">
                <div className="flex justify-center mb-4">
                  <div className="p-3 bg-white/80 backdrop-blur-sm rounded-xl shadow-soft">
                    <svg
                      className="h-8 w-8 text-green-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
                      />
                    </svg>
                  </div>
                </div>
                <h1 className="text-3xl font-black text-primary drop-shadow-sm dark:drop-shadow-[0_0_10px_rgba(251,191,36,0.5)] dark:text-shadow-glow">AgrInova</h1>
              </div>

              {/* Compact Features for Mobile */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="p-3 bg-card/70 backdrop-blur-sm rounded-lg border border-border/50 text-center transition-all duration-300 hover:bg-card/80 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90 cursor-default">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                    <svg className="h-4 w-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <h3 className="text-xs font-semibold text-foreground mb-1">Real-time</h3>
                  <p className="text-xs text-muted-foreground">Pemantauan langsung</p>
                </div>

                <div className="p-3 bg-card/70 backdrop-blur-sm rounded-lg border border-border/50 text-center transition-all duration-300 hover:bg-card/80 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90 cursor-default">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                    <svg className="h-4 w-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h3 className="text-xs font-semibold text-foreground mb-1">Alur Kerja</h3>
                  <p className="text-xs text-muted-foreground">Persetujuan cerdas</p>
                </div>

                <div className="p-3 bg-card/70 backdrop-blur-sm rounded-lg border border-border/50 text-center transition-all duration-300 hover:bg-card/80 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90 cursor-default">
                  <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                    <svg className="h-4 w-4 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <h3 className="text-xs font-semibold text-foreground mb-1">Gate Check</h3>
                  <p className="text-xs text-muted-foreground">Pelacakan aman</p>
                </div>

                <div className="p-3 bg-card/70 backdrop-blur-sm rounded-lg border border-border/50 text-center transition-all duration-300 hover:bg-card/80 hover:shadow-lg hover:shadow-md hover:border-muted-foreground/20 hover:bg-card/90 cursor-default">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                    <svg className="h-4 w-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h3 className="text-xs font-semibold text-foreground mb-1">Offline</h3>
                  <p className="text-xs text-muted-foreground">Selalu tersedia</p>
                </div>
              </div>
            </motion.div>

            <LoginForm
              onSubmit={handleLogin}
              onQRLogin={handleQRLogin}
              loading={loading}
              error={error}
              onForgotPassword={handleForgotPassword}
              defaultUsername={usernameParam || undefined}
            />
          </div>
        </div>
      </div>
      
      {/* Debug Component - only shown in debug mode */}
      <ApiStatusDebug />
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={<div>Loading...</div>}>
      <LoginPageContent />
    </React.Suspense>
  );
}