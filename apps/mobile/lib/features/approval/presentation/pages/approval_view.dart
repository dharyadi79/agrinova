import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../blocs/approval_bloc.dart';
import '../widgets/approval_card.dart';
import '../../domain/entities/approval_item.dart';
import '../../../dashboard/presentation/pages/asisten_dashboard/asisten_theme.dart';

class ApprovalView extends StatefulWidget {
  const ApprovalView({Key? key}) : super(key: key);

  @override
  State<ApprovalView> createState() => _ApprovalViewState();
}

class _ApprovalViewState extends State<ApprovalView> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final List<String> _tabs = ['Semua', 'Pending', 'Disetujui', 'Ditolak'];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: _tabs.length, vsync: this);
    // Determine initial index based on bloc state if needed, or default to Pending (1) if desired.
    // However, tabs map to 'ALL', 'PENDING', 'APPROVED', 'REJECTED'.
    // Defaulting to 'Pending' (index 1) as it's the most common workflow.
    _tabController.index = 1; 
    _tabController.addListener(_handleTabSelection);
  }

  void _handleTabSelection() {
    if (_tabController.indexIsChanging) {
      final status = _getStatusFromIndex(_tabController.index);
      context.read<ApprovalBloc>().add(ApprovalLoadRequested(status: status));
    }
  }

  String? _getStatusFromIndex(int index) {
    switch (index) {
      case 0: return 'SEMUA'; // Special flag in Bloc
      case 1: return 'PENDING';
      case 2: return 'APPROVED';
      case 3: return 'REJECTED';
      default: return 'PENDING';
    }
  }

  @override
  void dispose() {
    _tabController.removeListener(_handleTabSelection);
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<ApprovalBloc, ApprovalState>(
      listener: (context, state) {
        if (state is ApprovalActionSuccess) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(state.message),
              backgroundColor: AsistenTheme.approvedGreen,
              behavior: SnackBarBehavior.floating,
            ),
          );
        } else if (state is ApprovalActionFailure) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(state.message),
              backgroundColor: AsistenTheme.rejectedRed,
              behavior: SnackBarBehavior.floating,
            ),
          );
        }
      },
      child: Column(
        children: [
          // Custom Tab Bar
          Container(
            color: Colors.white,
            child: TabBar(
              controller: _tabController,
              isScrollable: true,
              labelColor: AsistenTheme.primaryBlue,
              unselectedLabelColor: AsistenTheme.textSecondary,
              indicatorColor: AsistenTheme.primaryBlue,
              indicatorWeight: 3,
              labelStyle: const TextStyle(fontWeight: FontWeight.bold),
              tabs: _tabs.map((tab) => Tab(text: tab)).toList(),
            ),
          ),
          
          Expanded(
            child: BlocBuilder<ApprovalBloc, ApprovalState>(
              buildWhen: (previous, current) => 
                  current is ApprovalLoaded || 
                  current is ApprovalLoading || 
                  current is ApprovalError,
              builder: (context, state) {
                if (state is ApprovalLoading) {
                  return const Center(child: CircularProgressIndicator());
                } else if (state is ApprovalError) {
                  return Center(child: Text('Error: ${state.message}'));
                } else if (state is ApprovalLoaded) {
                  return _buildContent(state);
                }
                return const SizedBox.shrink();
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContent(ApprovalLoaded state) {
    return RefreshIndicator(
      onRefresh: () async {
        context.read<ApprovalBloc>().add(const ApprovalRefreshRequested());
      },
      child: CustomScrollView(
        slivers: [
          // Summary Stats Bar
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(16.0),
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
                decoration: BoxDecoration(
                  color: Colors.grey[100],
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    _buildStatItem('Pending', state.stats.pendingCount, AsistenTheme.pendingOrange),
                    _buildStatVerticalDivider(),
                    _buildStatItem('Approved', state.stats.approvedCount, AsistenTheme.approvedGreen),
                    _buildStatVerticalDivider(),
                    _buildStatItem('Rejected', state.stats.rejectedCount, AsistenTheme.rejectedRed),
                  ],
                ),
              ),
            ),
          ),

          // List
          if (state.approvals.isEmpty)
             SliverFillRemaining(
              child: Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.inbox, size: 64, color: Colors.grey[300]),
                    const SizedBox(height: 16),
                    Text(
                      'Tidak ada data approval',
                      style: TextStyle(color: Colors.grey[500]),
                    ),
                  ],
                ),
              ),
            )
          else
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 16.0),
              sliver: SliverList(
                delegate: SliverChildBuilderDelegate(
                  (context, index) {
                    final item = state.approvals[index];
                    return ApprovalCard(
                      item: item,
                      onApprove: () => _showApproveConfirm(context, item),
                      onReject: () => _showRejectDialog(context, item),
                    );
                  },
                  childCount: state.approvals.length,
                ),
              ),
            ),
            
          const SliverPadding(padding: EdgeInsets.only(bottom: 100)),
        ],
      ),
    );
  }

  Widget _buildStatItem(String label, int count, Color color) {
    return Column(
      children: [
        Text(
          '$label: $count',
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w500,
            color: Colors.black87,
          ),
        ),
      ],
    );
  }

  Widget _buildStatVerticalDivider() {
    return Container(
      height: 20,
      width: 1,
      color: Colors.black12,
    );
  }

  void _showApproveConfirm(BuildContext context, ApprovalItem item) {
    // Simple confirmation or direct approve?
    // Design has "Setuju" button. Usually immediate or simple confirm.
    // Let's do simple dialog to be safe.
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Setujui Panen?'),
        content: Text('Anda akan menyetujui panen dari ${item.mandorName}'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              context.read<ApprovalBloc>().add(ApprovalApproveRequested(id: item.id));
            },
            child: const Text('Setuju'),
          ),
        ],
      ),
    );
  }

  void _showRejectDialog(BuildContext context, ApprovalItem item) {
    final reasonController = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Tolak Panen'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Berikan alasan penolakan untuk ${item.mandorName}:'),
            const SizedBox(height: 8),
            TextField(
              controller: reasonController,
              decoration: const InputDecoration(
                hintText: 'Alasan penolakan...',
                border: OutlineInputBorder(),
              ),
              maxLines: 2,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () {
              if (reasonController.text.isEmpty) {
                ScaffoldMessenger.of(ctx).showSnackBar(
                  const SnackBar(content: Text('Alasan harus diisi')),
                );
                return;
              }
              Navigator.pop(ctx);
              context.read<ApprovalBloc>().add(
                ApprovalRejectRequested(id: item.id, reason: reasonController.text),
              );
            },
            style: ElevatedButton.styleFrom(backgroundColor: AsistenTheme.rejectedRed),
            child: const Text('Tolak', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }
}
