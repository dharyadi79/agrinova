import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/repositories/monitoring_repository.dart';

abstract class MonitoringEvent {}

abstract class MonitoringState {}

class MonitoringBloc extends Bloc<MonitoringEvent, MonitoringState> {
  final MonitoringRepository monitoringRepository;

  MonitoringBloc({
    required this.monitoringRepository,
  }) : super(MonitoringInitial()) {
    // TODO: implement event handlers
  }
}

class MonitoringInitial extends MonitoringState {}
