import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../domain/entities/approval_entity.dart';
import '../blocs/approval_bloc.dart';
import '../widgets/approval_card.dart';
import '../widgets/approval_filter_widget.dart';

class ApprovalListScreen extends StatefulWidget {
  const ApprovalListScreen({Key? key}) : super(key: key);

  @override
  State<ApprovalListScreen> createState() => _ApprovalListScreenState();
}

class _ApprovalListScreenState extends State<ApprovalListScreen> {
  String _selectedStatus = 'ALL';
  String _selectedDivision = 'ALL';
  DateTime? _selectedDate;

  @override
  void initState() {
    super.initState();
    _loadApprovals();
  }

  void _loadApprovals() {
    context.read<ApprovalBloc>().add(
      ApprovalListRequested(
        status: _selectedStatus == 'ALL' ? null : _selectedStatus,
        divisionId: _selectedDivision == 'ALL' ? null : _selectedDivision,
        date: _selectedDate,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Persetujuan Panen'),
        backgroundColor: Theme.of(context).colorScheme.primary,
        foregroundColor: Colors.white,
        elevation: 0,
        actions: [
          IconButton(
            icon: const Icon(Icons.filter_list),
            onPressed: _showFilterDialog,
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loadApprovals,
          ),
        ],
      ),
      body: BlocConsumer<ApprovalBloc, ApprovalState>(
        listener: (context, state) {
          if (state is ApprovalError) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(state.message),
                backgroundColor: Colors.red,
              ),
            );
          } else if (state is ApprovalActionSuccess) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(state.message),
                backgroundColor: Colors.green,
              ),
            );
            _loadApprovals();
          }
        },
        builder: (context, state) {
          return Column(
            children: [
              _buildFilterChips(),
              Expanded(
                child: _buildContent(state),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildFilterChips() {
    return Container(
      height: 60,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Row(
        children: [
          _buildFilterChip(
            label: 'Semua',
            isSelected: _selectedStatus == 'ALL',
            onTap: () => _updateFilter(status: 'ALL'),
          ),
          const SizedBox(width: 8),
          _buildFilterChip(
            label: 'Pending',
            isSelected: _selectedStatus == 'PENDING',
            onTap: () => _updateFilter(status: 'PENDING'),
          ),
          const SizedBox(width: 8),
          _buildFilterChip(
            label: 'Disetujui',
            isSelected: _selectedStatus == 'APPROVED',
            onTap: () => _updateFilter(status: 'APPROVED'),
          ),
          const SizedBox(width: 8),
          _buildFilterChip(
            label: 'Ditolak',
            isSelected: _selectedStatus == 'REJECTED',
            onTap: () => _updateFilter(status: 'REJECTED'),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterChip({
    required String label,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: isSelected ? Theme.of(context).colorScheme.primary : Colors.grey[200],
          borderRadius: BorderRadius.circular(16),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: isSelected ? Colors.white : Colors.black87,
            fontSize: 12,
            fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
          ),
        ),
      ),
    );
  }

  Widget _buildContent(ApprovalState state) {
    if (state is ApprovalLoading) {
      return const Center(
        child: CircularProgressIndicator(),
      );
    }

    if (state is ApprovalLoaded) {
      if (state.approvals.isEmpty) {
        return _buildEmptyState();
      }

      return RefreshIndicator(
        onRefresh: () async {
          _loadApprovals();
        },
        child: ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: state.approvals.length,
          itemBuilder: (context, index) {
            final approval = state.approvals[index];
            return Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: ApprovalCard(
                approval: approval,
                onApprove: () => _showApprovalDialog(approval, true),
                onReject: () => _showApprovalDialog(approval, false),
                onViewDetails: () => _viewDetails(approval),
              ),
            );
          },
        ),
      );
    }

    return _buildErrorState();
  }

  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.assignment_outlined,
            size: 64,
            color: Colors.grey[400],
          ),
          const SizedBox(height: 16),
          Text(
            'Tidak ada data persetujuan',
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
              color: Colors.grey[600],
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Belum ada pengajuan panen yang perlu disetujui',
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              color: Colors.grey[500],
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          ElevatedButton.icon(
            onPressed: _loadApprovals,
            icon: const Icon(Icons.refresh),
            label: const Text('Muat Ulang'),
          ),
        ],
      ),
    );
  }

  Widget _buildErrorState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.error_outline,
            size: 64,
            color: Colors.red[400],
          ),
          const SizedBox(height: 16),
          Text(
            'Terjadi kesalahan',
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
              color: Colors.red[600],
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Gagal memuat data persetujuan',
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              color: Colors.grey[600],
            ),
          ),
          const SizedBox(height: 24),
          ElevatedButton.icon(
            onPressed: _loadApprovals,
            icon: const Icon(Icons.refresh),
            label: const Text('Coba Lagi'),
            style: ElevatedButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.primary,
            ),
          ),
        ],
      ),
    );
  }

  void _updateFilter({String? status, String? division, DateTime? date}) {
    setState(() {
      if (status != null) _selectedStatus = status;
      if (division != null) _selectedDivision = division;
      if (date != null) _selectedDate = date;
    });
    _loadApprovals();
  }

  void _showFilterDialog() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(20),
        ),
      ),
      builder: (context) => ApprovalFilterWidget(
        selectedStatus: _selectedStatus,
        selectedDivision: _selectedDivision,
        selectedDate: _selectedDate,
        onFiltersChanged: (status, division, date) {
          _updateFilter(status: status, division: division, date: date);
          Navigator.pop(context);
        },
      ),
    );
  }

  void _showApprovalDialog(Approval approval, bool isApprove) {
    final TextEditingController notesController = TextEditingController();

    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(isApprove ? 'Setujui Panen' : 'Tolak Panen'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Blok: ${approval.blockName}',
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            Text('Karyawan: ${approval.employeeName}'),
            Text('Jumlah TBS: ${approval.tbsQuantity.toStringAsFixed(1)} kg'),
            const SizedBox(height: 16),
            TextField(
              controller: notesController,
              decoration: InputDecoration(
                labelText: isApprove ? 'Catatan (opsional)' : 'Alasan penolakan',
                hintText: isApprove 
                    ? 'Tambahkan catatan untuk persetujuan'
                    : 'Jelaskan alasan penolakan',
                border: const OutlineInputBorder(),
              ),
              maxLines: 3,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.of(context).pop();
              if (isApprove) {
                context.read<ApprovalBloc>().add(
                  ApprovalApproved(
                    approvalId: approval.id,
                    notes: notesController.text.trim(),
                  ),
                );
              } else {
                if (notesController.text.trim().isEmpty) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Alasan penolakan harus diisi'),
                      backgroundColor: Colors.red,
                    ),
                  );
                  return;
                }
                context.read<ApprovalBloc>().add(
                  ApprovalRejected(
                    approvalId: approval.id,
                    rejectionNotes: notesController.text.trim(),
                  ),
                );
              }
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: isApprove ? Colors.green : Colors.red,
              foregroundColor: Colors.white,
            ),
            child: Text(isApprove ? 'Setujui' : 'Tolak'),
          ),
        ],
      ),
    );
  }

  void _viewDetails(Approval approval) {
    Navigator.of(context).pushNamed(
      '/approval/details',
      arguments: approval,
    );
  }
}