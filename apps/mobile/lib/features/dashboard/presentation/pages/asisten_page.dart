import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:logger/logger.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../../../core/services/role_service.dart';
import '../../../../shared/widgets/logout_menu_widget.dart';

class AsistenPage extends StatelessWidget {
  static final Logger _logger = Logger();

  const AsistenPage({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, state) {
        if (state is AuthAuthenticated) {
          _logger.i('Loading Asisten dashboard for user: ${state.user.username}');
          
          return Scaffold(
            appBar: AppBar(
              title: Text('Asisten Dashboard'),
              backgroundColor: Colors.blue[600],
              foregroundColor: Colors.white,
              actions: [
                IconButton(
                  icon: Stack(
                    children: [
                      Icon(Icons.notifications),
                      Positioned(
                        right: 0,
                        top: 0,
                        child: Container(
                          padding: EdgeInsets.all(1),
                          decoration: BoxDecoration(
                            color: Colors.red,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          constraints: BoxConstraints(
                            minWidth: 12,
                            minHeight: 12,
                          ),
                          child: Text(
                            '3',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 8,
                            ),
                            textAlign: TextAlign.center,
                          ),
                        ),
                      ),
                    ],
                  ),
                  onPressed: () => _showApprovalNotifications(context),
                  tooltip: 'Pending Approvals',
                ),
                IconButton(
                  icon: Icon(Icons.sync),
                  onPressed: () => _handleSync(context, state.isOfflineMode),
                  tooltip: 'Sync Data',
                ),
                LogoutMenuWidget(
                  username: state.user.username,
                  role: RoleService.getRoleDisplayName(state.user.role),
                ),
              ],
            ),
            body: _buildAsistenDashboard(context, state),
            floatingActionButton: FloatingActionButton.extended(
              onPressed: () => _navigateToApprovals(context),
              icon: Icon(Icons.approval),
              label: Text('Persetujuan'),
              backgroundColor: Colors.blue[600],
              foregroundColor: Colors.white,
            ),
            bottomNavigationBar: _buildBottomNavigation(context),
          );
        }

        return _buildLoadingScreen();
      },
    );
  }

  Widget _buildAsistenDashboard(BuildContext context, AuthAuthenticated state) {
    return SingleChildScrollView(
      padding: EdgeInsets.all(16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Welcome Section
          _buildWelcomeSection(context, state),
          
          SizedBox(height: 24),
          
          // Approval Summary
          _buildApprovalSummary(context),
          
          SizedBox(height: 24),
          
          // Quick Actions
          _buildQuickActions(context),
          
          SizedBox(height: 24),
          
          // Pending Approvals List
          _buildPendingApprovalsList(context),
          
          SizedBox(height: 24),
          
          // Division Statistics
          _buildDivisionStatistics(context),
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
          colors: [Colors.blue[600]!, Colors.blue[400]!],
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
              Icon(Icons.approval, color: Colors.white, size: 32),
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
                      'Asisten - Workflow Approval',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        color: Colors.white.withOpacity(0.9),
                      ),
                    ),
                    if (state.user.division != null)
                      Text(
                        'Divisi: ${state.user.division}',
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: Colors.white.withOpacity(0.8),
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          
          SizedBox(height: 12),
          
          // Priority notifications
          Container(
            padding: EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.orange.withOpacity(0.2),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.orange.withOpacity(0.5)),
            ),
            child: Row(
              children: [
                Icon(Icons.priority_high, color: Colors.orange[100], size: 20),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '3 data panen menunggu persetujuan Anda',
                    style: TextStyle(
                      color: Colors.orange[100],
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
                TextButton(
                  onPressed: () => _navigateToApprovals(context),
                  child: Text(
                    'Review',
                    style: TextStyle(color: Colors.white),
                  ),
                  style: TextButton.styleFrom(
                    backgroundColor: Colors.white.withOpacity(0.2),
                    padding: EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildApprovalSummary(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Ringkasan Persetujuan',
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
              'Pending',
              '3',
              Icons.pending_actions,
              Colors.orange,
            ),
            _buildSummaryCard(
              context,
              'Approved Hari Ini',
              '12',
              Icons.check_circle,
              Colors.green,
            ),
            _buildSummaryCard(
              context,
              'Rejected',
              '1',
              Icons.cancel,
              Colors.red,
            ),
            _buildSummaryCard(
              context,
              'Total Volume',
              '24.5 ton',
              Icons.scale,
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
              'Review Panen',
              Icons.approval,
              Colors.blue,
              () => _navigateToApprovals(context),
            ),
            _buildActionCard(
              context,
              'Batch Approve',
              Icons.done_all,
              Colors.green,
              () => _navigateToBatchApproval(context),
            ),
            _buildActionCard(
              context,
              'Quality Check',
              Icons.verified,
              Colors.orange,
              () => _navigateToQualityReview(context),
            ),
            _buildActionCard(
              context,
              'Monitoring',
              Icons.monitor,
              Colors.purple,
              () => _navigateToMonitoring(context),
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
              'Riwayat',
              Icons.history,
              Colors.grey,
              () => _navigateToHistory(context),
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

  Widget _buildPendingApprovalsList(BuildContext context) {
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
              onPressed: () => _navigateToApprovals(context),
              child: Text('Lihat Semua'),
            ),
          ],
        ),
        SizedBox(height: 12),
        
        // Mock approval items
        for (int i = 1; i <= 3; i++)
          _buildApprovalItem(context, i),
      ],
    );
  }

  Widget _buildApprovalItem(BuildContext context, int index) {
    final mockData = [
      {
        'id': 'PAN001',
        'mandor': 'Ahmad Mandor',
        'blok': 'B12-A',
        'volume': '3.2 ton',
        'employees': '8 org',
        'time': '2 jam lalu',
        'status': 'PENDING',
      },
      {
        'id': 'PAN002',
        'mandor': 'Budi Mandor',
        'blok': 'B15-C',
        'volume': '4.1 ton',
        'employees': '6 org',
        'time': '1 jam lalu',
        'status': 'PENDING',
      },
      {
        'id': 'PAN003',
        'mandor': 'Candra Mandor',
        'blok': 'B18-D',
        'volume': '2.8 ton',
        'employees': '10 org',
        'time': '30 menit lalu',
        'status': 'PENDING',
      },
    ];

    final item = mockData[index - 1];

    return Container(
      margin: EdgeInsets.only(bottom: 12),
      padding: EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.orange[50],
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.orange[200]!),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                item['id']!,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: Colors.orange[800],
                ),
              ),
              Container(
                padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: Colors.orange,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  'PENDING',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Mandor: ${item['mandor']}'),
                    Text('Blok: ${item['blok']}'),
                    Text('Volume: ${item['volume']}'),
                    Text('Karyawan: ${item['employees']}'),
                  ],
                ),
              ),
              Column(
                children: [
                  Text(
                    item['time']!,
                    style: TextStyle(
                      fontSize: 12,
                      color: Colors.grey[600],
                    ),
                  ),
                  SizedBox(height: 8),
                  Row(
                    children: [
                      IconButton(
                        onPressed: () => _approveHarvest(context, item['id']!),
                        icon: Icon(Icons.check),
                        color: Colors.green,
                        style: IconButton.styleFrom(
                          backgroundColor: Colors.green[100],
                          minimumSize: Size(36, 36),
                        ),
                      ),
                      SizedBox(width: 8),
                      IconButton(
                        onPressed: () => _rejectHarvest(context, item['id']!),
                        icon: Icon(Icons.close),
                        color: Colors.red,
                        style: IconButton.styleFrom(
                          backgroundColor: Colors.red[100],
                          minimumSize: Size(36, 36),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildDivisionStatistics(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Statistik Divisi',
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.blue[50],
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.blue[200]!),
          ),
          child: Column(
            children: [
              Text(
                'Produktivitas Minggu Ini',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: Colors.blue[800],
                ),
              ),
              SizedBox(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _buildStatColumn(context, 'Total Volume', '156.8 ton', Colors.blue),
                  _buildStatColumn(context, 'Rata-rata/Hari', '22.4 ton', Colors.green),
                  _buildStatColumn(context, 'Approval Rate', '94.2%', Colors.orange),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildStatColumn(BuildContext context, String title, String value, Color color) {
    return Column(
      children: [
        Text(
          value,
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.bold,
            color: color,
          ),
        ),
        SizedBox(height: 4),
        Text(
          title,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
            color: color.withOpacity(0.8),
          ),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Widget _buildBottomNavigation(BuildContext context) {
    return BottomNavigationBar(
      type: BottomNavigationBarType.fixed,
      currentIndex: 0,
      selectedItemColor: Colors.blue[600],
      unselectedItemColor: Colors.grey[600],
      items: [
        BottomNavigationBarItem(
          icon: Icon(Icons.dashboard),
          label: 'Dashboard',
        ),
        BottomNavigationBarItem(
          icon: Stack(
            children: [
              Icon(Icons.approval),
              Positioned(
                right: 0,
                top: 0,
                child: Container(
                  padding: EdgeInsets.all(1),
                  decoration: BoxDecoration(
                    color: Colors.red,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  constraints: BoxConstraints(
                    minWidth: 12,
                    minHeight: 12,
                  ),
                  child: Text(
                    '3',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 8,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ),
              ),
            ],
          ),
          label: 'Approvals',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.monitor),
          label: 'Monitor',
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
      appBar: AppBar(title: Text('Asisten Dashboard')),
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

  void _showApprovalNotifications(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Row(
          children: [
            Icon(Icons.notifications, color: Colors.blue[600]),
            SizedBox(width: 8),
            Text('Notifikasi Approval'),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('• 3 data panen menunggu persetujuan'),
            Text('• 1 data kualitas TBS perlu review'),
            Text('• 2 notifikasi dari Manager'),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('Tutup'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              _navigateToApprovals(context);
            },
            child: Text('Lihat Approvals'),
          ),
        ],
      ),
    );
  }

  void _approveHarvest(BuildContext context, String id) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Setujui Data Panen'),
        content: Text('Apakah Anda yakin ingin menyetujui data panen $id?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('Data panen $id telah disetujui'),
                  backgroundColor: Colors.green,
                ),
              );
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.green,
              foregroundColor: Colors.white,
            ),
            child: Text('Setuju'),
          ),
        ],
      ),
    );
  }

  void _rejectHarvest(BuildContext context, String id) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Tolak Data Panen'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Berikan alasan penolakan untuk data panen $id:'),
            SizedBox(height: 12),
            TextField(
              maxLines: 3,
              decoration: InputDecoration(
                hintText: 'Masukkan alasan penolakan...',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('Data panen $id telah ditolak'),
                  backgroundColor: Colors.red,
                ),
              );
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.red,
              foregroundColor: Colors.white,
            ),
            child: Text('Tolak'),
          ),
        ],
      ),
    );
  }

  void _navigateToApprovals(BuildContext context) {
    Navigator.pushNamed(context, '/approvals');
  }

  void _navigateToBatchApproval(BuildContext context) {
    Navigator.pushNamed(context, '/batch-approval');
  }

  void _navigateToQualityReview(BuildContext context) {
    Navigator.pushNamed(context, '/quality-review');
  }

  void _navigateToMonitoring(BuildContext context) {
    Navigator.pushNamed(context, '/monitoring');
  }

  void _navigateToReports(BuildContext context) {
    Navigator.pushNamed(context, '/reports');
  }

  void _navigateToHistory(BuildContext context) {
    Navigator.pushNamed(context, '/history');
  }

  void _handleBottomNavigation(BuildContext context, int index) {
    switch (index) {
      case 0:
        // Already on dashboard
        break;
      case 1:
        _navigateToApprovals(context);
        break;
      case 2:
        _navigateToMonitoring(context);
        break;
      case 3:
        Navigator.pushNamed(context, '/profile');
        break;
    }
  }
}