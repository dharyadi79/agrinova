'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, AlertCircle, QrCode, Leaf } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PasswordInput } from '@/components/ui/password-input';

import { loginSchema } from '@/lib/auth/validation';
import type { LoginFormData } from '@/lib/auth/validation';
import { qrLoginManager, type QRLoginSession } from '@/lib/auth/qr-login';
import { QRCodeDisplay } from '@/components/auth/qr-code-display';
import { useAuth } from '@/hooks/use-auth';

interface LoginFormProps {
  onSubmit: (data: LoginFormData) => Promise<void>;
  onQRLogin: (user: any) => Promise<void>;
  loading?: boolean;
  error?: string | null;
  onForgotPassword?: () => void;
  defaultUsername?: string;
}

export function LoginForm({
  onSubmit,
  onQRLogin,
  loading = false,
  error,
  onForgotPassword,
  defaultUsername,
}: LoginFormProps) {
  const { isApiOnline } = useAuth();
  const [loginMode, setLoginMode] = React.useState<'form' | 'qr'>('form');
  const [qrSession, setQrSession] = React.useState<QRLoginSession | null>(null);
  const [isMounted, setIsMounted] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: defaultUsername || '',
      password: '',
      rememberMe: false,
    },
  });

  const handleFormSubmit = async (data: LoginFormData) => {
    try {
      await onSubmit(data);
    } catch (error) {
      console.error('Login error:', error);
      toast.error('Gagal masuk. Silakan coba lagi.');
    }
  };

  // Set mounted state
  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  // Generate QR session when switching to QR mode
  React.useEffect(() => {
    if (isMounted && loginMode === 'qr' && !qrSession) {
      const session = qrLoginManager.generateSession();
      setQrSession(session);

      // Subscribe to session updates
      qrLoginManager.subscribeToSession(session.id, (updatedSession) => {
        setQrSession(updatedSession);
        
        if (updatedSession.status === 'confirmed' && updatedSession.user) {
          // Convert to the format expected by onQRLogin
          const loginData = {
            user: updatedSession.user,
            token: `qr-token-${updatedSession.id}`, // Mock token
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
          };
          
          onQRLogin(loginData);
        }
      });
    }

    return () => {
      if (qrSession) {
        qrLoginManager.unsubscribeFromSession(qrSession.id);
      }
    };
  }, [isMounted, loginMode, qrSession, onQRLogin]);

  const handleRefreshQR = () => {
    if (qrSession) {
      qrLoginManager.unsubscribeFromSession(qrSession.id);
    }
    
    const newSession = qrLoginManager.generateSession();
    setQrSession(newSession);

    // Subscribe to new session
    qrLoginManager.subscribeToSession(newSession.id, (updatedSession) => {
      setQrSession(updatedSession);
      
      if (updatedSession.status === 'confirmed' && updatedSession.user) {
        const loginData = {
          user: updatedSession.user,
          token: `qr-token-${updatedSession.id}`,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        };
        
        onQRLogin(loginData);
      }
    });
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Card className="shadow-2xl border-0 bg-card/95 backdrop-blur-sm transition-all duration-300 hover:shadow-3xl hover:bg-card">
          <CardHeader className="text-center pb-2">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-primary/10 rounded-full">
                <Leaf className="h-8 w-8 text-primary" />
              </div>
            </div>
            <CardTitle className="text-3xl font-black text-primary mb-2 dark:drop-shadow-[0_0_10px_rgba(251,191,36,0.5)] dark:text-shadow-glow">
              Selamat Datang di AgrInova
            </CardTitle>
            <CardDescription className="text-base font-medium text-foreground/80">
              Sistem digital panen & gate check kebun sawit
            </CardDescription>
            
            {/* API Status Indicator - Only show when offline */}
            {!isApiOnline && (
              <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800">
                <div className="w-2 h-2 rounded-full bg-red-500" />
                API Server Offline
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-6">
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md"
              >
                <AlertCircle className="h-4 w-4" />
                {error}
              </motion.div>
            )}

            <Tabs value={loginMode} onValueChange={(v) => setLoginMode(v as 'form' | 'qr')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="form" className="text-sm">
                  Form Login
                </TabsTrigger>
                <TabsTrigger value="qr" className="text-sm">
                  Kode QR
                </TabsTrigger>
              </TabsList>

              <TabsContent value="form">
                <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
                  {/* Email */}
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm font-medium text-foreground">
                      Username / Email
                    </Label>
                    <Input
                      id="email"
                      type="text"
                      placeholder="username atau nama@perusahaan.com"
                      error={!!errors.email}
                      {...register('email')}
                      className="w-full"
                    />
                    {errors.email && (
                      <p className="text-xs text-destructive">{errors.email.message}</p>
                    )}
                  </div>

                  {/* Password */}
                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-sm font-medium text-foreground">
                      Password
                    </Label>
                    <PasswordInput
                      id="password"
                      placeholder="Masukkan password"
                      error={!!errors.password}
                      {...register('password')}
                      className="w-full"
                    />
                    {errors.password && (
                      <p className="text-xs text-destructive">{errors.password.message}</p>
                    )}
                  </div>

                  {/* Remember Me & Forgot Password */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="rememberMe"
                        {...register('rememberMe')}
                      />
                      <Label
                        htmlFor="rememberMe"
                        className="text-sm text-muted-foreground cursor-pointer"
                      >
                        Ingat saya
                      </Label>
                    </div>
                    {onForgotPassword && (
                      <button
                        type="button"
                        onClick={onForgotPassword}
                        className="text-sm text-primary hover:text-primary/80 hover:underline"
                      >
                        Lupa password?
                      </button>
                    )}
                  </div>

                  {/* Login Button */}
                  <Button
                    type="submit"
                    className="w-full py-2.5"
                    disabled={loading || isSubmitting || !isApiOnline}
                  >
                    {loading || isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Masuk...
                      </>
                    ) : !isApiOnline ? (
                      'API Server Tidak Tersedia'
                    ) : (
                      'Masuk'
                    )}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="qr" className="space-y-4">
                {qrSession ? (
                  <QRCodeDisplay
                    qrData={qrSession.qrData}
                    sessionId={qrSession.id}
                    status={qrSession.status}
                    expiresAt={qrSession.expiresAt}
                    onRefresh={handleRefreshQR}
                    onConfirmed={() => {
                      toast.success('Login berhasil dikonfirmasi!');
                    }}
                  />
                ) : (
                  <div className="text-center p-8">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary mb-4" />
                    <p className="text-sm text-muted-foreground">Generating QR Code...</p>
                  </div>
                )}
              </TabsContent>
            </Tabs>

            {/* Role Information Note */}
            <div className="p-3 bg-secondary/20 border border-border rounded-md">
              <p className="text-sm font-medium text-foreground">
                Informasi Peran
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Peran Anda akan ditentukan secara otomatis berdasarkan akun yang terdaftar di sistem.
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Quick Access - Click to Login */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="mt-6 p-4 bg-card/70 backdrop-blur-sm rounded-lg border border-border transition-all duration-300 hover:bg-card/80 hover:shadow-md hover:border-muted-foreground/30"
      >
        <div className="p-2 bg-secondary/30 rounded border">
          <p className="text-xs font-semibold text-foreground mb-2 text-center">🚀 Quick Access - Click to Login</p>
          <div className="grid grid-cols-2 gap-1 text-xs">
            <button 
              onClick={() => handleFormSubmit({ email: 'admin', password: 'demo123', rememberMe: false })}
              className="p-2 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 border border-red-200 dark:border-red-800 rounded text-center transition-all duration-200 hover:shadow-sm"
              disabled={loading}
            >
              <div className="font-semibold text-red-700 dark:text-red-400 text-xs">Super Admin</div>
              <div className="text-red-600 dark:text-red-500 text-xs">admin</div>
            </button>
            <button 
              onClick={() => handleFormSubmit({ email: 'companyadmin', password: 'demo123', rememberMe: false })}
              className="p-2 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded text-center transition-all duration-200 hover:shadow-sm"
              disabled={loading}
            >
              <div className="font-semibold text-blue-700 dark:text-blue-400 text-xs">Company Admin</div>
              <div className="text-blue-600 dark:text-blue-500 text-xs">companyadmin</div>
            </button>
            <button 
              onClick={() => handleFormSubmit({ email: 'areamanager', password: 'demo123', rememberMe: false })}
              className="p-2 bg-purple-50 dark:bg-purple-900/20 hover:bg-purple-100 dark:hover:bg-purple-900/30 border border-purple-200 dark:border-purple-800 rounded text-center transition-all duration-200 hover:shadow-sm"
              disabled={loading}
            >
              <div className="font-semibold text-purple-700 dark:text-purple-400 text-xs">Area Manager</div>
              <div className="text-purple-600 dark:text-purple-500 text-xs">areamanager</div>
            </button>
            <button 
              onClick={() => handleFormSubmit({ email: 'manager', password: 'demo123', rememberMe: false })}
              className="p-2 bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30 border border-green-200 dark:border-green-800 rounded text-center transition-all duration-200 hover:shadow-sm"
              disabled={loading}
            >
              <div className="font-semibold text-green-700 dark:text-green-400 text-xs">Manager</div>
              <div className="text-green-600 dark:text-green-500 text-xs">manager</div>
            </button>
            <button 
              onClick={() => handleFormSubmit({ email: 'asisten', password: 'demo123', rememberMe: false })}
              className="p-2 bg-yellow-50 dark:bg-yellow-900/20 hover:bg-yellow-100 dark:hover:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-800 rounded text-center transition-all duration-200 hover:shadow-sm"
              disabled={loading}
            >
              <div className="font-semibold text-yellow-700 dark:text-yellow-400 text-xs">Asisten</div>
              <div className="text-yellow-600 dark:text-yellow-500 text-xs">asisten</div>
            </button>
            <button 
              onClick={() => handleFormSubmit({ email: 'mandor', password: 'demo123', rememberMe: false })}
              className="p-2 bg-orange-50 dark:bg-orange-900/20 hover:bg-orange-100 dark:hover:bg-orange-900/30 border border-orange-200 dark:border-orange-800 rounded text-center transition-all duration-200 hover:shadow-sm"
              disabled={loading}
            >
              <div className="font-semibold text-orange-700 dark:text-orange-400 text-xs">Mandor</div>
              <div className="text-orange-600 dark:text-orange-500 text-xs">mandor</div>
            </button>
            <button 
              onClick={() => handleFormSubmit({ email: 'satpam', password: 'demo123', rememberMe: false })}
              className="p-2 bg-indigo-50 dark:bg-indigo-900/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-800 rounded text-center transition-all duration-200 hover:shadow-sm"
              disabled={loading}
            >
              <div className="font-semibold text-indigo-700 dark:text-indigo-400 text-xs">Satpam</div>
              <div className="text-indigo-600 dark:text-indigo-500 text-xs">satpam</div>
            </button>
          </div>
        </div>
      </motion.div>

    </div>
  );
}