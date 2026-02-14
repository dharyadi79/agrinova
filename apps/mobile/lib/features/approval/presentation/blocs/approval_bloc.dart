import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:equatable/equatable.dart';
import '../../domain/entities/approval_item.dart';
import '../../data/repositories/approval_repository.dart';

part 'approval_event.dart';
part 'approval_state.dart';

class ApprovalBloc extends Bloc<ApprovalEvent, ApprovalState> {
  final ApprovalRepository _approvalRepository;

  ApprovalBloc({required ApprovalRepository approvalRepository})
      : _approvalRepository = approvalRepository,
        super(ApprovalInitial()) {
    on<ApprovalLoadRequested>(_onLoadRequested);
    on<ApprovalRefreshRequested>(_onRefreshRequested);
    on<ApprovalApproveRequested>(_onApproveRequested);
    on<ApprovalRejectRequested>(_onRejectRequested);
  }

  Future<void> _onLoadRequested(
    ApprovalLoadRequested event,
    Emitter<ApprovalState> emit,
  ) async {
    emit(ApprovalLoading());
    try {
      final status = event.status == 'SEMUA' ? null : event.status;
      
      // Fetch data in parallel
      final results = await Future.wait([
        _approvalRepository.getPendingApprovals(
          status: status,
          divisionId: event.divisionId,
          search: event.search,
        ),
        _approvalRepository.getApprovalStats(),
      ]);

      final approvals = results[0] as List<ApprovalItem>;
      final stats = results[1] as ApprovalStats;

      emit(ApprovalLoaded(
        approvals: approvals,
        stats: stats,
        activeFilterStatus: event.status ?? 'PENDING',
      ));
    } catch (e) {
      emit(ApprovalError(message: e.toString()));
    }
  }

  Future<void> _onRefreshRequested(
    ApprovalRefreshRequested event,
    Emitter<ApprovalState> emit,
  ) async {
    // Determine current filter from state if possible, else default
    String? currentStatus = 'PENDING';
    if (state is ApprovalLoaded) {
      currentStatus = (state as ApprovalLoaded).activeFilterStatus;
    }
    
    add(ApprovalLoadRequested(status: currentStatus));
  }

  Future<void> _onApproveRequested(
    ApprovalApproveRequested event,
    Emitter<ApprovalState> emit,
  ) async {
    try {
      await _approvalRepository.approveHarvest(event.id, notes: event.notes);
      emit(const ApprovalActionSuccess(message: 'Data berhasil disetujui'));
      add(const ApprovalRefreshRequested());
    } catch (e) {
      emit(ApprovalActionFailure(message: e.toString()));
      // If failure, we might want to revert to Loaded? 
      // But we lost the previous state data unless we stored it.
      // For now, the UI should handle not losing the view, or we reload.
      add(const ApprovalRefreshRequested());
    }
  }

  Future<void> _onRejectRequested(
    ApprovalRejectRequested event,
    Emitter<ApprovalState> emit,
  ) async {
    try {
      await _approvalRepository.rejectHarvest(event.id, event.reason);
      emit(const ApprovalActionSuccess(message: 'Data berhasil ditolak'));
      add(const ApprovalRefreshRequested());
    } catch (e) {
      emit(ApprovalActionFailure(message: e.toString()));
      add(const ApprovalRefreshRequested());
    }
  }
}
