import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:logger/logger.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../../../core/services/role_service.dart';
import '../../../../shared/widgets/logout_menu_widget.dart';

class ManagerPage extends StatelessWidget {
  static final Logger _logger = Logger();

  const ManagerPage({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, state) {
        if (state is AuthAuthenticated) {
          _logger.i('Loading Manager dashboard for user: ${state.user.username}');
          
          return Scaffold(
            appBar: AppBar(
              title: Text('Manager Dashboard'),
              backgroundColor: Colors.deepPurple[600],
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
                            '5',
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
                  onPressed: () => _showManagerNotifications(context),
                  tooltip: 'Notifications',
                ),
                IconButton(
                  icon: Icon(Icons.analytics),
                  onPressed: () => _navigateToAnalytics(context),
                  tooltip: 'Analytics',
                ),
                LogoutMenuWidget(
                  username: state.user.username,
                  role: RoleService.getRoleDisplayName(state.user.role),
                ),
              ],
            ),
            body: _buildManagerDashboard(context, state),
            floatingActionButton: FloatingActionButton.extended(
              onPressed: () => _navigateToMonitoring(context),
              icon: Icon(Icons.monitor),
              label: Text('Monitoring'),
              backgroundColor: Colors.deepPurple[600],
              foregroundColor: Colors.white,
            ),
            bottomNavigationBar: _buildBottomNavigation(context),
          );
        }

        return _buildLoadingScreen();
      },
    );
  }

  Widget _buildManagerDashboard(BuildContext context, AuthAuthenticated state) {
    return SingleChildScrollView(
      padding: EdgeInsets.all(16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Welcome Section
          _buildWelcomeSection(context, state),
          
          SizedBox(height: 24),
          
          // Estate Performance Overview
          _buildEstatePerformance(context),
          
          SizedBox(height: 24),
          
          // Management Actions
          _buildManagementActions(context),
          
          SizedBox(height: 24),
          
          // Team Performance
          _buildTeamPerformance(context),
          
          SizedBox(height: 24),
          
          // Recent Reports
          _buildRecentReports(context),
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
          colors: [Colors.deepPurple[600]!, Colors.deepPurple[400]!],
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
              Icon(Icons.business, color: Colors.white, size: 32),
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
                      'Manager - Estate Operations',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        color: Colors.white.withOpacity(0.9),
                      ),
                    ),
                    if (state.user.estate != null)
                      Text(
                        'Estate: ${state.user.estate}',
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
          
          // Key metrics summary
          Container(
            padding: EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.2),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildMetricItem('Produksi Bulan Ini', '1,234 ton', Icons.trending_up),
                _buildMetricItem('Target Tercapai', '87.5%', Icons.track_changes),
                _buildMetricItem('Tim Aktif', '45 org', Icons.people),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMetricItem(String label, String value, IconData icon) {
    return Column(
      children: [
        Icon(icon, color: Colors.white, size: 24),
        SizedBox(height: 4),
        Text(
          value,
          style: TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
        Text(
          label,
          style: TextStyle(
            color: Colors.white.withOpacity(0.8),
            fontSize: 12,
          ),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Widget _buildEstatePerformance(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Performa Estate',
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
            _buildPerformanceCard(
              context,
              'Produksi Harian',
              '45.8 ton',
              '+12%',
              Icons.agriculture,
              Colors.green,
              true,
            ),
            _buildPerformanceCard(
              context,
              'Efisiensi Tim',
              '92.3%',
              '+5%',
              Icons.people_alt,
              Colors.blue,
              true,
            ),
            _buildPerformanceCard(
              context,
              'Kualitas TBS',
              '8.5/10',
              '-2%',
              Icons.star,
              Colors.orange,
              false,
            ),
            _buildPerformanceCard(
              context,
              'Area Harvested',
              '67 ha',
              '+8%',
              Icons.landscape,
              Colors.purple,
              true,
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildPerformanceCard(
    BuildContext context,
    String title,
    String value,
    String change,
    IconData icon,
    Color color,
    bool isPositive,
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
              Container(
                padding: EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: (isPositive ? Colors.green : Colors.red).withOpacity(0.1),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  change,
                  style: TextStyle(
                    color: isPositive ? Colors.green[700] : Colors.red[700],
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                value,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: color,
                  fontWeight: FontWeight.bold,
                ),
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
        ],
      ),
    );
  }

  Widget _buildManagementActions(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Aksi Manajemen',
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
              'Monitoring',
              Icons.monitor,
              Colors.deepPurple,
              () => _navigateToMonitoring(context),
            ),
            _buildActionCard(
              context,
              'Tim Review',
              Icons.people_alt,
              Colors.blue,
              () => _navigateToTeamReview(context),
            ),
            _buildActionCard(
              context,
              'Laporan',
              Icons.assessment,
              Colors.green,
              () => _navigateToReports(context),
            ),
            _buildActionCard(
              context,
              'Planning',
              Icons.event_note,
              Colors.orange,
              () => _navigateToPlanning(context),
            ),
            _buildActionCard(
              context,
              'Analytics',
              Icons.analytics,
              Colors.purple,
              () => _navigateToAnalytics(context),
            ),
            _buildActionCard(
              context,
              'Settings',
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

  Widget _buildTeamPerformance(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'Performa Tim',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            TextButton(
              onPressed: () => _navigateToTeamDetails(context),
              child: Text('Lihat Detail'),
            ),
          ],
        ),
        SizedBox(height: 12),
        
        // Top performers
        Container(
          padding: EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.blue[50],
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.blue[200]!),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Top Performers Minggu Ini',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: Colors.blue[800],
                ),
              ),
              SizedBox(height: 12),
              
              for (int i = 1; i <= 3; i++)
                _buildPerformerItem(context, i),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildPerformerItem(BuildContext context, int rank) {
    final performers = [
      {'name': 'Ahmad Mandor', 'division': 'Div A', 'score': '95.2%', 'production': '28.5 ton'},
      {'name': 'Siti Asisten', 'division': 'Div B', 'score': '93.8%', 'production': '26.3 ton'},
      {'name': 'Budi Mandor', 'division': 'Div C', 'score': '91.7%', 'production': '24.8 ton'},
    ];
    
    final performer = performers[rank - 1];
    final medalColors = [Colors.amber, Colors.grey[400]!, Colors.brown];
    
    return Container(
      margin: EdgeInsets.only(bottom: 8),
      padding: EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.blue[100]!),
      ),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: medalColors[rank - 1],
              shape: BoxShape.circle,
            ),
            child: Center(
              child: Text(
                '$rank',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
          SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  performer['name']!,
                  style: TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 14,
                  ),
                ),
                Text(
                  '${performer['division']} • ${performer['production']}',
                  style: TextStyle(
                    color: Colors.grey[600],
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          Text(
            performer['score']!,
            style: TextStyle(
              color: Colors.blue[700],
              fontWeight: FontWeight.bold,
              fontSize: 16,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRecentReports(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'Laporan Terkini',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            TextButton(
              onPressed: () => _navigateToReports(context),
              child: Text('Lihat Semua'),
            ),
          ],
        ),
        SizedBox(height: 12),
        
        // Recent reports list
        for (int i = 1; i <= 3; i++)
          _buildReportItem(context, i),
      ],
    );
  }

  Widget _buildReportItem(BuildContext context, int index) {
    final reports = [
      {
        'title': 'Laporan Produksi Harian',
        'date': 'Hari ini, 08:30',
        'status': 'COMPLETED',
        'summary': '45.8 ton dari 12 blok',
      },
      {
        'title': 'Analisis Kualitas TBS',
        'date': 'Kemarin, 16:45',
        'status': 'REVIEWED',
        'summary': 'Rata-rata grade A: 76%',
      },
      {
        'title': 'Evaluasi Tim Mingguan',
        'date': '2 hari lalu, 14:20',
        'status': 'APPROVED',
        'summary': '15 mandor, 3 asisten',
      },
    ];
    
    final report = reports[index - 1];
    final statusColors = {
      'COMPLETED': Colors.green,
      'REVIEWED': Colors.blue,
      'APPROVED': Colors.purple,
    };
    
    return Container(
      margin: EdgeInsets.only(bottom: 12),
      padding: EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.grey[50],
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.grey[200]!),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  report['title']!,
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              Container(
                padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: statusColors[report['status']]!.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  report['status']!,
                  style: TextStyle(
                    color: statusColors[report['status']],
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: 8),
          Text(
            report['summary']!,
            style: TextStyle(
              color: Colors.grey[700],
              fontSize: 14,
            ),
          ),
          SizedBox(height: 4),
          Text(
            report['date']!,
            style: TextStyle(
              color: Colors.grey[500],
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBottomNavigation(BuildContext context) {
    return BottomNavigationBar(
      type: BottomNavigationBarType.fixed,
      currentIndex: 0,
      selectedItemColor: Colors.deepPurple[600],
      unselectedItemColor: Colors.grey[600],
      items: [
        BottomNavigationBarItem(
          icon: Icon(Icons.dashboard),
          label: 'Dashboard',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.monitor),
          label: 'Monitor',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.analytics),
          label: 'Analytics',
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
      appBar: AppBar(title: Text('Manager Dashboard')),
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

  void _showManagerNotifications(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Row(
          children: [
            Icon(Icons.notifications, color: Colors.deepPurple[600]),
            SizedBox(width: 8),
            Text('Notifikasi Manager'),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('• 3 laporan harian menunggu review'),
            Text('• 2 persetujuan tim diperlukan'),
            Text('• 1 alert kualitas TBS rendah'),
            Text('• Reminder: Meeting Area Manager 14:00'),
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
              _navigateToMonitoring(context);
            },
            child: Text('Lihat Dashboard'),
          ),
        ],
      ),
    );
  }

  void _navigateToMonitoring(BuildContext context) {
    Navigator.pushNamed(context, '/monitoring');
  }

  void _navigateToAnalytics(BuildContext context) {
    Navigator.pushNamed(context, '/analytics');
  }

  void _navigateToTeamReview(BuildContext context) {
    Navigator.pushNamed(context, '/team/review');
  }

  void _navigateToReports(BuildContext context) {
    Navigator.pushNamed(context, '/reports');
  }

  void _navigateToPlanning(BuildContext context) {
    Navigator.pushNamed(context, '/planning');
  }

  void _navigateToSettings(BuildContext context) {
    Navigator.pushNamed(context, '/settings');
  }

  void _navigateToTeamDetails(BuildContext context) {
    Navigator.pushNamed(context, '/team/details');
  }

  void _handleBottomNavigation(BuildContext context, int index) {
    switch (index) {
      case 0:
        // Already on dashboard
        break;
      case 1:
        _navigateToMonitoring(context);
        break;
      case 2:
        _navigateToAnalytics(context);
        break;
      case 3:
        Navigator.pushNamed(context, '/profile');
        break;
    }
  }
}