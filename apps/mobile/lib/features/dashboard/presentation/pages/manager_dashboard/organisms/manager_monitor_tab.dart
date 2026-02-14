import 'package:flutter/material.dart';
import '../manager_theme.dart';
import '../molecules/manager_monitor_components.dart';
import 'manager_analytics_tab.dart';
import 'manager_profile_tab.dart';

class ManagerMonitorTab extends StatefulWidget {
  const ManagerMonitorTab({Key? key}) : super(key: key);

  @override
  State<ManagerMonitorTab> createState() => _ManagerMonitorTabState();
}

class _ManagerMonitorTabState extends State<ManagerMonitorTab> {
  int _selectedFilterIndex = 0;
  bool _isGridView = false;
  
  final List<String> _filters = ['Semua', 'Mandor', 'Asisten', 'Pemanen'];

  // Mock Data
  final List<Map<String, dynamic>> _employees = [
    {
      'name': 'Ahmad Sulaiman',
      'role': 'Mandor',
      'division': 'Divisi A',
      'performance': 95.2,
      'production': 28.5,
      'isActive': true,
      'initials': 'AS',
      'color': Colors.indigo,
    },
    {
      'name': 'Siti Nurhaliza',
      'role': 'Asisten',
      'division': 'Divisi B',
      'performance': 93.8,
      'production': 26.3,
      'isActive': true,
      'initials': 'SN',
      'color': Colors.deepPurple,
    },
    {
      'name': 'Budi Hartono',
      'role': 'Mandor',
      'division': 'Divisi C',
      'performance': 91.7,
      'production': 24.8,
      'isActive': true,
      'initials': 'BH',
      'color': Colors.indigo,
    },
    {
      'name': 'Candra Wijaya',
      'role': 'Mandor',
      'division': 'Divisi A',
      'performance': 89.5,
      'production': 22.1,
      'isActive': true,
      'initials': 'CW',
      'color': Colors.deepPurple,
    },
    {
      'name': 'Dedi Kurniawan',
      'role': 'Mandor',
      'division': 'Divisi B',
      'performance': 88.2,
      'production': 21.3,
      'isActive': true,
      'initials': 'DK',
      'color': Colors.indigo,
    },
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: ManagerTheme.scaffoldBackground,
      appBar: AppBar(
        title: const Text(
          'Tim Estate',
          style: TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.bold,
          ),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.search, color: Colors.white),
            onPressed: () {},
          ),
          IconButton(
            icon: const Icon(Icons.filter_list, color: Colors.white),
            onPressed: () {},
          ),
        ],
        flexibleSpace: Container(
          decoration: const BoxDecoration(
            gradient: ManagerTheme.headerGradient,
          ),
        ),
        elevation: 0,
      ),
      body: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                children: [
                   const MonitorSummaryCard(
                    totalTeam: 48,
                    totalMandor: 15,
                    totalAsisten: 3,
                    totalPemanen: 30,
                    efficiency: 92.3,
                  ),
                  const SizedBox(height: 16),
                  MonitorFilterTabs(
                    filters: _filters,
                    selectedIndex: _selectedFilterIndex,
                    onFilterSelected: (index) {
                      setState(() {
                        _selectedFilterIndex = index;
                      });
                    },
                  ),
                  const SizedBox(height: 16),
                  MonitorSortBar(
                    isGridView: _isGridView,
                    onToggleView: () {
                      setState(() {
                        _isGridView = !_isGridView;
                      });
                    },
                  ),
                  const SizedBox(height: 16),
                ],
              ),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            sliver: SliverList(
              delegate: SliverChildBuilderDelegate(
                (context, index) {
                  final employee = _employees[index];
                  // Simple filter logic for mock data
                  if (_selectedFilterIndex != 0) {
                     final filterRole = _filters[_selectedFilterIndex];
                     if (employee['role'] != filterRole) return const SizedBox.shrink();
                  }
                  
                  return MonitorEmployeeCard(
                    name: employee['name'],
                    role: employee['role'],
                    division: employee['division'],
                    performance: employee['performance'],
                    production: employee['production'],
                    isActive: employee['isActive'],
                    initials: employee['initials'],
                    avatarColor: employee['color'],
                    onDetail: () {},
                    onEvaluate: () {},
                  );
                },
                childCount: _employees.length,
              ),
            ),
          ),
          const SliverPadding(padding: EdgeInsets.only(bottom: 100)),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {},
        backgroundColor: ManagerTheme.primaryPurple,
        icon: const Icon(Icons.add),
        label: const Text('Tambah Tim'),
      ),
      bottomNavigationBar: _buildBottomNavigation(context),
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
        currentIndex: 1, // Monitor is index 1
        selectedItemColor: ManagerTheme.primaryPurple,
        unselectedItemColor: ManagerTheme.textMuted,
        selectedLabelStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12),
        unselectedLabelStyle: const TextStyle(fontSize: 12),
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.dashboard_outlined), label: 'Dashboard'),
          BottomNavigationBarItem(icon: Icon(Icons.monitor), label: 'Monitor'),
          BottomNavigationBarItem(icon: Icon(Icons.bar_chart_outlined), label: 'Analytics'),
          BottomNavigationBarItem(icon: Icon(Icons.person_outline), label: 'Profile'),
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
        // Already on Monitor
        break;
      case 2:
        // Go to Analytics using pushReplacement
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (context) => const ManagerAnalyticsTab()),
        );
        break;
      case 3:
        // Go to Profile using pushReplacement
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (context) => const ManagerProfileTab()),
        );
        break;
    }
  }
}
