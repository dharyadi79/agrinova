import 'package:flutter/material.dart';
import '../manager_theme.dart';
import '../molecules/manager_metric_card.dart';

/// Organism: Performance Grid
/// Displays estate performance metrics in a grid - "Performa Estate"
class ManagerPerformanceGrid extends StatelessWidget {
  final VoidCallback? onMetricTap;

  const ManagerPerformanceGrid({
    Key? key,
    this.onMetricTap,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Performa Estate', style: ManagerTheme.headingMedium),
        const SizedBox(height: ManagerTheme.paddingMedium),
        GridView.count(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          crossAxisCount: 2,
          crossAxisSpacing: 12,
          mainAxisSpacing: 12,
          childAspectRatio: 1.2,
          children: [
            ManagerMetricCard(
              title: 'Produksi Harian',
              value: '45.8 ton',
              change: '+12%',
              icon: Icons.agriculture,
              color: ManagerTheme.approvedGreen,
              isPositive: true,
              onTap: onMetricTap,
            ),
            ManagerMetricCard(
              title: 'Efisiensi Tim',
              value: '92.3%',
              change: '+5%',
              icon: Icons.groups,
              color: ManagerTheme.teamReviewTeal,
              isPositive: true,
              onTap: onMetricTap,
            ),
            ManagerMetricCard(
              title: 'Kualitas TBS',
              value: '8.5/10',
              change: '-2%',
              icon: Icons.star,
              color: ManagerTheme.pendingOrange,
              isPositive: false,
              onTap: onMetricTap,
            ),
            ManagerMetricCard(
              title: 'Area Harvested',
              value: '67 ha',
              change: '+8%',
              icon: Icons.map,
              color: ManagerTheme.primaryPurple,
              isPositive: true,
              onTap: onMetricTap,
            ),
          ],
        ),
      ],
    );
  }
}
