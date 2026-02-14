import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:logger/logger.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../../../shared/widgets/auth_listener_wrapper.dart';

// Import Asisten Dashboard Components (Light Mode)
import 'asisten_dashboard/asisten_theme.dart';
import 'asisten_dashboard/organisms/asisten_welcome_section.dart';
import 'asisten_dashboard/organisms/asisten_stats_grid.dart';
import 'asisten_dashboard/organisms/asisten_actions_grid.dart';
import 'asisten_dashboard/organisms/asisten_pending_section.dart';
import 'asisten_dashboard/organisms/asisten_bottom_nav.dart';
import 'asisten_dashboard/organisms/asisten_profile_tab.dart';
import 'asisten_dashboard/organisms/asisten_monitoring_tab.dart';
import 'asisten_dashboard/atoms/asisten_icon_badge.dart';
import 'asisten_dashboard/organisms/asisten_notification_page.dart';

import '../../../approval/presentation/pages/approval_view.dart';
import '../../../approval/presentation/blocs/approval_bloc.dart';
import '../../../../core/di/service_locator.dart';
import '../../../../core/services/notification_storage_service.dart';

/// Asisten Page with Light Mode Design
/// 
/// Features:
/// - Light Mode with Blue accents
/// - Modular Atomic Design components
/// - Navigation between Dashboard, Approvals, Monitoring, and Profile
class AsistenPage extends StatefulWidget {
  const AsistenPage({Key? key}) : super(key: key);

  @override
  State<AsistenPage> createState() => _AsistenPageState();
}

class _AsistenPageState extends State<AsistenPage> {
  static final Logger _logger = Logger();
  final NotificationStorageService _notificationStorage = ServiceLocator.get<NotificationStorageService>();
  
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
    return AuthListenerWrapper(
      child: BlocBuilder<AuthBloc, AuthState>(
        builder: (context, authState) {
          if (authState is AuthAuthenticated) {
            _logger.i('Loading Asisten Dashboard for user: ${authState.user.username}');
            return _buildScaffold(context, authState);
          }
          return _buildLoadingScreen();
        },
      ),
    );
  }

  Widget _buildScaffold(BuildContext context, AuthAuthenticated authState) {
    return Scaffold(
      backgroundColor: AsistenTheme.scaffoldBackground,
      appBar: _buildAppBar(authState),
      body: _buildBody(context, authState),
      bottomNavigationBar: AsistenBottomNav(
        currentIndex: _currentNavIndex,
        onTap: (index) => setState(() => _currentNavIndex = index),
      ),
    );
  }

  PreferredSizeWidget _buildAppBar(AuthAuthenticated state) {
    return AppBar(
      title: const Text(
        'Asisten Dashboard',
        style: TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.w600,
          fontSize: 18,
        ),
      ),
      flexibleSpace: Container(
        decoration: const BoxDecoration(
          gradient: AsistenTheme.headerGradient,
        ),
      ),
      backgroundColor: Colors.transparent,
      elevation: 0,
      iconTheme: const IconThemeData(color: Colors.white),
      actions: [
        IconButton(
          icon: _isSyncing
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                  ),
                )
              : const Icon(Icons.sync_rounded, color: Colors.white),
          onPressed: _isSyncing ? null : () => _handleSync(context),
          tooltip: 'Sync Data',
        ),
        IconButton(
          icon: AsistenIconBadge(
            icon: Icons.notifications_outlined,
            badgeCount: _unreadNotificationCount,
          ),
          onPressed: () => _showNotifications(context),
          tooltip: 'Notifications',
        ),
        PopupMenuButton<String>(
          icon: const Icon(Icons.menu, color: Colors.white),
          onSelected: (value) {
            if (value == 'logout') {
              context.read<AuthBloc>().add(AuthLogoutRequested());
            }
          },
          itemBuilder: (context) => [
            PopupMenuItem(
              value: 'profile',
              child: Row(
                children: [
                  Icon(Icons.person_outline, color: AsistenTheme.textSecondary),
                  const SizedBox(width: 12),
                  const Text('Profile'),
                ],
              ),
            ),
            PopupMenuItem(
              value: 'settings',
              child: Row(
                children: [
                  Icon(Icons.settings_outlined, color: AsistenTheme.textSecondary),
                  const SizedBox(width: 12),
                  const Text('Settings'),
                ],
              ),
            ),
            const PopupMenuDivider(),
            PopupMenuItem(
              value: 'logout',
              child: Row(
                children: [
                  Icon(Icons.logout, color: AsistenTheme.rejectedRed),
                  const SizedBox(width: 12),
                  Text('Logout', style: TextStyle(color: AsistenTheme.rejectedRed)),
                ],
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildBody(BuildContext context, AuthAuthenticated authState) {
    return IndexedStack(
      index: _currentNavIndex,
      children: [
        // 0. Dashboard Tab
        _buildDashboardTab(context, authState),
        
        // 1. Approval Tab
        // 1. Approval Tab
        _buildApprovalTab(),
        
        // 2. Monitoring Tab
        const AsistenMonitoringTab(),
        
        // 3. Profile Tab
        AsistenProfileTab(
          onLogout: () {
            // Navigation handled by AuthBloc listener
          },
        ),
      ],
    );
  }

  Widget _buildDashboardTab(BuildContext context, AuthAuthenticated authState) {
    // Mock Data for pending approvals
    final mockPendingItems = [
      const ApprovalItemData(
        id: 'PAN001',
        mandorName: 'Ahmad Mandor',
        blok: 'B12-A',
        volume: '3.2 ton',
        employees: '8 org',
        time: '2 jam lalu',
        status: 'PENDING',
      ),
      const ApprovalItemData(
        id: 'PAN002',
        mandorName: 'Budi Mandor',
        blok: 'B15-C',
        volume: '4.1 ton',
        employees: '6 org',
        time: '1 jam lalu',
        status: 'PENDING',
      ),
    ];

    return SingleChildScrollView(
      padding: const EdgeInsets.all(AsistenTheme.paddingMedium),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Welcome Section
          AsistenWelcomeSection(
            userName: authState.user.fullName ?? authState.user.username,
            division: authState.user.division,
            estateName: authState.user.estate,
          ),
          const SizedBox(height: AsistenTheme.sectionSpacing),
          
          // Stats Grid
          const AsistenStatsGrid(),
          const SizedBox(height: AsistenTheme.sectionSpacing),
          
          // Quick Actions
          AsistenActionsGrid(
            onApprovals: () => setState(() => _currentNavIndex = 1),
            onBatchApproval: () => setState(() => _currentNavIndex = 1),
            onQualityCheck: () => _showComingSoon(context, 'Quality Check'),
            onMonitoring: () => setState(() => _currentNavIndex = 2),
            onReports: () => _showComingSoon(context, 'Laporan'),
            onHistory: () => _showComingSoon(context, 'History'),
          ),
          const SizedBox(height: AsistenTheme.sectionSpacing),
          
          // Pending Approvals
          AsistenPendingSection(
            items: mockPendingItems,
            onApprove: (id) {
              _logger.i('Approved: $id');
              _showComingSoon(context, 'Approve $id');
            },
            onReject: (id) {
              _logger.i('Rejected: $id');
              _showComingSoon(context, 'Reject $id');
            },
            onViewAll: () => setState(() => _currentNavIndex = 1),
          ),
          
          const SizedBox(height: 100), // Bottom padding for nav bar
        ],
      ),
    );
  }

  Widget _buildPlaceholderTab(String title, IconData icon) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 64, color: AsistenTheme.primaryBlue.withOpacity(0.5)),
          const SizedBox(height: 16),
          Text(
            title,
            style: AsistenTheme.headingMedium,
          ),
          const SizedBox(height: 8),
          Text(
            'Fitur ini sedang dalam pengembangan',
            style: AsistenTheme.bodyMedium,
          ),
        ],
      ),
    );
  }

  Widget _buildLoadingScreen() {
    return Scaffold(
      backgroundColor: AsistenTheme.scaffoldBackground,
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(AsistenTheme.primaryBlue),
            ),
            const SizedBox(height: 16),
            Text(
              'Memuat dashboard...',
              style: AsistenTheme.bodyMedium,
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _handleSync(BuildContext context) async {
    setState(() => _isSyncing = true);
    await Future.delayed(const Duration(seconds: 2));
    if (mounted) {
      setState(() => _isSyncing = false);
      
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Data berhasil disinkronkan'),
          backgroundColor: AsistenTheme.primaryBlue,
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        ),
      );
    }
  }

  void _showNotifications(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (context) => const AsistenNotificationPage(),
      ),
    ).then((_) => _loadUnreadCount()); // Refresh count when returning
  }

  void _showComingSoon(BuildContext context, String feature) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('$feature dalam pengembangan'),
        backgroundColor: AsistenTheme.pendingOrange,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    );
  }
  Widget _buildApprovalTab() {
    return BlocProvider(
      create: (context) => ServiceLocator.get<ApprovalBloc>()..add(const ApprovalLoadRequested()),
      child: const ApprovalView(),
    );
  }
}