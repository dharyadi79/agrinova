import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../mandor_theme.dart';
import '../../../../../harvest/domain/entities/harvest_entity.dart';
import '../../../../../harvest/presentation/blocs/harvest_bloc.dart';
import '../../../blocs/mandor_dashboard_bloc.dart';

/// Gen Z Riwayat (History) Tab
/// 
/// Displays harvest history with:
/// - Filter chips (Semua, Pending, Approved, Rejected)
/// - Harvest list items with status badges
/// - Empty state
/// - Pull to refresh
class GenZRiwayatTab extends StatefulWidget {
  final String mandorId;
  final VoidCallback? onRefresh;

  const GenZRiwayatTab({
    Key? key,
    required this.mandorId,
    this.onRefresh,
  }) : super(key: key);

  @override
  State<GenZRiwayatTab> createState() => _GenZRiwayatTabState();
}

class _GenZRiwayatTabState extends State<GenZRiwayatTab> {
  String _currentFilter = 'Semua';
  final List<String> _filterOptions = ['Semua', 'Pending', 'Approved', 'Rejected'];
  
  List<Harvest> _harvests = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  Future<void> _loadHistory() async {
    setState(() => _isLoading = true);
    // Data is loaded via HarvestBloc or directly from repository
    // For now, we'll use the bloc pattern
    context.read<HarvestBloc>().add(HarvestSummaryRequested(
      date: DateTime.now(),
    ));
  }

  List<Harvest> get _filteredHarvests {
    if (_currentFilter == 'Semua') {
      return _harvests;
    }
    return _harvests.where((h) => 
      h.status.toUpperCase() == _currentFilter.toUpperCase()
    ).toList();
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<HarvestBloc, HarvestState>(
      listener: (context, state) {
        if (state is HarvestSummaryLoaded) {
          setState(() {
            _harvests = state.harvests;
            _isLoading = false;
          });
        }
        if (state is HarvestError) {
          setState(() => _isLoading = false);
        }
      },
      child: Container(
        decoration: BoxDecoration(gradient: MandorTheme.darkGradient),
        child: RefreshIndicator(
          onRefresh: () async {
            await _loadHistory();
            widget.onRefresh?.call();
          },
          color: MandorTheme.forestGreen,
          child: _isLoading 
              ? _buildLoadingState()
              : _buildContent(),
        ),
      ),
    );
  }

  Widget _buildLoadingState() {
    return Center(
      child: CircularProgressIndicator(
        valueColor: AlwaysStoppedAnimation(MandorTheme.forestGreen),
      ),
    );
  }

  Widget _buildContent() {
    return SingleChildScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          _buildHeader(),
          const SizedBox(height: 20),
          
          // Filter Chips
          _buildFilterChips(),
          const SizedBox(height: 16),
          
          // Stats Row
          _buildStatsRow(),
          const SizedBox(height: 20),
          
          // History List
          _buildHistoryList(),
          
          const SizedBox(height: 100), // Space for bottom nav
        ],
      ),
    );
  }

  Widget _buildHeader() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: MandorTheme.glassCardBox,
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [MandorTheme.purpleAccent, MandorTheme.electricBlue],
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(Icons.history_rounded, color: Colors.white, size: 24),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Riwayat Panen', style: MandorTheme.headingSmall),
                const SizedBox(height: 4),
                Text(
                  'Data panen ${_getDateRangeText()}',
                  style: MandorTheme.bodySmall,
                ),
              ],
            ),
          ),
          IconButton(
            onPressed: _loadHistory,
            icon: Icon(Icons.refresh_rounded, color: MandorTheme.gray400),
            tooltip: 'Muat Ulang',
          ),
        ],
      ),
    );
  }

  String _getDateRangeText() {
    final now = DateTime.now();
    return 'hari ini (${now.day}/${now.month}/${now.year})';
  }

  Widget _buildFilterChips() {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: MandorTheme.gray800,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: MandorTheme.gray700),
      ),
      child: Row(
        children: _filterOptions.map((filter) {
          final isSelected = _currentFilter == filter;
          return Expanded(
            child: GestureDetector(
              onTap: () => setState(() => _currentFilter = filter),
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 10),
                decoration: BoxDecoration(
                  color: isSelected ? _getFilterColor(filter) : Colors.transparent,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  filter,
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                    color: isSelected ? Colors.white : MandorTheme.gray400,
                  ),
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Color _getFilterColor(String filter) {
    switch (filter) {
      case 'Pending':
        return MandorTheme.amberOrange;
      case 'Approved':
        return MandorTheme.forestGreen;
      case 'Rejected':
        return MandorTheme.coralRed;
      default:
        return MandorTheme.electricBlue;
    }
  }

  Widget _buildStatsRow() {
    final pendingCount = _harvests.where((h) => h.status == 'PENDING').length;
    final approvedCount = _harvests.where((h) => h.status == 'APPROVED').length;
    final rejectedCount = _harvests.where((h) => h.status == 'REJECTED').length;
    
    return Row(
      children: [
        Expanded(child: _buildStatChip('Total', _harvests.length.toString(), MandorTheme.electricBlue)),
        const SizedBox(width: 8),
        Expanded(child: _buildStatChip('Pending', pendingCount.toString(), MandorTheme.amberOrange)),
        const SizedBox(width: 8),
        Expanded(child: _buildStatChip('Approved', approvedCount.toString(), MandorTheme.forestGreen)),
        const SizedBox(width: 8),
        Expanded(child: _buildStatChip('Rejected', rejectedCount.toString(), MandorTheme.coralRed)),
      ],
    );
  }

  Widget _buildStatChip(String label, String value, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: TextStyle(
              fontSize: 10,
              color: color.withOpacity(0.8),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHistoryList() {
    if (_filteredHarvests.isEmpty) {
      return _buildEmptyState();
    }

    return Column(
      children: _filteredHarvests.map((harvest) => 
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: _buildHistoryItem(harvest),
        )
      ).toList(),
    );
  }

  Widget _buildHistoryItem(Harvest harvest) {
    final statusColor = _getStatusColor(harvest.status);
    final statusIcon = _getStatusIcon(harvest.status);
    
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: MandorTheme.gray800.withOpacity(0.6),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: MandorTheme.gray700),
      ),
      child: Row(
        children: [
          // Status Icon
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: statusColor.withOpacity(0.15),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(statusIcon, color: statusColor, size: 20),
          ),
          const SizedBox(width: 12),
          
          // Content
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        harvest.employeeName,
                        style: MandorTheme.bodyMedium.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: statusColor.withOpacity(0.15),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        harvest.status,
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                          color: statusColor,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '${harvest.blockName} • ${harvest.tbsQuantity.toStringAsFixed(0)} janjang',
                  style: MandorTheme.bodySmall,
                ),
                const SizedBox(height: 4),
                Text(
                  _formatDate(harvest.createdAt),
                  style: MandorTheme.labelSmall,
                ),
              ],
            ),
          ),
          
          // Chevron
          Icon(Icons.chevron_right_rounded, color: MandorTheme.gray500),
        ],
      ),
    );
  }

  Color _getStatusColor(String status) {
    switch (status.toUpperCase()) {
      case 'PENDING':
        return MandorTheme.amberOrange;
      case 'APPROVED':
        return MandorTheme.forestGreen;
      case 'REJECTED':
        return MandorTheme.coralRed;
      default:
        return MandorTheme.gray400;
    }
  }

  IconData _getStatusIcon(String status) {
    switch (status.toUpperCase()) {
      case 'PENDING':
        return Icons.pending_rounded;
      case 'APPROVED':
        return Icons.check_circle_rounded;
      case 'REJECTED':
        return Icons.cancel_rounded;
      default:
        return Icons.help_rounded;
    }
  }

  String _formatDate(DateTime date) {
    final now = DateTime.now();
    final diff = now.difference(date);
    
    if (diff.inMinutes < 1) {
      return 'Baru saja';
    } else if (diff.inMinutes < 60) {
      return '${diff.inMinutes} menit lalu';
    } else if (diff.inHours < 24) {
      return '${diff.inHours} jam lalu';
    } else {
      return '${date.day}/${date.month}/${date.year} ${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
    }
  }

  Widget _buildEmptyState() {
    return Container(
      padding: const EdgeInsets.all(40),
      decoration: BoxDecoration(
        color: MandorTheme.gray800.withOpacity(0.6),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: MandorTheme.gray700.withOpacity(0.5)),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: MandorTheme.gray700.withOpacity(0.3),
              shape: BoxShape.circle,
            ),
            child: Icon(
              Icons.inbox_rounded,
              size: 48,
              color: MandorTheme.gray500,
            ),
          ),
          const SizedBox(height: 16),
          Text(
            _currentFilter == 'Semua' 
                ? 'Belum ada riwayat panen' 
                : 'Tidak ada data $_currentFilter',
            style: MandorTheme.bodyMedium.copyWith(
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Data akan muncul setelah ada input panen',
            style: MandorTheme.bodySmall,
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}
