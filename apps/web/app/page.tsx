'use client';

import React, { Suspense, useState, useEffect } from 'react';
import { useLanguageChange } from '@/hooks/useLanguageChange';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { UserRole } from '@/types/auth';
// Import our new role-specific dashboard adapter system
import {
  DASHBOARD_COMPONENTS,
  getDashboardComponent,
  getDashboardLayoutType,
  DASHBOARD_LAYOUTS
} from '@/components/role-adapters/DashboardAdapter';

// Enhanced dashboard loading component with progressive loading indicators
interface DashboardLoadingProps {
  stage?: 'auth' | 'data' | 'components' | 'complete';
  progress?: number;
  message?: string;
}

function DashboardLoading({ stage = 'auth', progress = 0, message = 'Loading Dashboard...' }: DashboardLoadingProps) {
  const [detailedMessage, setDetailedMessage] = useState(message);
  const { t } = useLanguageChange('dashboard.loading');

  useEffect(() => {
    const messages = {
      auth: [t('auth'), t('authDetail'), 'Setting up session...'],
      data: [t('data'), t('dataDetail'), 'Preparing workspace...'],
      components: [t('components'), t('componentsDetail'), 'Almost ready...'],
      complete: [t('complete'), t('completeDetail'), '']
    };

    const stageMessages = messages[stage] || [];
    if (stageMessages.length > 0 && progress < 90) {
      const messageIndex = Math.min(Math.floor(progress / 30), stageMessages.length - 1);
      setDetailedMessage(stageMessages[messageIndex]);
    } else {
      setDetailedMessage(message);
    }
  }, [stage, progress, message]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/20 to-teal-50/30 flex items-center justify-center">
      <div className="flex flex-col items-center gap-6 max-w-md w-full px-6">
        {/* Animated logo/spinner */}
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-emerald-100 border-t-emerald-600"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-8 w-8 bg-emerald-600 rounded-full opacity-75 animate-pulse"></div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>{t('progress')}</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-gradient-to-r from-emerald-400 to-emerald-600 h-2 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${Math.min(progress, 100)}%` }}
            ></div>
          </div>
        </div>

        {/* Loading messages */}
        <div className="text-center">
          <div className="text-lg font-semibold text-gray-800 mb-1">{detailedMessage}</div>
          <div className="text-sm text-gray-500">
            {stage === 'auth' && t('authDetail')}
            {stage === 'data' && t('dataDetail')}
            {stage === 'components' && t('componentsDetail')}
            {stage === 'complete' && t('completeDetail')}
          </div>
        </div>

        {/* Quick loading tips */}
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 w-full">
          <div className="flex items-center gap-2 text-sm text-emerald-700">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <span>
              {stage === 'auth' && t('authTip')}
              {stage === 'data' && t('dataTip')}
              {stage === 'components' && t('componentsTip')}
              {stage === 'complete' && t('completeTip')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Enhanced error component with detailed error handling
interface DashboardErrorProps {
  error: string;
  retry: () => void;
  errorType?: 'network' | 'auth' | 'data' | 'component';
  retryCount?: number;
}

function DashboardError({ error, retry, errorType = 'network', retryCount = 0 }: DashboardErrorProps) {
  const { t } = useLanguageChange('dashboard.error');

  const getErrorIcon = () => {
    switch (errorType) {
      case 'network':
        return (
          <svg className="w-16 h-16 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case 'auth':
        return (
          <svg className="w-16 h-16 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        );
      default:
        return (
          <svg className="w-16 h-16 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        );
    }
  };

  const getErrorMessage = () => {
    switch (errorType) {
      case 'network':
        return t('networkMessage');
      case 'auth':
        return t('authMessage');
      case 'data':
        return t('dataMessage');
      default:
        return t('defaultMessage');
    }
  };

  const getSuggestedActions = () => {
    switch (errorType) {
      case 'network':
        return [t('checkConnection'), t('refreshPage'), t('contactSupport')];
      case 'auth':
        return [t('loginAgain'), t('clearCache'), t('checkSession')];
      case 'data':
        return [t('waitMoment'), t('refreshPage'), t('contactAdmin')];
      default:
        return [t('retry'), t('refreshPage'), t('contactSupport')];
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/20 to-teal-50/30 flex items-center justify-center p-4">
      <div className="max-w-lg w-full">
        <div className="bg-white rounded-xl shadow-lg p-8 text-center">
          {/* Error Icon */}
          <div className="flex justify-center mb-6">
            {getErrorIcon()}
          </div>

          {/* Error Title */}
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            {errorType === 'network' && t('connectionTitle')}
            {errorType === 'auth' && t('authTitle')}
            {errorType === 'data' && t('dataTitle')}
            {!['network', 'auth', 'data'].includes(errorType) && t('defaultTitle')}
          </h2>

          {/* Error Message */}
          <p className="text-gray-600 mb-6 leading-relaxed">
            {getErrorMessage()}
          </p>

          {/* Technical Details (for development) */}
          {process.env.NODE_ENV === 'development' && error && (
            <details className="mb-6 text-left">
              <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700">
                {t('showDetails')}
              </summary>
              <div className="mt-2 p-3 bg-gray-100 rounded text-xs text-gray-700 overflow-auto max-h-32">
                {error}
              </div>
            </details>
          )}

          {/* Retry Count */}
          {retryCount > 0 && (
            <div className="mb-6 text-sm text-orange-600 bg-orange-50 rounded-lg p-3">
              {t('attempt', { current: retryCount, max: retryCount < 3 ? 3 : 'unlimited' })}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 justify-center">
            <button
              onClick={retry}
              className="px-6 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium shadow-sm"
            >
              {t('retry')}
            </button>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
            >
              {t('refresh')}
            </button>
            {errorType === 'auth' && (
              <button
                onClick={() => window.location.href = '/login'}
                className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                {t('login')}
              </button>
            )}
          </div>

          {/* Suggested Actions */}
          <div className="mt-8 text-left">
            <h3 className="font-semibold text-gray-900 mb-3">{t('suggestedActions')}</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              {getSuggestedActions().map((action, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="text-emerald-500 mt-1">•</span>
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Support Contact */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              {t('needHelp')} {' '}
              <a href="mailto:support@agrinova.com" className="text-emerald-600 hover:text-emerald-700">
                support@agrinova.com
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Role-specific dashboard components (lazy loaded) - Legacy imports for backward compatibility
const SuperAdminDashboard = React.lazy(() => import('@/features/super-admin-dashboard/components/SuperAdminDashboard'));
const CompanyAdminDashboard = React.lazy(() => import('@/features/company-admin-dashboard/components/CompanyAdminDashboard'));
const AreaManagerDashboard = React.lazy(() => import('@/features/area-manager-dashboard/components/AreaManagerDashboard'));
const ManagerDashboard = React.lazy(() => import('@/features/manager-dashboard/components/ManagerDashboard'));
const AsistenDashboard = React.lazy(() => import('@/features/asisten-dashboard/components/AsistenDashboard'));
const MandorDashboard = React.lazy(() => import('@/features/mandor-dashboard/components/MandorDashboard'));
const SatpamDashboard = React.lazy(() => import('@/features/satpam-dashboard/components/SatpamDashboard'));
const TimbangDashboard = React.lazy(() => import('@/features/timbangan-dashboard/components/TimbangDashboard'));
const GradingDashboard = React.lazy(() => import('@/features/grading-dashboard/components/GradingDashboard'));

// Enhanced main dashboard content component with progressive loading
function DashboardContent() {
  const { user } = useAuth();
  const { t } = useLanguageChange('dashboard.error');
  const router = useRouter();
  const { config, loading, error, refreshMetrics } = useDashboard();

  // Progressive loading state
  const [loadingStage, setLoadingStage] = useState<'auth' | 'data' | 'components' | 'complete'>('auth');
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [retryCount, setRetryCount] = useState(0);
  const [progressiveError, setProgressiveError] = useState<string | null>(null);

  // Simplified loading - skip progressive data queries
  React.useEffect(() => {
    if (!user) return;

    const loadDashboardData = async () => {
      try {
        // Stage 1: Authentication (0-30%)
        setLoadingStage('auth');
        setLoadingProgress(10);

        // Simulate auth verification time
        await new Promise(resolve => setTimeout(resolve, 300));
        setLoadingProgress(30);

        // Stage 2: Data Loading (30-70%) - SKIP progressive queries
        setLoadingStage('data');
        setLoadingProgress(40);

        // User data already available from login
        await new Promise(resolve => setTimeout(resolve, 100));
        setLoadingProgress(60);

        // Skip preload - data already from webLogin mutation
        await new Promise(resolve => setTimeout(resolve, 100));
        setLoadingProgress(70);

        // Stage 3: Component Loading (70-90%)
        setLoadingStage('components');
        setLoadingProgress(80);

        // Simulate component preparation time
        await new Promise(resolve => setTimeout(resolve, 200));
        setLoadingProgress(90);

        // Stage 4: Complete (90-100%)
        setLoadingStage('complete');
        setLoadingProgress(100);

        // Reset to complete state after brief delay
        setTimeout(() => {
          setLoadingProgress(100);
        }, 100);

      } catch (error) {
        console.error('❌ Progressive dashboard loading failed:', error);
        setProgressiveError(error instanceof Error ? error.message : 'Failed to load dashboard data');
        setRetryCount(prev => prev + 1);
      }
    };

    // Start progressive loading
    loadDashboardData();

    return () => {
      // Cleanup logic if needed
    };
  }, [user]);

  // Redirect if no user or invalid role
  React.useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }

    if (!user.role || !(user.role in DASHBOARD_COMPONENTS)) {
      console.error('Invalid or missing user role:', user.role);
      router.push('/login?error=invalid_role');
      return;
    }
  }, [user, router]);

  // Show loading state during progressive loading
  if (!user || loading || loadingProgress < 100) {
    return (
      <DashboardLoading
        stage={loadingStage}
        progress={loadingProgress}
        message={progressiveError || undefined}
      />
    );
  }

  // Show progressive loading error
  if (progressiveError) {
    const handleRetry = () => {
      setProgressiveError(null);
      setLoadingProgress(0);
    };

    return (
      <DashboardError
        error={progressiveError}
        retry={handleRetry}
        errorType="data"
        retryCount={retryCount}
      />
    );
  }

  // Show regular error state
  if (error) {
    return (
      <DashboardError
        error={error}
        retry={() => {
          setRetryCount(prev => prev + 1);
          refreshMetrics();
        }}
        errorType="network"
        retryCount={retryCount}
      />
    );
  }

  // Show invalid role error
  if (!user.role || !(user.role in DASHBOARD_COMPONENTS)) {
    return (
      <DashboardError
        error={t('invalidRole', { role: user.role })}
        retry={() => router.push('/login')}
      />
    );
  }

  // Get role-specific dashboard component from our new adapter system
  const DashboardComponent = getDashboardComponent(user.role);

  if (!DashboardComponent) {
    return (
      <DashboardError
        error={t('invalidRole', { role: user.role })}
        retry={() => router.push('/login')}
      />
    );
  }

  // Get layout type based on role category for completely different layouts
  const layoutType = getDashboardLayoutType(user.role);
  const LayoutComponent = DASHBOARD_LAYOUTS[layoutType];

  return (
    <Suspense fallback={<DashboardLoading />}>
      {LayoutComponent ? (
        <LayoutComponent role={user.role} user={user}>
          <DashboardComponent role={user.role} user={user} />
        </LayoutComponent>
      ) : (
        <DashboardComponent role={user.role} user={user} />
      )}
    </Suspense>
  );
}

// Error boundary for dashboard
class DashboardErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: any }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('Dashboard Error Boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <DashboardError
          error="An unexpected error occurred while loading the dashboard."
          retry={() => {
            this.setState({ hasError: false, error: null });
            window.location.reload();
          }}
        />
      );
    }

    return this.props.children;
  }
}

// Main dashboard page component
export default function DashboardPage() {
  return (
    <ProtectedRoute
      allowedRoles={['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'MANAGER', 'ASISTEN', 'MANDOR', 'SATPAM', 'TIMBANGAN', 'GRADING']}
      fallbackPath="/login"
    >
      <DashboardErrorBoundary>
        <DashboardContent />
      </DashboardErrorBoundary>
    </ProtectedRoute>
  );
}