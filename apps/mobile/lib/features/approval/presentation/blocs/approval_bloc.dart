import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/repositories/approval_repository.dart';
import '../../../../core/services/notification_service.dart';

abstract class ApprovalEvent {}

abstract class ApprovalState {}

class ApprovalBloc extends Bloc<ApprovalEvent, ApprovalState> {
  final ApprovalRepository approvalRepository;
  final NotificationService notificationService;

  ApprovalBloc({
    required this.approvalRepository,
    required this.notificationService,
  }) : super(ApprovalInitial()) {
    // TODO: implement event handlers
  }
}

class ApprovalInitial extends ApprovalState {}
