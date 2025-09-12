import 'package:flutter/material.dart';
import '../../../data/models/gate_check_models.dart';
import '../../pages/satpam_dashboard/satpam_dashboard_constants.dart' show TabNavigationHelper, SatpamDashboardConstants;

/// Collection of reusable UI widgets for Satpam Dashboard
class SatpamDashboardWidgets {
  
  /// Build sync status indicator with pending count badge
  static Widget buildSyncStatusIndicator({
    required Map<String, dynamic> repositoryStats,
    required VoidCallback onSyncPressed,
  }) {
    final pendingCount = repositoryStats['pending_sync'] ?? 0;
    
    return Stack(
      children: [
        IconButton(
          icon: const Icon(Icons.sync),
          onPressed: onSyncPressed,
          tooltip: 'Status Sinkronisasi',
        ),
        if (pendingCount > 0)
          Positioned(
            right: 8,
            top: 8,
            child: Container(
              padding: const EdgeInsets.all(2),
              decoration: BoxDecoration(
                color: Colors.red,
                borderRadius: BorderRadius.circular(10),
              ),
              constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
              child: Text(
                pendingCount > 99 ? '99+' : pendingCount.toString(),
                style: const TextStyle(color: Colors.white, fontSize: 10),
                textAlign: TextAlign.center,
              ),
            ),
          ),
      ],
    );
  }

  /// Build welcome section with gradient background
  static Widget buildWelcomeSection({
    required BuildContext context,
    required Widget shiftInfoCard,
    required bool isOfflineMode,
    String? userName,
    String? userRole,
    String? companyName,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [Colors.indigo[600]!, Colors.indigo[400]!],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.security, color: Colors.white, size: 32),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      userName != null ? 'Selamat datang, $userName' : 'Kendali Keamanan Gerbang',
                      style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: userName != null ? 20 : null,
                      ),
                    ),
                    Text(
                      userRole != null ? 
                        '${_getRoleDisplayName(userRole)} - ${companyName ?? 'Agrinova Palm Oil'}' : 
                        'Sistem Pemeriksaan Gerbang Canggih',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        color: Colors.white.withOpacity(0.9),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          // Current shift info
          shiftInfoCard,
          
          // Offline mode notice
          if (isOfflineMode)
            buildOfflineModeCard(),
        ],
      ),
    );
  }

  /// Build shift information card
  static Widget buildShiftInfoCard(String shiftInfoText, String currentTime) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.green.withOpacity(0.2),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.green.withOpacity(0.5)),
      ),
      child: Row(
        children: [
          Icon(Icons.access_time, color: Colors.green[100], size: 20),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              shiftInfoText,
              style: TextStyle(
                color: Colors.green[100],
                fontSize: 14,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          Text(
            currentTime,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 16,
              fontWeight: FontWeight.bold,
            ),
          ),
        ],
      ),
    );
  }

  /// Build offline mode notice card
  static Widget buildOfflineModeCard() {
    return Container(
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: Colors.orange.withOpacity(0.2),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.orange.withOpacity(0.5)),
      ),
      child: Row(
        children: [
          Icon(Icons.offline_bolt, color: Colors.orange[100], size: 16),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Mode Offline - Data akan disinkronkan saat terhubung',
              style: TextStyle(
                color: Colors.orange[100],
                fontSize: 12,
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Build today's statistics section
  static Widget buildTodayStatsSection({
    required BuildContext context,
    required GateCheckStats? todayStats,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Aktivitas Hari Ini',
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        const SizedBox(height: 12),
        
        LayoutBuilder(
          builder: (context, constraints) {
            return GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              childAspectRatio: 1.3,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              children: [
                buildStatCard(
                  context: context,
                  title: 'Kendaraan di Dalam',
                  value: '${todayStats?.vehiclesInside ?? 0}',
                  icon: Icons.local_shipping,
                  color: Colors.orange,
                  subtitle: '${todayStats?.pendingExit ?? 0} menunggu keluar',
                ),
                buildStatCard(
                  context: context,
                  title: 'Masuk Hari Ini',
                  value: '${todayStats?.todayEntries ?? 0}',
                  icon: Icons.login,
                  color: Colors.green,
                ),
                buildStatCard(
                  context: context,
                  title: 'Keluar Hari Ini',
                  value: '${todayStats?.todayExits ?? 0}',
                  icon: Icons.logout,
                  color: Colors.blue,
                ),
                buildStatCard(
                  context: context,
                  title: 'Tingkat Kepatuhan',
                  value: '${todayStats?.complianceRate?.toStringAsFixed(1) ?? '0.0'}%',
                  icon: Icons.verified,
                  color: Colors.purple,
                  subtitle: '${todayStats?.violationCount ?? 0} pelanggaran',
                ),
              ],
            );
          },
        ),
      ],
    );
  }

  /// Build individual stat card
  static Widget buildStatCard({
    required BuildContext context,
    required String title,
    required String value,
    required IconData icon,
    required Color color,
    String? subtitle,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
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
                style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                  color: color,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                  color: color,
                  fontWeight: FontWeight.w600,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              if (subtitle != null)
                Text(
                  subtitle,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: color.withOpacity(0.7),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  /// Build recent activity section
  static Widget buildRecentActivitySection({
    required BuildContext context,
    required VoidCallback onViewAll,
    Widget? activityList,
    List<Map<String, dynamic>>? recentActivities,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'Aktivitas Terkini',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            TextButton(
              onPressed: onViewAll,
              child: const Text('Lihat Semua'),
            ),
          ],
        ),
        const SizedBox(height: 12),
        
        activityList ?? buildRecentActivityList(recentActivities: recentActivities),
      ],
    );
  }

  /// Build recent activity list with real or fallback data
  static Widget buildRecentActivityList({List<Map<String, dynamic>>? recentActivities}) {
    // Use provided data or fallback to mock data
    final activities = recentActivities ?? [
      {
        'plate': 'B 9876 XYZ',
        'action': 'EXIT',
        'time': '10:15',
        'driver': 'Budi Driver',
        'duration': '45 min',
        'is_mock': true,
      },
      {
        'plate': 'B 5432 GHI',
        'action': 'ENTRY',
        'time': '09:45',
        'driver': 'Sari Supir',
        'duration': '30 min',
        'is_mock': true,
      },
      {
        'plate': 'B 1111 JKL',
        'action': 'EXIT',
        'time': '09:30',
        'driver': 'Ahmad Driver',
        'duration': '1h 15m',
        'is_mock': true,
      },
    ];

    if (activities.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(16),
        child: Center(
          child: Column(
            children: [
              Icon(Icons.inbox_outlined, size: 48, color: Colors.grey[400]),
              const SizedBox(height: 8),
              Text(
                'Belum ada aktivitas hari ini',
                style: TextStyle(color: Colors.grey[600]),
              ),
            ],
          ),
        ),
      );
    }

    return Column(
      children: [
        ...activities.map((activity) => buildRecentActivityItem(activity)).toList(),
        if (activities.isNotEmpty) ...[
          if (activities.first['is_mock'] == true)
            Container(
              margin: const EdgeInsets.only(top: 8),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: Colors.orange.withOpacity(0.1),
                borderRadius: BorderRadius.circular(4),
                border: Border.all(color: Colors.orange.withOpacity(0.3)),
              ),
              child: Row(
                children: [
                  Icon(Icons.info_outline, size: 16, color: Colors.orange[700]),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Menampilkan data contoh - data sesungguhnya sedang dimuat',
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.orange[700],
                      ),
                    ),
                  ),
                ],
              ),
            )
          else if (activities.first['is_real'] == true)
            Container(
              margin: const EdgeInsets.only(top: 8),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: Colors.green.withOpacity(0.1),
                borderRadius: BorderRadius.circular(4),
                border: Border.all(color: Colors.green.withOpacity(0.3)),
              ),
              child: Row(
                children: [
                  Icon(Icons.check_circle_outline, size: 16, color: Colors.green[700]),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Menampilkan data real-time dari database',
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.green[700],
                      ),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ],
    );
  }

  /// Build individual recent activity item
  static Widget buildRecentActivityItem(Map<String, dynamic> activity) {
    final action = activity['action'] as String;
    final isEntry = action == 'ENTRY';
    final actionColor = isEntry ? Colors.green : Colors.blue;

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.grey[50],
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.grey[200]!),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: actionColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(
              isEntry ? Icons.login : Icons.logout,
              color: actionColor,
              size: 20,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  activity['plate'] as String,
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 14,
                  ),
                ),
                Text(
                  '${activity['driver']} • ${activity['time']} • ${activity['duration']}',
                  style: TextStyle(
                    color: Colors.grey[600],
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          Icon(
            Icons.chevron_right,
            color: Colors.grey[400],
            size: 20,
          ),
        ],
      ),
    );
  }

  /// Build sync status row for sync dialog
  static Widget buildSyncStatusRow({
    required String label,
    required String value,
    required IconData icon,
    required Color color,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Icon(icon, color: color, size: 20),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              label,
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: color.withOpacity(0.3)),
            ),
            child: Text(
              value,
              style: TextStyle(
                color: color,
                fontSize: 12,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Build bottom navigation bar
  static Widget buildBottomNavigation({
    required int currentIndex,
    required Function(int) onTap,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.grey.withOpacity(0.3),
            blurRadius: 10,
            offset: const Offset(0, -5),
          ),
        ],
      ),
      child: TabBar(
        controller: null, // This will need to be handled differently
        type: TabBarType.fixed,
        selectedItemColor: SatpamDashboardConstants.primaryColor,
        unselectedItemColor: Colors.grey,
        onTap: onTap,
        tabs: List.generate(
          SatpamDashboardConstants.defaultTabLength,
          (index) => Tab(
            icon: Icon(TabNavigationHelper.getTabIcon(index)),
            text: TabNavigationHelper.getTabTitle(index),
          ),
        ),
      ),
    );
  }

  /// Build floating action button
  static Widget? buildFloatingActionButton({
    required int currentTabIndex,
    required VoidCallback? onPressed,
  }) {
    final icon = TabNavigationHelper.getFloatingActionButtonIcon(currentTabIndex);
    if (icon == null || onPressed == null) return null;

    return FloatingActionButton(
      onPressed: onPressed,
      backgroundColor: SatpamDashboardConstants.primaryColor,
      child: Icon(icon),
    );
  }

  /// Build tab bar view body (with individual tabs)
  static Widget buildBody({
    required TabController tabController,
    Widget? dashboardTab,
    Widget? registrationTab,
    Widget? validationTab,
    Widget? historyTab,
    List<Widget>? tabs,
  }) {
    // Use individual tabs if provided, otherwise use tabs list
    final tabList = tabs ?? [
      dashboardTab ?? Container(),
      registrationTab ?? Container(),
      validationTab ?? Container(),
      historyTab ?? Container(),
    ];
    
    return Expanded(
      child: TabBarView(
        controller: tabController,
        children: tabList,
      ),
    );
  }

  /// Build dashboard tab content
  static Widget buildDashboardTab({
    required Future<void> Function() onRefresh,
    Widget? welcomeSection,
    Widget? statsSection,
    Widget? activitySection,
    Widget? todayStatsSection,
    Widget? recentActivitySection,
  }) {
    final welcome = welcomeSection ?? statsSection ?? Container();
    final stats = statsSection ?? todayStatsSection ?? Container();
    final activity = activitySection ?? recentActivitySection ?? Container();
    return RefreshIndicator(
      onRefresh: onRefresh,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            welcome,
            const SizedBox(height: 24),
            
            stats,
            const SizedBox(height: 24),
            
            activity,
          ],
        ),
      ),
    );
  }

  /// Build registration tab content
  static Widget buildRegistrationTab({
    required Function(String) onVehiclePlateChanged,
    required VoidCallback onCameraPressed,
    required VoidCallback onQRGeneratePressed,
    required bool isLoading,
    String? errorMessage,
    GateCheckFormData? initialData,
    Function(GateCheckFormData)? onFormDataChanged,
    bool? isLoadingAction,
    String? generationIntent,
    Function(String)? onIntentChanged,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      child: Center(
        child: Text(
          'Registration Tab - Implementation needed',
          style: TextStyle(fontSize: 16, color: Colors.grey[600]),
        ),
      ),
    );
  }

  /// Build validation tab content  
  static Widget buildValidationTab() {
    return Container(
      padding: const EdgeInsets.all(16),
      child: Center(
        child: Text(
          'Validation Tab - Implementation needed',
          style: TextStyle(fontSize: 16, color: Colors.grey[600]),
        ),
      ),
    );
  }

  /// Build history tab content
  static Widget buildHistoryTab({
    required BuildContext context,
    Widget? historyFilters,
    Widget? historyList,
    List<Map<String, dynamic>>? historyData,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Riwayat Aktivitas',
            style: Theme.of(context).textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 16),
          
          // Filters section
          historyFilters ?? buildHistoryFilters(),
          
          const SizedBox(height: 16),
          
          // History list section
          Expanded(
            child: historyList ?? buildHistoryList(historyData: historyData),
          ),
        ],
      ),
    );
  }

  /// Build history filters
  static Widget buildHistoryFilters() {
    return Column(
      children: [
        // Date range filter
        Container(
          margin: const EdgeInsets.only(bottom: 8),
          child: DropdownButtonFormField<String>(
            decoration: const InputDecoration(
              labelText: 'Filter Periode',
              border: OutlineInputBorder(),
              contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            ),
            value: 'today',
            items: const [
              DropdownMenuItem(value: 'today', child: Text('Hari Ini')),
              DropdownMenuItem(value: 'week', child: Text('Minggu Ini')),
              DropdownMenuItem(value: 'month', child: Text('Bulan Ini')),
              DropdownMenuItem(value: 'all', child: Text('Semua')),
            ],
            onChanged: (value) {
              // TODO: Implement filter logic
            },
          ),
        ),
        
        // Activity type filter
        Container(
          child: DropdownButtonFormField<String>(
            decoration: const InputDecoration(
              labelText: 'Jenis Aktivitas',
              border: OutlineInputBorder(),
              contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            ),
            value: 'all',
            items: const [
              DropdownMenuItem(value: 'all', child: Text('Semua Aktivitas')),
              DropdownMenuItem(value: 'entry', child: Text('Kendaraan Masuk')),
              DropdownMenuItem(value: 'exit', child: Text('Kendaraan Keluar')),
              DropdownMenuItem(value: 'guest', child: Text('Registrasi Tamu')),
            ],
            onChanged: (value) {
              // TODO: Implement filter logic
            },
          ),
        ),
      ],
    );
  }

  /// Build history list
  static Widget buildHistoryList({List<Map<String, dynamic>>? historyData}) {
    // Use provided data or fallback to mock data
    final activities = historyData ?? [
      {
        'id': '1',
        'vehicle_plate': 'B 1234 ABC',
        'action': 'ENTRY',
        'time': '08:30',
        'date': '2025-01-05',
        'driver_name': 'John Doe',
        'guest_name': null,
        'purpose': 'Delivery',
        'duration': null,
        'is_mock': true,
      },
      {
        'id': '2',
        'vehicle_plate': 'B 5678 DEF',
        'action': 'EXIT',
        'time': '09:15',
        'date': '2025-01-05',
        'driver_name': 'Jane Smith',
        'guest_name': null,
        'purpose': 'Pickup',
        'duration': '45 min',
        'is_mock': true,
      },
      {
        'id': '3',
        'vehicle_plate': 'B 9999 GHI',
        'action': 'GUEST_ENTRY',
        'time': '10:00',
        'date': '2025-01-05',
        'driver_name': null,
        'guest_name': 'Ahmad Guest',
        'purpose': 'Meeting',
        'duration': null,
        'is_mock': true,
      },
    ];

    if (activities.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.history, size: 64, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text(
              'Belum ada riwayat aktivitas',
              style: TextStyle(
                fontSize: 16,
                color: Colors.grey[600],
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Aktivitas gate check akan muncul di sini',
              style: TextStyle(
                fontSize: 14,
                color: Colors.grey[500],
              ),
            ),
          ],
        ),
      );
    }

    return Column(
      children: [
        Expanded(
          child: ListView.builder(
            itemCount: activities.length,
            itemBuilder: (context, index) {
              final activity = activities[index];
              return buildHistoryListItem(activity);
            },
          ),
        ),
        
        // Data source indicator
        if (activities.isNotEmpty) ...[
          if (activities.first['is_mock'] == true)
            Container(
              margin: const EdgeInsets.only(top: 16),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: Colors.orange.withOpacity(0.1),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: Colors.orange.withOpacity(0.3)),
              ),
              child: Row(
                children: [
                  Icon(Icons.info_outline, size: 16, color: Colors.orange[700]),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Menampilkan data contoh - riwayat sesungguhnya sedang dimuat dari database',
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.orange[700],
                      ),
                    ),
                  ),
                ],
              ),
            )
          else if (activities.first['is_real'] == true)
            Container(
              margin: const EdgeInsets.only(top: 16),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: Colors.green.withOpacity(0.1),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: Colors.green.withOpacity(0.3)),
              ),
              child: Row(
                children: [
                  Icon(Icons.database, size: 16, color: Colors.green[700]),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Menampilkan riwayat real-time dari database SQLite',
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.green[700],
                      ),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ],
    );
  }

  /// Build individual history list item
  static Widget buildHistoryListItem(Map<String, dynamic> activity) {
    final action = activity['action'] as String;
    final isEntry = action == 'ENTRY' || action == 'GUEST_ENTRY';
    final isGuest = action == 'GUEST_ENTRY';
    final actionColor = isEntry ? Colors.green : Colors.blue;
    final plate = activity['vehicle_plate'] as String? ?? 'N/A';
    final time = activity['time'] as String? ?? '';
    final date = activity['date'] as String? ?? '';
    final driverName = activity['driver_name'] as String?;
    final guestName = activity['guest_name'] as String?;
    final purpose = activity['purpose'] as String? ?? '';
    final duration = activity['duration'] as String?;

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.grey[50],
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.grey[200]!),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: actionColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(
              isGuest
                  ? Icons.person
                  : (isEntry ? Icons.login : Icons.logout),
              color: actionColor,
              size: 20,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      plate,
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: actionColor.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Text(
                        isGuest ? 'TAMU' : (isEntry ? 'MASUK' : 'KELUAR'),
                        style: TextStyle(
                          color: actionColor,
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '${guestName ?? driverName ?? 'N/A'} • $purpose',
                  style: TextStyle(
                    color: Colors.grey[700],
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '$date • $time${duration != null ? ' • $duration' : ''}',
                  style: TextStyle(
                    color: Colors.grey[600],
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
          Icon(
            Icons.chevron_right,
            color: Colors.grey[400],
            size: 20,
          ),
        ],
      ),
    );
  }

  /// Helper method to get user role display name
  static String _getRoleDisplayName(String role) {
    switch (role.toLowerCase()) {
      case 'satpam':
        return 'Security Guard';
      case 'mandor':
        return 'Supervisor';
      case 'asisten':
        return 'Assistant Manager';
      case 'manager':
        return 'Manager';
      case 'area_manager':
        return 'Area Manager';
      case 'company_admin':
        return 'Company Admin';
      case 'super_admin':
        return 'Super Admin';
      default:
        return role.toUpperCase();
    }
  }
}