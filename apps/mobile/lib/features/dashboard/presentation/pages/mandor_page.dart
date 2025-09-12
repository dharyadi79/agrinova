import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:logger/logger.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../../../core/services/role_service.dart';
import '../../../../shared/widgets/logout_menu_widget.dart';

class MandorPage extends StatelessWidget {
  static final Logger _logger = Logger();

  const MandorPage({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, state) {
        if (state is AuthAuthenticated) {
          _logger.i('Loading Mandor dashboard for user: ${state.user.username}');
          
          return Scaffold(
            appBar: AppBar(
              title: Text('Mandor Dashboard'),
              backgroundColor: Colors.green[600],
              foregroundColor: Colors.white,
              actions: [
                IconButton(
                  icon: Icon(Icons.sync),
                  onPressed: () => _handleSync(context, state.isOfflineMode),
                  tooltip: 'Sync Data',
                ),
                if (state.isOfflineMode)
                  Container(
                    margin: EdgeInsets.only(right: 8),
                    child: Chip(
                      label: Text('Offline', style: TextStyle(fontSize: 12)),
                      backgroundColor: Colors.orange[100],
                      labelStyle: TextStyle(color: Colors.orange[800]),
                    ),
                  ),
                LogoutMenuWidget(
                  username: state.user.username,
                  role: RoleService.getRoleDisplayName(state.user.role),
                ),
              ],
            ),
            body: _buildMandorDashboard(context, state),
            floatingActionButton: FloatingActionButton.extended(
              onPressed: () => _navigateToHarvestInput(context),
              icon: Icon(Icons.add),
              label: Text('Input Panen'),
              backgroundColor: Colors.green[600],
              foregroundColor: Colors.white,
            ),
            bottomNavigationBar: _buildBottomNavigation(context),
          );
        }

        return _buildLoadingScreen();
      },
    );
  }

  Widget _buildMandorDashboard(BuildContext context, AuthAuthenticated state) {
    return SingleChildScrollView(
      padding: EdgeInsets.all(16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Welcome Section
          _buildWelcomeSection(context, state),
          
          SizedBox(height: 24),
          
          // Today's Summary
          _buildTodaysSummary(context),
          
          SizedBox(height: 24),
          
          // Quick Actions
          _buildQuickActions(context),
          
          SizedBox(height: 24),
          
          // Pending Approvals
          _buildPendingApprovals(context),
          
          SizedBox(height: 24),
          
          // Recent Activity
          _buildRecentActivity(context),
        ],
      ),
    );
  }

  Widget _buildWelcomeSection(BuildContext context, AuthAuthenticated state) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(20.0),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [Colors.green[600]!, Colors.green[400]!],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.agriculture, color: Colors.white, size: 32),
              SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Selamat Datang, ${state.user.fullName ?? state.user.username}!',
                      style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    Text(
                      'Mandor - ${state.user.division ?? 'All Divisions'}',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        color: Colors.white.withOpacity(0.9),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          
          if (state.isOfflineMode) ...[
            SizedBox(height: 12),
            Container(
              padding: EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: Colors.orange.withOpacity(0.2),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.orange.withOpacity(0.5)),
              ),
              child: Row(
                children: [
                  Icon(Icons.offline_bolt, color: Colors.orange[100], size: 16),
                  SizedBox(width: 8),
                  Text(
                    'Mode Offline - Data akan disinkronkan saat online',
                    style: TextStyle(
                      color: Colors.orange[100],
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildTodaysSummary(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Ringkasan Hari Ini',
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        SizedBox(height: 12),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: NeverScrollableScrollPhysics(),
          childAspectRatio: 1.5,
          crossAxisSpacing: 12,
          mainAxisSpacing: 12,
          children: [
            _buildSummaryCard(
              context,
              'Input Panen',
              '0 ton',
              Icons.agriculture,
              Colors.green,
            ),
            _buildSummaryCard(
              context,
              'Pending Approval',
              '0',
              Icons.pending,
              Colors.orange,
            ),
            _buildSummaryCard(
              context,
              'Karyawan Aktif',
              '0',
              Icons.people,
              Colors.blue,
            ),
            _buildSummaryCard(
              context,
              'Blok Dikerjakan',
              '0',
              Icons.location_on,
              Colors.purple,
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildSummaryCard(
    BuildContext context,
    String title,
    String value,
    IconData icon,
    Color color,
  ) {
    return Container(
      padding: EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Icon(icon, color: color, size: 24),
              Text(
                value,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: color,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          Text(
            title,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
              color: color,
              fontWeight: FontWeight.w500,
            ),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }

  Widget _buildQuickActions(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Aksi Cepat',
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        SizedBox(height: 12),
        GridView.count(
          crossAxisCount: 3,
          shrinkWrap: true,
          physics: NeverScrollableScrollPhysics(),
          childAspectRatio: 1,
          crossAxisSpacing: 12,
          mainAxisSpacing: 12,
          children: [
            _buildActionCard(
              context,
              'Input Panen',
              Icons.agriculture,
              Colors.green,
              () => _navigateToHarvestInput(context),
            ),
            _buildActionCard(
              context,
              'Pilih Karyawan',
              Icons.people,
              Colors.blue,
              () => _navigateToEmployeeSelection(context),
            ),
            _buildActionCard(
              context,
              'Cek Kualitas',
              Icons.verified,
              Colors.orange,
              () => _navigateToQualityCheck(context),
            ),
            _buildActionCard(
              context,
              'Riwayat',
              Icons.history,
              Colors.purple,
              () => _navigateToHistory(context),
            ),
            _buildActionCard(
              context,
              'Laporan',
              Icons.assessment,
              Colors.red,
              () => _navigateToReports(context),
            ),
            _buildActionCard(
              context,
              'Pengaturan',
              Icons.settings,
              Colors.grey,
              () => _navigateToSettings(context),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildActionCard(
    BuildContext context,
    String title,
    IconData icon,
    Color color,
    VoidCallback onTap,
  ) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withOpacity(0.3)),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: color, size: 32),
            SizedBox(height: 8),
            Text(
              title,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: color,
                fontWeight: FontWeight.w500,
              ),
              textAlign: TextAlign.center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPendingApprovals(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'Menunggu Persetujuan',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            TextButton(
              onPressed: () => _navigateToAllPending(context),
              child: Text('Lihat Semua'),
            ),
          ],
        ),
        SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.orange[50],
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.orange[200]!),
          ),
          child: Column(
            children: [
              Icon(
                Icons.pending_actions,
                size: 48,
                color: Colors.orange[400],
              ),
              SizedBox(height: 12),
              Text(
                'Tidak ada data menunggu persetujuan',
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  color: Colors.orange[700],
                ),
              ),
              SizedBox(height: 8),
              Text(
                'Data yang Anda input akan muncul di sini',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: Colors.orange[600],
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildRecentActivity(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Aktivitas Terkini',
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.grey[100],
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.grey[300]!),
          ),
          child: Column(
            children: [
              Icon(
                Icons.history,
                size: 48,
                color: Colors.grey[400],
              ),
              SizedBox(height: 12),
              Text(
                'Belum ada aktivitas',
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  color: Colors.grey[600],
                ),
              ),
              SizedBox(height: 8),
              Text(
                'Mulai input panen untuk melihat aktivitas Anda',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: Colors.grey[500],
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildBottomNavigation(BuildContext context) {
    return BottomNavigationBar(
      type: BottomNavigationBarType.fixed,
      currentIndex: 0,
      selectedItemColor: Colors.green[600],
      unselectedItemColor: Colors.grey[600],
      items: [
        BottomNavigationBarItem(
          icon: Icon(Icons.dashboard),
          label: 'Dashboard',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.agriculture),
          label: 'Input Panen',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.history),
          label: 'Riwayat',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.person),
          label: 'Profile',
        ),
      ],
      onTap: (index) => _handleBottomNavigation(context, index),
    );
  }

  Widget _buildLoadingScreen() {
    return Scaffold(
      appBar: AppBar(title: Text('Mandor Dashboard')),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(),
            SizedBox(height: 16),
            Text('Memuat dashboard...'),
          ],
        ),
      ),
    );
  }

  void _handleSync(BuildContext context, bool isOffline) {
    if (isOffline) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Mode offline - Data akan disinkronkan saat online'),
          backgroundColor: Colors.orange,
        ),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Row(
            children: [
              SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                ),
              ),
              SizedBox(width: 12),
              Text('Menyinkronkan data...'),
            ],
          ),
        ),
      );
    }
  }

  void _navigateToHarvestInput(BuildContext context) {
    Navigator.pushNamed(context, '/harvest/input');
  }

  void _navigateToEmployeeSelection(BuildContext context) {
    Navigator.pushNamed(context, '/employees');
  }

  void _navigateToQualityCheck(BuildContext context) {
    Navigator.pushNamed(context, '/quality-check');
  }

  void _navigateToHistory(BuildContext context) {
    Navigator.pushNamed(context, '/history');
  }

  void _navigateToReports(BuildContext context) {
    Navigator.pushNamed(context, '/reports');
  }

  void _navigateToSettings(BuildContext context) {
    Navigator.pushNamed(context, '/settings');
  }

  void _navigateToAllPending(BuildContext context) {
    Navigator.pushNamed(context, '/pending');
  }

  void _handleBottomNavigation(BuildContext context, int index) {
    switch (index) {
      case 0:
        // Already on dashboard
        break;
      case 1:
        _navigateToHarvestInput(context);
        break;
      case 2:
        _navigateToHistory(context);
        break;
      case 3:
        Navigator.pushNamed(context, '/profile');
        break;
    }
  }
}