import 'package:flutter/material.dart';
import '../area_manager_theme.dart';
import '../molecules/area_manager_managers_components.dart';
import 'area_manager_monitor_tab.dart';

/// Area Manager Managers Tab - Manager Performance Overview
///
/// Features:
/// - Summary header with manager count and stats
/// - Filter tabs (Semua, Top Performers, Need Attention, New)
/// - Sort row with dropdown and view toggle
/// - Scrollable manager cards list with medals for top performers
/// - Bottom performance summary with batch evaluation FAB
class AreaManagerManagersTab extends StatefulWidget {
  const AreaManagerManagersTab({Key? key}) : super(key: key);

  @override
  State<AreaManagerManagersTab> createState() => _AreaManagerManagersTabState();
}

class _AreaManagerManagersTabState extends State<AreaManagerManagersTab> {
  int _selectedFilterIndex = 0;
  String _selectedSort = 'Performa';
  bool _isGridView = false;

  final List<String> _filters = ['Semua', 'Top Performers', 'Need Attention', 'New'];
  final List<String> _sortOptions = ['Performa', 'Nama', 'Estate', 'Tonnage'];

  // Mock Data for Managers
  final List<Map<String, dynamic>> _managers = [
    {
      'name': 'Surya Santoso',
      'initials': 'SS',
      'estate': 'Estate Utara',
      'role': 'Manager',
      'performance': 95.2,
      'monthlyTonnage': 125.8,
      'teamSize': 48,
      'isActive': true,
      'isTopPerformer': true,
      'isNew': false,
    },
    {
      'name': 'Rina Wijaya',
      'initials': 'RW',
      'estate': 'Estate Timur',
      'role': 'Manager',
      'performance': 93.8,
      'monthlyTonnage': 118.5,
      'teamSize': 51,
      'isActive': true,
      'isTopPerformer': true,
      'isNew': false,
    },
    {
      'name': 'Budi Prakoso',
      'initials': 'BP',
      'estate': 'Estate Tengah',
      'role': 'Manager',
      'performance': 91.7,
      'monthlyTonnage': 108.9,
      'teamSize': 46,
      'isActive': true,
      'isTopPerformer': true,
      'isNew': false,
    },
    {
      'name': 'Ahmad Fauzi',
      'initials': 'AF',
      'estate': 'Estate Barat',
      'role': 'Manager',
      'performance': 88.3,
      'monthlyTonnage': 112.4,
      'teamSize': 50,
      'isActive': true,
      'isTopPerformer': false,
      'isNew': false,
    },
    {
      'name': 'Dewi Lestari',
      'initials': 'DL',
      'estate': 'Estate Selatan',
      'role': 'Manager',
      'performance': 82.1,
      'monthlyTonnage': 98.2,
      'teamSize': 42,
      'isActive': false,
      'isTopPerformer': false,
      'isNew': false,
    },
    {
      'name': 'Eko Saputra',
      'initials': 'ES',
      'estate': 'Estate Tenggara',
      'role': 'Manager',
      'performance': 79.5,
      'monthlyTonnage': 90.1,
      'teamSize': 44,
      'isActive': false,
      'isTopPerformer': false,
      'isNew': true,
    },
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AreaManagerTheme.scaffoldBackground,
      appBar: _buildAppBar(),
      body: _buildBody(),
      bottomNavigationBar: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ManagersBottomSummary(
            avgPerformance: '90.2%',
            targetAchievement: '89%',
            onEvaluateBatch: () => _showEvaluateBatch(),
          ),
          _buildBottomNavigation(context),
        ],
      ),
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
        'Manager Reports',
        style: TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.bold,
          fontSize: 18,
        ),
      ),
      centerTitle: true,
      actions: [
        IconButton(
          icon: const Icon(Icons.search, color: Colors.white),
          onPressed: () => _showSearch(),
        ),
        IconButton(
          icon: const Icon(Icons.filter_alt_outlined, color: Colors.white),
          onPressed: () => _showFilterDialog(context),
        ),
      ],
    );
  }

  Widget _buildBody() {
    final filteredManagers = _getFilteredManagers();

    return CustomScrollView(
      slivers: [
        // Summary Header
        SliverToBoxAdapter(
          child: ManagersSummaryHeader(
            activeManagers: 45,
            estateCount: 12,
            avgTonnage: '3.2 ton',
            performance: '94.5%',
          ),
        ),

        // Filter Tabs
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: ManagersFilterTabs(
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

        // Sort Row
        SliverToBoxAdapter(
          child: ManagersSortRow(
            selectedSort: _selectedSort,
            isGridView: _isGridView,
            sortOptions: _sortOptions,
            onSortChanged: (value) {
              setState(() {
                _selectedSort = value;
              });
            },
            onViewToggle: (isGrid) {
              setState(() {
                _isGridView = isGrid;
              });
            },
          ),
        ),

        // Manager Cards List
        SliverList(
          delegate: SliverChildBuilderDelegate(
            (context, index) {
              final manager = filteredManagers[index];
              final rank = _getManagerRank(filteredManagers, index);

              return ManagerCard(
                name: manager['name'],
                initials: manager['initials'],
                estateName: manager['estate'],
                role: manager['role'],
                performance: manager['performance'],
                monthlyTonnage: manager['monthlyTonnage'],
                teamSize: manager['teamSize'],
                isActive: manager['isActive'],
                rank: rank,
                onDetail: () => _showManagerDetail(manager['name']),
                onEvaluate: () => _evaluateManager(manager['name']),
              );
            },
            childCount: filteredManagers.length,
          ),
        ),

        // Bottom padding
        const SliverToBoxAdapter(
          child: SizedBox(height: 16),
        ),
      ],
    );
  }

  List<Map<String, dynamic>> _getFilteredManagers() {
    List<Map<String, dynamic>> result = List.from(_managers);

    // Apply filter
    switch (_selectedFilterIndex) {
      case 1: // Top Performers
        result = result.where((m) => m['isTopPerformer'] == true).toList();
        break;
      case 2: // Need Attention
        result = result.where((m) => m['performance'] < 85.0).toList();
        break;
      case 3: // New
        result = result.where((m) => m['isNew'] == true).toList();
        break;
    }

    // Apply sort
    switch (_selectedSort) {
      case 'Performa':
        result.sort((a, b) => (b['performance'] as double).compareTo(a['performance'] as double));
        break;
      case 'Nama':
        result.sort((a, b) => (a['name'] as String).compareTo(b['name'] as String));
        break;
      case 'Estate':
        result.sort((a, b) => (a['estate'] as String).compareTo(b['estate'] as String));
        break;
      case 'Tonnage':
        result.sort((a, b) => (b['monthlyTonnage'] as double).compareTo(a['monthlyTonnage'] as double));
        break;
    }

    return result;
  }

  int? _getManagerRank(List<Map<String, dynamic>> managers, int index) {
    // Only show rank for performance-sorted list
    if (_selectedSort == 'Performa' && _selectedFilterIndex == 0) {
      if (index < 3) return index + 1;
    }
    return null;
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
        currentIndex: 3, // Managers is index 3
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
        // Navigate to Monitoring
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(
            builder: (context) => const AreaManagerMonitorTab(),
          ),
        );
        break;
      case 2:
        // Reports - Coming soon
        _showComingSoon('Reports');
        break;
      case 3:
        // Already on Managers
        break;
      case 4:
        // Settings - Coming soon
        _showComingSoon('Settings');
        break;
    }
  }

  void _showSearch() {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Search coming soon'),
        backgroundColor: AreaManagerTheme.primaryTeal,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        duration: const Duration(seconds: 1),
      ),
    );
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
              'Filter Managers',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            ListTile(
              leading: const Icon(Icons.location_on_outlined),
              title: const Text('By Estate'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.pop(context),
            ),
            ListTile(
              leading: const Icon(Icons.bar_chart_outlined),
              title: const Text('By Performance Range'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.pop(context),
            ),
            ListTile(
              leading: const Icon(Icons.group_outlined),
              title: const Text('By Team Size'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.pop(context),
            ),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }

  void _showManagerDetail(String name) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('View detail for $name'),
        backgroundColor: AreaManagerTheme.primaryTeal,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        duration: const Duration(seconds: 2),
      ),
    );
  }

  void _evaluateManager(String name) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Evaluating $name...'),
        backgroundColor: const Color(0xFF22C55E),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        duration: const Duration(seconds: 2),
      ),
    );
  }

  void _showEvaluateBatch() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text('Evaluasi Batch'),
        content: const Text(
          'Lakukan evaluasi batch untuk semua manager yang memerlukan review?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: const Text('Batch evaluation started...'),
                  backgroundColor: const Color(0xFF22C55E),
                  behavior: SnackBarBehavior.floating,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
              );
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF22C55E),
            ),
            child: const Text('Evaluasi'),
          ),
        ],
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
