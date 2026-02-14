import 'package:flutter/material.dart';
import '../area_manager_theme.dart';
import '../molecules/area_manager_monitor_components.dart';
import '../../area_manager_page.dart';
import 'area_manager_managers_tab.dart';

/// Area Manager Monitor Tab - Multi-Estate Monitoring
///
/// Features:
/// - Summary stats bar (Estate, Today, Manager, Efficiency)
/// - Filter tabs (Semua, Active, Alert, Maintenance)
/// - 2-column grid of estate cards
/// - Floating total card at bottom
class AreaManagerMonitorTab extends StatefulWidget {
  const AreaManagerMonitorTab({Key? key}) : super(key: key);

  @override
  State<AreaManagerMonitorTab> createState() => _AreaManagerMonitorTabState();
}

class _AreaManagerMonitorTabState extends State<AreaManagerMonitorTab> {
  int _selectedFilterIndex = 0;

  final List<String> _filters = ['Semua', 'Active', 'Alert', 'Maintenance'];

  // Mock Data for Estates
  final List<Map<String, dynamic>> _estates = [
    {
      'name': 'Estate Utara',
      'location': 'Kalimantan Timur',
      'manager': 'Suryo Santoso',
      'production': 125.8,
      'efficiency': 95.2,
      'targetProgress': 87,
      'isUp': true,
      'status': 'active',
    },
    {
      'name': 'Estate Timur',
      'location': 'Kalimantan Timur',
      'manager': 'Sudi Hartono',
      'production': 118.5,
      'efficiency': 58.3,
      'targetProgress': 90,
      'isUp': false,
      'status': 'active',
    },
    {
      'name': 'Estate Selatan',
      'location': 'Sumatra Utara',
      'manager': 'Andi Wijaya',
      'production': 98.2,
      'efficiency': 82.1,
      'targetProgress': 75,
      'isUp': true,
      'status': 'active',
    },
    {
      'name': 'Estate Barat',
      'location': 'Kalimantan Barat',
      'manager': 'Dewi Lestari',
      'production': 112.4,
      'efficiency': 78.5,
      'targetProgress': 82,
      'isUp': true,
      'status': 'active',
    },
    {
      'name': 'Estate Tengah',
      'location': 'Sulawesi Tengah',
      'manager': 'Eko Prasetyo',
      'production': 108.9,
      'efficiency': 91.7,
      'targetProgress': 94,
      'isUp': true,
      'status': 'active',
    },
    {
      'name': 'Estate Pantai',
      'location': 'Sumatra Barat',
      'manager': 'Fajar Nugroho',
      'production': 87.6,
      'efficiency': 75.2,
      'targetProgress': 65,
      'isUp': false,
      'status': 'alert',
    },
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AreaManagerTheme.scaffoldBackground,
      appBar: _buildAppBar(),
      body: _buildBody(),
      bottomNavigationBar: _buildBottomNavigation(context),
    );
  }

  PreferredSizeWidget _buildAppBar() {
    return AppBar(
      elevation: 0,
      automaticallyImplyLeading: false,
      flexibleSpace: Container(
        decoration: const BoxDecoration(
          gradient: AreaManagerTheme.headerGradient,
        ),
      ),
      title: const Text(
        'Multi-Estate Monitoring',
        style: TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.bold,
          fontSize: 18,
        ),
      ),
      centerTitle: true,
      leading: IconButton(
        icon: const Icon(Icons.filter_alt_outlined, color: Colors.white),
        onPressed: () => _showFilterDialog(context),
      ),
      actions: [
        IconButton(
          icon: const Icon(Icons.refresh, color: Colors.white),
          onPressed: () => _refreshData(),
        ),
      ],
    );
  }

  Widget _buildBody() {
    final filteredEstates = _getFilteredEstates();

    return Stack(
      children: [
        CustomScrollView(
          slivers: [
            // Summary Stats Bar
            SliverToBoxAdapter(
              child: AreaManagerMonitorSummaryBar(
                estateCount: 12,
                todayProduction: '1,247',
                managerCount: 45,
                efficiency: '98.2%',
              ),
            ),

            // Filter Tabs
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: AreaManagerMonitorFilterTabs(
                  filters: _filters,
                  selectedIndex: _selectedFilterIndex,
                  onFilterSelected: (index) {
                    setState(() {
                      _selectedFilterIndex = index;
                    });
                  },
                ),
              ),
            ),

            // Divider
            SliverToBoxAdapter(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 16),
                height: 1,
                color: Colors.grey[300],
              ),
            ),

            // Estate Cards Grid
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
              sliver: SliverGrid(
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 12,
                  childAspectRatio: 0.65,
                ),
                delegate: SliverChildBuilderDelegate(
                  (context, index) {
                    final estate = filteredEstates[index];
                    return AreaManagerEstateCard(
                      estateName: estate['name'],
                      location: estate['location'],
                      managerName: estate['manager'],
                      todayProduction: estate['production'],
                      efficiency: estate['efficiency'],
                      targetProgress: estate['targetProgress'].toDouble(),
                      isEfficiencyUp: estate['isUp'],
                      isActive: estate['status'] == 'active',
                      onViewDetail: () => _showEstateDetail(estate['name']),
                    );
                  },
                  childCount: filteredEstates.length,
                ),
              ),
            ),
          ],
        ),

        // Floating Total Card
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: AreaManagerFloatingTotalCard(
            totalToday: 1247.3,
            targetTon: 1400,
            targetPercentage: 89,
          ),
        ),
      ],
    );
  }

  List<Map<String, dynamic>> _getFilteredEstates() {
    if (_selectedFilterIndex == 0) {
      return _estates;
    }

    final filterStatus = _filters[_selectedFilterIndex].toLowerCase();
    return _estates.where((estate) {
      if (filterStatus == 'active') {
        return estate['status'] == 'active';
      } else if (filterStatus == 'alert') {
        return estate['status'] == 'alert' || !estate['isUp'];
      } else if (filterStatus == 'maintenance') {
        return estate['status'] == 'maintenance';
      }
      return true;
    }).toList();
  }

  Widget _buildBottomNavigation(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.08),
            blurRadius: 8,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      child: BottomNavigationBar(
        type: BottomNavigationBarType.fixed,
        backgroundColor: Colors.white,
        selectedItemColor: AreaManagerTheme.primaryTeal,
        unselectedItemColor: AreaManagerTheme.textMuted,
        currentIndex: 1, // Monitoring is index 1
        selectedFontSize: 12,
        unselectedFontSize: 12,
        items: const [
          BottomNavigationBarItem(
            icon: Icon(Icons.home_outlined),
            activeIcon: Icon(Icons.home),
            label: 'Dashboard',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.remove_red_eye_outlined),
            activeIcon: Icon(Icons.remove_red_eye),
            label: 'Monitoring',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.description_outlined),
            activeIcon: Icon(Icons.description),
            label: 'Reports',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.people_outline),
            activeIcon: Icon(Icons.people),
            label: 'Managers',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.settings_outlined),
            activeIcon: Icon(Icons.settings),
            label: 'Settings',
          ),
        ],
        onTap: (index) => _handleBottomNavigation(context, index),
      ),
    );
  }

  void _handleBottomNavigation(BuildContext context, int index) {
    switch (index) {
      case 0:
        // Go back to Dashboard
        Navigator.pop(context);
        break;
      case 1:
        // Already on Monitoring
        break;
      case 2:
        // Reports - Coming soon
        _showComingSoon('Reports');
        break;
      case 3:
        // Navigate to Managers
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(
            builder: (context) => const AreaManagerManagersTab(),
          ),
        );
        break;
      case 4:
        // Settings - Coming soon
        _showComingSoon('Settings');
        break;
    }
  }

  void _showFilterDialog(BuildContext context) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => Container(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey[300],
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'Filter Estates',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            ListTile(
              leading: const Icon(Icons.location_on_outlined),
              title: const Text('By Region'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.pop(context),
            ),
            ListTile(
              leading: const Icon(Icons.bar_chart_outlined),
              title: const Text('By Performance'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.pop(context),
            ),
            ListTile(
              leading: const Icon(Icons.person_outline),
              title: const Text('By Manager'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.pop(context),
            ),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }

  void _refreshData() {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Refreshing data...'),
        backgroundColor: AreaManagerTheme.primaryTeal,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        duration: const Duration(seconds: 1),
      ),
    );
  }

  void _showEstateDetail(String estateName) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('View detail for $estateName'),
        backgroundColor: AreaManagerTheme.primaryTeal,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        duration: const Duration(seconds: 2),
      ),
    );
  }

  void _showComingSoon(String feature) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('$feature coming soon'),
        backgroundColor: AreaManagerTheme.primaryTeal,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        duration: const Duration(seconds: 2),
      ),
    );
  }
}
