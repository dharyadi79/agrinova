
import 'package:agrinova_mobile/core/services/database_service.dart';
import 'package:agrinova_mobile/core/services/graphql_sync_service.dart';
import 'package:agrinova_mobile/core/services/notification_service.dart';

abstract class ApprovalRepository {}

class ApprovalRepositoryImpl implements ApprovalRepository {
  final DatabaseService databaseService;
  final GraphQLSyncService syncService;
  final NotificationService notificationService;

  ApprovalRepositoryImpl({
    required this.databaseService,
    required this.syncService,
    required this.notificationService,
  });
}
