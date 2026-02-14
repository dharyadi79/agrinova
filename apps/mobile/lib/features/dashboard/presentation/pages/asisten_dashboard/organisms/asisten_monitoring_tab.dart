import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';

import '../asisten_theme.dart';

/// Asisten Monitoring Tab - "Monitoring Divisi"
/// 
/// Features:
/// - Daily harvest trend line chart
/// - Summary statistics (Total Volume, Average, Approval Rate, Total TBS)
/// - Block performance progress bars
/// - Top 5 Mandor ranking table
class AsistenMonitoringTab extends StatefulWidget {
  const AsistenMonitoringTab({Key? key}) : super(key: key);

  @override
  State<AsistenMonitoringTab> createState() => _AsistenMonitoringTabState();
}

class _AsistenMonitoringTabState extends State<AsistenMonitoringTab> {
  int _selectedPeriodIndex = 0; // 0: Hari Ini, 1: Minggu Ini, 2: Bulan Ini
  DateTime _selectedMonth = DateTime.now();
  
  // Mock data for demonstration
  final List<double> _dailyHarvestData = [4, 10, 16, 14, 18, 24.5, 0];
  final List<String> _dayLabels = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Ming'];
  
  final Map<String, double> _blockPerformance = {
    'Blok A-12': 85,
    'Blok B-15': 72,
    'Blok C-08': 68,
    'Blok D-22': 91,
  };
  
  final List<Map<String, dynamic>> _topMandors = [
    {'rank': 1, 'name': 'Ahmad', 'volume': '32.5 ton', 'approval': '98%'},
    {'rank': 2, 'name': 'Budi', 'volume': '28.1 ton', 'approval': '95%'},
    {'rank': 3, 'name': 'Candra', 'volume': '25.8 ton', 'approval': '92%'},
    {'rank': 4, 'name': 'Dedi', 'volume': '22.3 ton', 'approval': '94%'},
    {'rank': 5, 'name': 'Eko', 'volume': '19.7 ton', 'approval': '89%'},
  ];

  @override
  Widget build(BuildContext context) {
    return CustomScrollView(
      slivers: [
        _buildSliverAppBar(),
        SliverToBoxAdapter(
          child: Column(
            children: [
              _buildPeriodFilterTabs(),
              Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    _buildTrendChart(),
                    const SizedBox(height: 16),
                    _buildSummaryCards(),
                    const SizedBox(height: 16),
                    _buildBlockPerformance(),
                    const SizedBox(height: 16),
                    _buildTopMandorTable(),
                    const SizedBox(height: 100), // Bottom padding for nav bar
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildSliverAppBar() {
    return SliverAppBar(
      expandedHeight: 120,
      pinned: true,
      automaticallyImplyLeading: false,
      backgroundColor: AsistenTheme.primaryBlue,
      flexibleSpace: FlexibleSpaceBar(
        title: const Text(
          'Monitoring Divisi',
          style: TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.bold,
            fontSize: 20,
          ),
        ),
        background: Container(
          decoration: const BoxDecoration(
            gradient: AsistenTheme.headerGradient,
          ),
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.only(left: 16, top: 8),
              child: Align(
                alignment: Alignment.topLeft,
                child: _buildDateSelector(),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildDateSelector() {
    final months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    final monthName = months[_selectedMonth.month - 1];
    
    return GestureDetector(
      onTap: _showMonthPicker,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(8),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.1),
              blurRadius: 4,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.calendar_today, color: Colors.grey[600], size: 16),
            const SizedBox(width: 8),
            Text(
              '$monthName ${_selectedMonth.year}',
              style: TextStyle(
                color: Colors.grey[800],
                fontWeight: FontWeight.w500,
                fontSize: 14,
              ),
            ),
            const SizedBox(width: 4),
            Icon(Icons.keyboard_arrow_down, color: Colors.grey[600], size: 20),
          ],
        ),
      ),
    );
  }

  void _showMonthPicker() {
    // Simple month picker implementation
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return Container(
          padding: const EdgeInsets.all(20),
          height: 300,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Pilih Bulan',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 16),
              Expanded(
                child: GridView.builder(
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 4,
                    childAspectRatio: 2,
                    crossAxisSpacing: 8,
                    mainAxisSpacing: 8,
                  ),
                  itemCount: 12,
                  itemBuilder: (context, index) {
                    final months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
                    final isSelected = index + 1 == _selectedMonth.month;
                    return InkWell(
                      onTap: () {
                        setState(() {
                          _selectedMonth = DateTime(_selectedMonth.year, index + 1);
                        });
                        Navigator.pop(context);
                      },
                      borderRadius: BorderRadius.circular(8),
                      child: Container(
                        decoration: BoxDecoration(
                          color: isSelected ? AsistenTheme.primaryBlue : Colors.grey[100],
                          borderRadius: BorderRadius.circular(8),
                        ),
                        alignment: Alignment.center,
                        child: Text(
                          months[index],
                          style: TextStyle(
                            color: isSelected ? Colors.white : Colors.grey[800],
                            fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildPeriodFilterTabs() {
    final periods = ['Hari Ini', 'Minggu Ini', 'Bulan Ini'];
    
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      decoration: const BoxDecoration(
        gradient: AsistenTheme.headerGradient,
      ),
      child: Row(
        children: periods.asMap().entries.map((entry) {
          final isSelected = entry.key == _selectedPeriodIndex;
          return Expanded(
            child: Padding(
              padding: EdgeInsets.only(
                left: entry.key == 0 ? 0 : 6,
                right: entry.key == periods.length - 1 ? 0 : 6,
              ),
              child: GestureDetector(
                onTap: () => setState(() => _selectedPeriodIndex = entry.key),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  decoration: BoxDecoration(
                    color: isSelected ? Colors.white : Colors.transparent,
                    borderRadius: BorderRadius.circular(25),
                    border: Border.all(
                      color: Colors.white,
                      width: 1.5,
                    ),
                  ),
                  child: Text(
                    entry.value,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: isSelected ? AsistenTheme.primaryBlue : Colors.white,
                      fontWeight: FontWeight.w600,
                      fontSize: 14,
                    ),
                  ),
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildTrendChart() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Tren Panen Harian',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.bold,
              color: AsistenTheme.primaryBlue,
            ),
          ),
          const SizedBox(height: 20),
          SizedBox(
            height: 200,
            child: Stack(
              children: [
                LineChart(
                  LineChartData(
                    gridData: FlGridData(
                      show: true,
                      drawVerticalLine: false,
                      horizontalInterval: 5,
                      getDrawingHorizontalLine: (value) {
                        return FlLine(
                          color: Colors.grey[200]!,
                          strokeWidth: 1,
                        );
                      },
                    ),
                    titlesData: FlTitlesData(
                      leftTitles: AxisTitles(
                        axisNameWidget: Text(
                          'Volume (ton)',
                          style: TextStyle(fontSize: 10, color: Colors.grey[600]),
                        ),
                        sideTitles: SideTitles(
                          showTitles: true,
                          interval: 5,
                          reservedSize: 35,
                          getTitlesWidget: (value, meta) {
                            return Text(
                              value.toInt().toString(),
                              style: TextStyle(fontSize: 10, color: Colors.grey[600]),
                            );
                          },
                        ),
                      ),
                      bottomTitles: AxisTitles(
                        sideTitles: SideTitles(
                          showTitles: true,
                          getTitlesWidget: (value, meta) {
                            final index = value.toInt();
                            if (index >= 0 && index < _dayLabels.length) {
                              final isToday = index == 5; // Saturday (Sab) highlighted
                              return Padding(
                                padding: const EdgeInsets.only(top: 8),
                                child: Text(
                                  _dayLabels[index],
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: isToday ? Colors.black : Colors.grey[600],
                                    fontWeight: isToday ? FontWeight.bold : FontWeight.normal,
                                  ),
                                ),
                              );
                            }
                            return const Text('');
                          },
                        ),
                      ),
                      rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                      topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                    ),
                    borderData: FlBorderData(show: false),
                    minX: 0,
                    maxX: 6,
                    minY: 0,
                    maxY: 30,
                    lineBarsData: [
                      LineChartBarData(
                        spots: _dailyHarvestData.asMap().entries.map((e) {
                          return FlSpot(e.key.toDouble(), e.value);
                        }).toList(),
                        isCurved: true,
                        color: AsistenTheme.primaryBlue,
                        barWidth: 3,
                        dotData: FlDotData(
                          show: true,
                          getDotPainter: (spot, percent, barData, index) {
                            final isHighlighted = index == 5; // Saturday point
                            return FlDotCirclePainter(
                              radius: isHighlighted ? 6 : 4,
                              color: Colors.white,
                              strokeWidth: isHighlighted ? 3 : 2,
                              strokeColor: AsistenTheme.primaryBlue,
                            );
                          },
                        ),
                        belowBarData: BarAreaData(
                          show: true,
                          gradient: LinearGradient(
                            colors: [
                              AsistenTheme.primaryBlue.withOpacity(0.3),
                              AsistenTheme.primaryBlue.withOpacity(0.05),
                            ],
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                // Tooltip for highlighted point
                Positioned(
                  right: 60,
                  top: 30,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    decoration: BoxDecoration(
                      color: AsistenTheme.primaryBlue,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: const Text(
                      '24.5 ton',
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 12,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSummaryCards() {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          _buildStatCard('156.8', 'ton', 'Total Volume', AsistenTheme.primaryBlue, true),
          _buildDivider(),
          _buildStatCard('22.4', 'ton', 'Rata-rata', AsistenTheme.primaryBlue, false),
          _buildDivider(),
          _buildStatCard('94.2', '%', 'Approval Rate', AsistenTheme.approvedGreen, false),
          _buildDivider(),
          _buildStatCard('48', '', 'Total TBS', AsistenTheme.primaryBlue, false),
        ],
      ),
    );
  }

  Widget _buildStatCard(String value, String unit, String label, Color color, bool isFirst) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 8),
        child: Column(
          children: [
            RichText(
              textAlign: TextAlign.center,
              text: TextSpan(
                children: [
                  TextSpan(
                    text: value,
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: color,
                    ),
                  ),
                  if (unit.isNotEmpty)
                    TextSpan(
                      text: ' $unit',
                      style: TextStyle(
                        fontSize: 12,
                        color: color,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                fontSize: 10,
                color: Colors.grey[600],
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDivider() {
    return Container(
      width: 1,
      height: 40,
      color: Colors.grey[200],
    );
  }

  Widget _buildBlockPerformance() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Performa per Blok',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.bold,
              color: AsistenTheme.primaryBlue,
            ),
          ),
          const SizedBox(height: 16),
          ..._blockPerformance.entries.map((entry) {
            Color barColor;
            if (entry.value >= 85) {
              barColor = AsistenTheme.approvedGreen;
            } else if (entry.value >= 70) {
              barColor = AsistenTheme.primaryBlue;
            } else {
              barColor = AsistenTheme.pendingOrange;
            }
            
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Row(
                children: [
                  SizedBox(
                    width: 70,
                    child: Text(
                      entry.key,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                  Expanded(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: entry.value / 100,
                        backgroundColor: Colors.grey[200],
                        valueColor: AlwaysStoppedAnimation<Color>(barColor),
                        minHeight: 10,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  SizedBox(
                    width: 40,
                    child: Text(
                      '${entry.value.toInt()}%',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: Colors.grey[700],
                      ),
                      textAlign: TextAlign.right,
                    ),
                  ),
                ],
              ),
            );
          }).toList(),
        ],
      ),
    );
  }

  Widget _buildTopMandorTable() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Top 5 Mandor',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.bold,
              color: AsistenTheme.primaryBlue,
            ),
          ),
          const SizedBox(height: 16),
          // Table Header
          Container(
            padding: const EdgeInsets.symmetric(vertical: 8),
            decoration: BoxDecoration(
              border: Border(
                bottom: BorderSide(color: Colors.grey[200]!),
              ),
            ),
            child: Row(
              children: [
                SizedBox(
                  width: 40,
                  child: Text(
                    'Rank',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: Colors.grey[600],
                    ),
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: Text(
                    'Nama',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: Colors.grey[600],
                    ),
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: Text(
                    'Volume',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: Colors.grey[600],
                    ),
                    textAlign: TextAlign.center,
                  ),
                ),
                Expanded(
                  child: Text(
                    'Approval',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: Colors.grey[600],
                    ),
                    textAlign: TextAlign.right,
                  ),
                ),
              ],
            ),
          ),
          // Table Rows
          ...(_topMandors.map((mandor) => _buildMandorRow(mandor)).toList()),
        ],
      ),
    );
  }

  Widget _buildMandorRow(Map<String, dynamic> mandor) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12),
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(color: Colors.grey[100]!),
        ),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 40,
            child: Text(
              '${mandor['rank']}',
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          Expanded(
            flex: 2,
            child: Text(
              mandor['name'],
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          Expanded(
            flex: 2,
            child: Text(
              mandor['volume'],
              style: const TextStyle(fontSize: 13),
              textAlign: TextAlign.center,
            ),
          ),
          Expanded(
            child: Text(
              mandor['approval'],
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: AsistenTheme.approvedGreen,
              ),
              textAlign: TextAlign.right,
            ),
          ),
        ],
      ),
    );
  }
}
