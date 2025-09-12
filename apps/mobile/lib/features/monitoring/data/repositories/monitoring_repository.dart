
import 'package:agrinova_mobile/core/services/database_service.dart';
import 'package:agrinova_mobile/core/services/graphql_sync_service.dart';

abstract class MonitoringRepository {}

class MonitoringRepositoryImpl implements MonitoringRepository {
  final DatabaseService databaseService;
  final GraphQLSyncService syncService;

  MonitoringRepositoryImpl({
    required this.databaseService,
    required this.syncService,
  });
}
