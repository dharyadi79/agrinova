import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:logger/logger.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../../../shared/widgets/logout_menu_widget.dart';
import '../../../../shared/widgets/auth_listener_wrapper.dart';
import '../../../../core/services/role_service.dart';

// Import modular components
import 'manager_dashboard/manager_theme.dart';
import 'manager_dashboard/organisms/manager_welcome_section.dart';
import 'manager_dashboard/organisms/manager_performance_grid.dart';
import 'manager_dashboard/organisms/manager_actions_grid.dart';
import 'manager_dashboard/organisms/manager_team_section.dart';
import 'manager_dashboard/organisms/manager_reports_section.dart';
import 'manager_dashboard/organisms/manager_profile_tab.dart';
import 'manager_dashboard/organisms/manager_analytics_tab.dart';
import 'manager_dashboard/organisms/manager_monitor_tab.dart';
import 'manager_dashboard/organisms/manager_notification_page.dart';
import 'manager_dashboard/atoms/manager_icon_badge.dart';

/// Enhanced Manager Page using Atomic Design Pattern
/// 
/// Features:
/// - Modular components (atoms, molecules, organisms)
/// - Consistent purple theme via ManagerTheme
/// - Light mode design with purple accents
class ManagerPage extends StatelessWidget {
  static final Logger _logger = Logger();

  const ManagerPage({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return AuthListenerWrapper(
      child: BlocBuilder<AuthBloc, AuthState>(
        builder: (context, state) {
          if (state is AuthAuthenticated) {
            _logger.i('Loading Manager dashboard for user: ${state.user.username}');
            return _buildDashboard(context, state);
          }
          return _buildLoadingScreen();
        },
      ),
    );
  }

  Widget _buildDashboard(BuildContext context, AuthAuthenticated state) {
    return Scaffold(
      backgroundColor: ManagerTheme.scaffoldBackground,
      appBar: _buildAppBar(context, state),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(ManagerTheme.paddingMedium),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Welcome Section
            ManagerWelcomeSection(state: state),
            const SizedBox(height: ManagerTheme.sectionSpacing),
            
            // Performance Grid - "Performa Estate"
            ManagerPerformanceGrid(
              onMetricTap: () => _navigateToAnalytics(context),
            ),
            const SizedBox(height: ManagerTheme.sectionSpacing),
            
            // Quick Actions - "Aksi Manajemen"
            ManagerActionsGrid(
              onMonitoring: () => _navigateToMonitoring(context),
              onTeamReview: () => _navigateToTeamReview(context),
              onReports: () => _navigateToReports(context),
              onPlanning: () => _navigateToPlanning(context),
              onAnalytics: () => _navigateToAnalytics(context),
              onSettings: () => _navigateToSettings(context),
            ),
            const SizedBox(height: ManagerTheme.sectionSpacing),
            
            // Team Section - "Performa Tim"
            ManagerTeamSection(
              onViewAll: () => _navigateToTeamReview(context),
            ),
            const SizedBox(height: ManagerTheme.sectionSpacing),
            
            // Reports Section - "Laporan Terkini"
            const ManagerReportsSection(),
            
            const SizedBox(height: 100), // Bottom padding for nav bar
          ],
        ),
      ),
      bottomNavigationBar: _buildBottomNavigation(context),
    );
  }

  PreferredSizeWidget _buildAppBar(BuildContext context, AuthAuthenticated state) {
    return AppBar(
      title: const Text(
        'Manager Dashboard',
        style: TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.w600,
        ),
      ),
      flexibleSpace: Container(
        decoration: const BoxDecoration(
          gradient: ManagerTheme.headerGradient,
        ),
      ),
      backgroundColor: Colors.transparent,
      elevation: 0,
      iconTheme: const IconThemeData(color: Colors.white),
      actions: [
        IconButton(
          icon: const ManagerIconBadge(
            icon: Icons.notifications_outlined,
            badgeCount: 5,
          ),
          onPressed: () => _showNotifications(context),
          tooltip: 'Notifications',
        ),
        IconButton(
          icon: const Icon(Icons.bar_chart, color: Colors.white),
          onPressed: () => _navigateToAnalytics(context),
          tooltip: 'Analytics',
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
                  Icon(Icons.person_outline, color: ManagerTheme.textSecondary),
                  const SizedBox(width: 12),
                  const Text('Profile'),
                ],
              ),
            ),
            PopupMenuItem(
              value: 'settings',
              child: Row(
                children: [
                  Icon(Icons.settings_outlined, color: ManagerTheme.textSecondary),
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
                  Icon(Icons.logout, color: ManagerTheme.rejectedRed),
                  const SizedBox(width: 12),
                  Text('Logout', style: TextStyle(color: ManagerTheme.rejectedRed)),
                ],
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildBottomNavigation(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: ManagerTheme.cardBackground,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.1),
            blurRadius: 10,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      child: BottomNavigationBar(
        type: BottomNavigationBarType.fixed,
        backgroundColor: ManagerTheme.cardBackground,
        currentIndex: 0,
        selectedItemColor: ManagerTheme.primaryPurple,
        unselectedItemColor: ManagerTheme.textMuted,
        selectedLabelStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12),
        unselectedLabelStyle: const TextStyle(fontSize: 12),
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.dashboard_outlined), activeIcon: Icon(Icons.dashboard), label: 'Dashboard'),
          BottomNavigationBarItem(icon: Icon(Icons.monitor_outlined), activeIcon: Icon(Icons.monitor), label: 'Monitor'),
          BottomNavigationBarItem(icon: Icon(Icons.bar_chart_outlined), activeIcon: Icon(Icons.bar_chart), label: 'Analytics'),
          BottomNavigationBarItem(icon: Icon(Icons.person_outline), activeIcon: Icon(Icons.person), label: 'Profile'),
        ],
        onTap: (index) => _handleBottomNavigation(context, index),
      ),
    );
  }

  Widget _buildLoadingScreen() {
    return Scaffold(
      backgroundColor: ManagerTheme.scaffoldBackground,
      appBar: AppBar(
        title: const Text('Manager Dashboard'),
        flexibleSpace: Container(
          decoration: const BoxDecoration(
            gradient: ManagerTheme.headerGradient,
          ),
        ),
        backgroundColor: Colors.transparent,
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(ManagerTheme.primaryPurple),
            ),
            const SizedBox(height: 16),
            Text('Memuat dashboard...', style: ManagerTheme.bodyMedium),
          ],
        ),
      ),
    );
  }

  // Navigation Methods
  void _handleBottomNavigation(BuildContext context, int index) {
    switch (index) {
      case 0:
        break; // Already on dashboard
      case 1:
        _navigateToMonitoring(context);
        break;
      case 2:
        _navigateToAnalytics(context);
        break;
      case 3:
        Navigator.push(
          context,
          MaterialPageRoute(builder: (context) => const ManagerProfileTab()),
        );
        break;
    }
  }

  void _navigateToMonitoring(BuildContext context) {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const ManagerMonitorTab()),
    );
  }

  void _navigateToAnalytics(BuildContext context) {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const ManagerAnalyticsTab()),
    );
  }

  void _navigateToTeamReview(BuildContext context) {
    _showComingSoon(context, 'Team Review');
  }

  void _navigateToReports(BuildContext context) {
    _showComingSoon(context, 'Reports');
  }

  void _navigateToPlanning(BuildContext context) {
    _showComingSoon(context, 'Planning');
  }

  void _navigateToSettings(BuildContext context) {
    _showComingSoon(context, 'Settings');
  }

  void _showNotifications(BuildContext context) {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const ManagerNotificationPage()),
    );
  }

  void _showComingSoon(BuildContext context, String feature) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('$feature dalam pengembangan'),
        backgroundColor: ManagerTheme.pendingOrange,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }
}