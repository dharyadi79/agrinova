import 'package:flutter/material.dart';
import '../asisten_theme.dart';
import '../molecules/asisten_metric_card.dart';

/// Organism: Stats Grid
/// Displays key metrics in a grid
class AsistenStatsGrid extends StatelessWidget {
  final VoidCallback? onMetricTap;

  const AsistenStatsGrid({
    Key? key,
    this.onMetricTap,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Ringkasan Hari Ini', style: AsistenTheme.headingMedium),
        const SizedBox(height: AsistenTheme.paddingMedium),
        GridView.count(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          crossAxisCount: 2,
          crossAxisSpacing: 12,
          mainAxisSpacing: 12,
          childAspectRatio: 1.2,
          children: [
            AsistenMetricCard(
              title: 'Pending Approval',
              value: '12',
              change: '+3',
              icon: Icons.pending_actions,
              color: AsistenTheme.pendingOrange,
              isPositive: false,
              onTap: onMetricTap,
            ),
            AsistenMetricCard(
              title: 'Approved Today',
              value: '28',
              change: '+8',
              icon: Icons.check_circle_outline,
              color: AsistenTheme.approvedGreen,
              isPositive: true,
              onTap: onMetricTap,
            ),
            AsistenMetricCard(
              title: 'Total TBS',
              value: '156 ton',
              change: '+12%',
              icon: Icons.agriculture,
              color: AsistenTheme.primaryBlue,
              isPositive: true,
              onTap: onMetricTap,
            ),
            AsistenMetricCard(
              title: 'Mandor Aktif',
              value: '8/10',
              icon: Icons.groups,
              color: AsistenTheme.qualityCheckTeal,
              onTap: onMetricTap,
            ),
          ],
        ),
      ],
    );
  }
}
