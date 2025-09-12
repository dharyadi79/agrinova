import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/repositories/harvest_repository.dart';
import '../../../../core/services/location_service.dart';
import '../../../../core/services/camera_service.dart';
import '../../../../core/services/graphql_sync_service.dart';

abstract class HarvestEvent {}

abstract class HarvestState {}

class HarvestBloc extends Bloc<HarvestEvent, HarvestState> {
  final HarvestRepository harvestRepository;
  final LocationService locationService;
  final CameraService cameraService;
  final GraphQLSyncService syncService;

  HarvestBloc({
    required this.harvestRepository,
    required this.locationService,
    required this.cameraService,
    required this.syncService,
  }) : super(HarvestInitial()) {
    // TODO: implement event handlers
  }
}

class HarvestInitial extends HarvestState {}
