import 'package:flutter/material.dart';
import '../manager_theme.dart';

/// Organism: Reports Section
/// Displays recent reports with status - "Laporan Terkini"
class ManagerReportsSection extends StatelessWidget {
  final VoidCallback? onViewAll;

  const ManagerReportsSection({
    Key? key,
    this.onViewAll,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Laporan Terkini', style: ManagerTheme.headingMedium),
        const SizedBox(height: ManagerTheme.paddingMedium),
        _buildReportCard(
          title: 'Laporan Panen Harian - 20 Nov',
          description: 'Laporan lengkap hasil panen hari ini.',
          date: '20 Nov 2023',
          status: 'COMPLETED',
          statusColor: ManagerTheme.approvedGreen,
        ),
        const SizedBox(height: 12),
        _buildReportCard(
          title: 'Review Kualitas TBS - Mingguan',
          description: 'Analisis kualitas tandan buah segar minggu ke-3.',
          date: '18 Nov 2023',
          status: 'REVIEWED',
          statusColor: ManagerTheme.reviewedBlue,
        ),
        const SizedBox(height: 12),
        _buildReportCard(
          title: 'Budget Operasional - Q4',
          description: 'Pengajuan anggaran operasional kuartal 4.',
          date: '15 Nov 2023',
          status: 'APPROVED',
          statusColor: ManagerTheme.approvedGreen,
        ),
      ],
    );
  }

  Widget _buildReportCard({
    required String title,
    required String description,
    required String date,
    required String status,
    required Color statusColor,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(ManagerTheme.paddingMedium),
      decoration: ManagerTheme.whiteCardDecoration,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        color: ManagerTheme.textPrimary,
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      description,
                      style: TextStyle(
                        color: ManagerTheme.textSecondary,
                        fontSize: 13,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                date,
                style: TextStyle(
                  color: ManagerTheme.textMuted,
                  fontSize: 12,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                decoration: BoxDecoration(
                  color: statusColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      status,
                      style: TextStyle(
                        color: statusColor,
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(width: 4),
                    Icon(
                      Icons.check_circle,
                      color: statusColor,
                      size: 14,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
