import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:logger/logger.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../../../core/services/role_service.dart';
import '../../../../shared/widgets/logout_menu_widget.dart';
import '../../../../core/di/dependency_injection.dart';

// Import Mandor Dashboard Components
import 'mandor_dashboard/mandor_components.dart';
import 'mandor_dashboard/atoms/mandor_icon_badge.dart';
import 'mandor_dashboard/organisms/mandor_notification_page.dart';
import 'mandor_dashboard/organisms/mandor_sync_page.dart';

// Import BLoCs
import '../blocs/mandor_dashboard_bloc.dart';
import '../../../harvest/presentation/blocs/harvest_bloc.dart';
import '../../../../core/services/notification_storage_service.dart';

/// Mandor Page with Gen Z Modern Design
/// 
/// Features modular, reusable components using Atomic Design pattern.
/// Uses green-based harvest theme with glassmorphism and neon effects.
/// Connected to real data via MandorDashboardBloc.
class MandorPage extends StatefulWidget {
  const MandorPage({Key? key}) : super(key: key);

  @override
  State<MandorPage> createState() => _MandorPageState();
}

class _MandorPageState extends State<MandorPage> 
    with TickerProviderStateMixin {
  static final Logger _logger = Logger();
  final NotificationStorageService _notificationStorage = sl<NotificationStorageService>();
  
  int _currentNavIndex = 0;
  bool _isSyncing = false;
  int _unreadNotificationCount = 0;

  @override
  void initState() {
    super.initState();
    _loadUnreadCount();
  }

  Future<void> _loadUnreadCount() async {
    try {
      await _notificationStorage.initialize();
      final count = await _notificationStorage.getUnreadCount();
      if (mounted) {
        setState(() => _unreadNotificationCount = count);
      }
    } catch (e) {
      _logger.w('Failed to load unread count: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider(
          create: (_) => sl<MandorDashboardBloc>()
            ..add(const MandorDashboardLoadRequested()),
        ),
        BlocProvider(
          create: (_) => sl<HarvestBloc>(),
        ),
      ],
      child: BlocConsumer<AuthBloc, AuthState>(
        listener: (context, state) {
          if (state is AuthUnauthenticated) {
            _logger.i('User logged out, navigating to login page');
            Navigator.of(context).pushNamedAndRemoveUntil('/login', (route) => false);
          }
        },
        builder: (context, authState) {
          if (authState is AuthAuthenticated) {
            _logger.i('Rendering Mandor Dashboard for: ${authState.user.username}');
            return _buildScaffold(context, authState);
          }
          // Show loading for AuthLoading or initial states
          return _buildLoadingScreen();
        },
      ),
    );
  }

  Widget _buildScaffold(BuildContext context, AuthAuthenticated authState) {
    return Scaffold(
      backgroundColor: MandorTheme.gray900,
      appBar: _buildAppBar(authState),
      body: _buildBody(context, authState),
      floatingActionButton: _buildFAB(),
      bottomNavigationBar: GenZBottomNav.mandor(
        currentIndex: _currentNavIndex,
        onTap: _handleBottomNavigation,
      ),
    );
  }

  PreferredSizeWidget _buildAppBar(AuthAuthenticated state) {
    return AppBar(
      title: const Text(
        'Mandor Dashboard',
        style: TextStyle(
          fontWeight: FontWeight.w600,
          fontSize: 18,
        ),
      ),
      backgroundColor: MandorTheme.darkGreen,
      foregroundColor: Colors.white,
      elevation: 0,
      actions: [
        // Notification Button
        IconButton(
          icon: MandorIconBadge(
            icon: Icons.notifications_outlined,
            badgeCount: _unreadNotificationCount,
          ),
          onPressed: () => _showNotifications(context),
          tooltip: 'Notifikasi',
        ),
        
        // Sync Button
        BlocBuilder<MandorDashboardBloc, MandorDashboardState>(
          builder: (context, blocState) {
            final isRefreshing = blocState is MandorDashboardLoaded && 
                                 blocState.isRefreshing;
            return IconButton(
              icon: isRefreshing || _isSyncing
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                      ),
                    )
                  : const Icon(Icons.sync_rounded),
              onPressed: isRefreshing || _isSyncing 
                  ? null 
                  : () => _showSyncPage(context),
              tooltip: 'Sync Data',
            );
          },
        ),
        
        // Offline Indicator
        if (state.isOfflineMode)
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: GenZStatusBadge.offline(compact: true),
          ),
        
        // Logout Menu
        LogoutMenuWidget(
          username: state.user.username,
          role: RoleService.getRoleDisplayName(state.user.role),
        ),
      ],
    );
  }

  Widget _buildBody(BuildContext context, AuthAuthenticated authState) {
    return IndexedStack(
      index: _currentNavIndex,
      children: [
        // Dashboard Tab with real data
        BlocBuilder<MandorDashboardBloc, MandorDashboardState>(
          builder: (context, state) {
            if (state is MandorDashboardLoading) {
              return _buildLoadingContent();
            }
            
            if (state is MandorDashboardError) {
              return _buildErrorContent(context, state.message);
            }
            
            if (state is MandorDashboardLoaded) {
              return _buildDashboardContent(context, authState, state);
            }
            
            return _buildLoadingContent();
          },
        ),
        
        // Input Panen Tab
        GenZInputPanenTab(
          mandorId: authState.user.id,
          mandorName: authState.user.fullName,
          divisionId: authState.user.assignedDivisions.isNotEmpty 
              ? authState.user.assignedDivisions.first 
              : '',
          onSubmitSuccess: () {
            // Refresh dashboard after successful input
            context.read<MandorDashboardBloc>()
              .add(const MandorDashboardRefreshRequested());
          },
        ),
        
        // Riwayat Tab
        GenZRiwayatTab(
          mandorId: authState.user.id,
          onRefresh: () {
            context.read<MandorDashboardBloc>()
              .add(const MandorDashboardRefreshRequested());
          },
        ),
        
        // Profile Tab
        GenZProfileTab(
          onLogout: () {
            // Navigate to login after logout
          },
        ),
      ],
    );
  }

  Widget _buildDashboardContent(
    BuildContext context, 
    AuthAuthenticated authState, 
    MandorDashboardLoaded data,
  ) {
    // Convert BLoC data to organism data types
    final pendingItems = data.pendingItems.map((p) => PendingItem(
      id: p.id,
      title: p.title,
      subtitle: p.subtitle,
      time: p.time,
    )).toList();
    
    final activityItems = data.recentActivity.map((a) => ActivityItem(
      id: a.id,
      title: a.title,
      subtitle: a.subtitle,
      time: a.time,
      type: _mapActivityType(a.type),
      isSuccess: a.isSuccess,
    )).toList();

    return RefreshIndicator(
      onRefresh: () async {
        context.read<MandorDashboardBloc>().add(const MandorDashboardRefreshRequested());
        // Wait for state change
        await Future.delayed(const Duration(milliseconds: 500));
      },
      color: MandorTheme.forestGreen,
      child: GenZDashboardContent(
        userName: authState.user.fullName ?? authState.user.username,
        division: authState.user.division ?? 'All Divisions',
        isOffline: authState.isOfflineMode,
        harvestValue: data.harvestDisplayValue,
        pendingValue: data.pendingCount.toString(),
        employeeValue: data.activeEmployees.toString(),
        blockValue: data.workedBlocks.toString(),
        onHarvestInput: () => _navigateTo('/harvest/input'),
        onEmployeeSelect: () => _navigateTo('/employees'),
        onQualityCheck: () => _navigateTo('/quality-check'),
        onHistory: () => _navigateTo('/history'),
        onReports: () => _navigateTo('/reports'),
        onSettings: () => _navigateTo('/settings'),
        onViewAllPending: () => _navigateTo('/pending'),
        onViewAllActivity: () => _navigateTo('/history'),
        pendingItems: pendingItems,
        activityItems: activityItems,
      ),
    );
  }

  ActivityType _mapActivityType(ActivityDataType type) {
    switch (type) {
      case ActivityDataType.harvest:
        return ActivityType.harvest;
      case ActivityDataType.approval:
        return ActivityType.approval;
      case ActivityDataType.sync:
        return ActivityType.sync;
      case ActivityDataType.employee:
        return ActivityType.employee;
      case ActivityDataType.block:
        return ActivityType.block;
    }
  }

  Widget _buildLoadingContent() {
    return Container(
      decoration: BoxDecoration(
        gradient: MandorTheme.darkGradient,
      ),
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(MandorTheme.forestGreen),
            ),
            const SizedBox(height: 16),
            Text(
              'Memuat data dashboard...',
              style: MandorTheme.bodyMedium,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildErrorContent(BuildContext context, String message) {
    return Container(
      decoration: BoxDecoration(
        gradient: MandorTheme.darkGradient,
      ),
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                Icons.error_outline_rounded,
                size: 64,
                color: MandorTheme.coralRed.withOpacity(0.7),
              ),
              const SizedBox(height: 16),
              Text(
                'Gagal memuat data',
                style: MandorTheme.headingSmall,
              ),
              const SizedBox(height: 8),
              Text(
                message,
                style: MandorTheme.bodySmall,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              ElevatedButton.icon(
                onPressed: () {
                  context.read<MandorDashboardBloc>()
                    .add(const MandorDashboardLoadRequested());
                },
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('Coba Lagi'),
                style: MandorTheme.primaryButton,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildFAB() {
    // FAB removed as per user request
    return const SizedBox.shrink();
  }

  Widget _buildLoadingScreen() {
    return Scaffold(
      backgroundColor: MandorTheme.gray900,
      appBar: AppBar(
        title: const Text('Mandor Dashboard'),
        backgroundColor: MandorTheme.darkGreen,
        foregroundColor: Colors.white,
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(MandorTheme.forestGreen),
            ),
            const SizedBox(height: 16),
            Text(
              'Memuat dashboard...',
              style: MandorTheme.bodyMedium,
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _handleSync(BuildContext context, bool isOffline) async {
    if (_isSyncing) return;
    
    setState(() => _isSyncing = true);
    
    if (isOffline) {
      _showSnackBar(
        'Mode offline - Data akan disinkronkan saat online',
        color: MandorTheme.amberOrange,
      );
    } else {
      _showSnackBar(
        'Menyinkronkan data...',
        color: MandorTheme.forestGreen,
        showProgress: true,
      );
      
      // Refresh dashboard data
      context.read<MandorDashboardBloc>().add(const MandorDashboardRefreshRequested());
      
      await Future.delayed(const Duration(seconds: 1));
      
      _showSnackBar(
        'Data berhasil disinkronkan',
        color: MandorTheme.forestGreen,
      );
    }
    
    setState(() => _isSyncing = false);
  }

  void _showSnackBar(String message, {Color? color, bool showProgress = false}) {
    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            if (showProgress) ...[
              const SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                ),
              ),
              const SizedBox(width: 12),
            ],
            Expanded(child: Text(message)),
          ],
        ),
        backgroundColor: color ?? MandorTheme.gray700,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        margin: const EdgeInsets.all(16),
      ),
    );
  }

  void _handleBottomNavigation(int index) {
    if (index == _currentNavIndex) return;
    
    setState(() => _currentNavIndex = index);
  }

  void _navigateTo(String route) {
    Navigator.pushNamed(context, route);
  }

  void _showNotifications(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (context) => const MandorNotificationPage(),
      ),
    ).then((_) => _loadUnreadCount()); // Refresh count when returning
  }

  void _showSyncPage(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (context) => const MandorSyncPage(),
      ),
    ).then((_) {
      // Refresh dashboard after sync
      context.read<MandorDashboardBloc>().add(const MandorDashboardRefreshRequested());
    });
  }
}