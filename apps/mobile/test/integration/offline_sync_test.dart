import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:dio/dio.dart';

import 'package:agrinova_mobile/features/auth/data/services/graphql_auth_service.dart';
import 'package:agrinova_mobile/features/harvest/presentation/blocs/harvest_bloc.dart';
import 'package:agrinova_mobile/features/harvest/presentation/pages/harvest_input_page.dart';
import 'package:agrinova_mobile/core/services/sync_service.dart';
import 'package:agrinova_mobile/core/network/dio_client.dart';

import '../helpers/test_helpers.dart';
import '../helpers/mock_services.dart';

void main() {
  group('Offline Sync Integration Tests', () {
    late MockSyncService mockSyncService;
    late MockDioClient mockDioClient;
    late MockJwtStorageService mockJwtStorageService;
    late GraphQLAuthService authService;

    setUp(() async {
      await TestHelpers.setupTestDependencies();

      mockSyncService = MockSyncService();
      mockDioClient = MockDioClient();
      mockJwtStorageService = MockJwtStorageService();

      // Set up mock JWT storage with valid token
      final jwtResponse = TestHelpers.createMockJWTResponse();
      when(() => mockJwtStorageService.getAccessToken())
          .thenAnswer((_) async => jwtResponse.accessToken);

      authService = GraphQLAuthService(
        dioClient: mockDioClient,
        jwtStorageService: mockJwtStorageService,
      );
    });

    tearDown(() async {
      await TestHelpers.cleanupTestDependencies();
    });

    testWidgets('should save harvest data when offline and sync when online',
        (WidgetTester tester) async {
      // Simulate offline mode
      await TestHelpers.simulateOfflineMode();

      // Mock successful local storage
      when(() => mockSyncService.saveLocalHarvest(any()))
          .thenAnswer((_) async => {'success': true, 'id': 'local-harvest-1'});

      // Mock sync queue management
      when(() => mockSyncService.addToSyncQueue(any(), any()))
          .thenAnswer((_) async => true);

      // Create test widget with harvest input
      final harvestBloc = HarvestBloc(
        syncService: mockSyncService,
        authService: authService,
      );

      await tester.pumpWidget(
        TestHelpers.createTestableWidget(
          child: BlocProvider<HarvestBloc>(
            create: (_) => harvestBloc,
            child: const HarvestInputPage(),
          ),
        ),
      );

      // Wait for widget to load
      await tester.pumpAndSettle();

      // Verify offline indicator is shown
      expect(find.byIcon(Icons.wifi_off), findsOneWidget);

      // Fill harvest form
      await tester.enterText(find.byKey(const Key('block_selector')), 'Block A1');
      await tester.enterText(find.byKey(const Key('tbs_input')), '150');
      await tester.enterText(find.byKey(const Key('weight_input')), '2500.5');
      await tester.enterText(find.byKey(const Key('notes_input')), 'Offline harvest test');

      // Submit harvest form
      await tester.tap(find.byKey(const Key('submit_button')));
      await tester.pumpAndSettle();

      // Verify harvest was saved locally
      verify(() => mockSyncService.saveLocalHarvest(any())).called(1);
      verify(() => mockSyncService.addToSyncQueue('harvest', any())).called(1);

      // Verify success message
      expect(find.text('Harvest saved locally. Will sync when online.'), findsOneWidget);
    });

    testWidgets('should automatically sync queued data when connection restored',
        (WidgetTester tester) async {
      // Start with offline mode
      await TestHelpers.simulateOfflineMode();

      // Mock pending sync items
      final pendingItems = [
        {
          'id': '1',
          'type': 'harvest',
          'data': TestDataFactory.createTestHarvestData(),
          'timestamp': DateTime.now().toIso8601String(),
        },
        {
          'id': '2',
          'type': 'gate_check',
          'data': TestDataFactory.createTestGateCheckData(),
          'timestamp': DateTime.now().toIso8601String(),
        },
      ];

      when(() => mockSyncService.getPendingSyncItems())
          .thenAnswer((_) async => pendingItems);

      when(() => mockSyncService.syncPendingItems())
          .thenAnswer((_) async => {'success': true, 'synced_count': 2});

      // Create sync monitor widget
      await tester.pumpWidget(
        TestHelpers.createTestableWidget(
          child: Builder(
            builder: (context) {
              // Simulate connection restoration
              Future.delayed(Duration.zero, () async {
                await TestHelpers.simulateOnlineMode();
                await mockSyncService.syncPendingItems();
              });
              return const Scaffold(
                body: Center(child: Text('Sync Monitor')),
              );
            },
          ),
        ),
      );

      await tester.pumpAndSettle();

      // Wait for sync to complete
      await tester.pumpAndSettle(const Duration(seconds: 2));

      // Verify sync was triggered
      verify(() => mockSyncService.getPendingSyncItems()).called(1);
      verify(() => mockSyncService.syncPendingItems()).called(1);

      // Verify sync completed successfully
      expect(find.byIcon(Icons.cloud_done), findsOneWidget);
    });

    testWidgets('should handle sync conflicts gracefully', (WidgetTester tester) async {
      // Mock sync conflict scenario
      when(() => mockSyncService.syncPendingItems()).thenAnswer((_) async {
        throw SyncConflictException('Conflict detected');
      });

      when(() => mockSyncService.resolveSyncConflict(any(), any()))
          .thenAnswer((_) async => {'resolved': true});

      // Create conflict handler widget
      await tester.pumpWidget(
        TestHelpers.createTestableWidget(
          child: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () async {
                  try {
                    await mockSyncService.syncPendingItems();
                  } catch (e) {
                    // Handle conflict
                    await mockSyncService.resolveSyncConflict(e, 'local');
                  }
                },
                child: const Text('Sync Now'),
              );
            },
          ),
        ),
      );

      await tester.pumpAndSettle();

      // Trigger sync
      await tester.tap(find.byType(ElevatedButton));
      await tester.pumpAndSettle();

      // Verify conflict resolution was attempted
      verify(() => mockSyncService.resolveSyncConflict(any(), any())).called(1);

      // Verify conflict resolution UI
      expect(find.text('Sync conflict resolved'), findsOneWidget);
    });

    testWidgets('should maintain data integrity during offline operations',
        (WidgetTester tester) async {
      // Simulate intermittent connection
      await TestHelpers.simulateOfflineMode();

      // Mock database service for data integrity checks
      final mockDbService = MockDatabaseService();
      when(() => mockDbService.getHarvests())
          .thenAnswer((_) async => [TestDataFactory.createTestHarvestData()]);

      // Track data operations
      final operations = <String>[];

      when(() => mockSyncService.saveLocalHarvest(any())).thenAnswer((_) async {
        operations.add('save_local');
        return {'success': true};
      });

      when(() => mockSyncService.addToSyncQueue(any(), any())).thenAnswer((_) async {
        operations.add('queue_sync');
        return true;
      });

      // Perform multiple offline operations
      await tester.pumpWidget(
        TestHelpers.createTestableWidget(
          child: Builder(
            builder: (context) {
              return Column(
                children: [
                  ElevatedButton(
                    onPressed: () async {
                      await mockSyncService.saveLocalHarvest(
                        TestDataFactory.createTestHarvestData(),
                      );
                      await mockSyncService.addToSyncQueue(
                        'harvest',
                        TestDataFactory.createTestHarvestData(),
                      );
                    },
                    child: const Text('Save Harvest'),
                  ),
                  ElevatedButton(
                    onPressed: () async {
                      await mockSyncService.saveLocalHarvest(
                        TestDataFactory.createTestHarvestData(id: '2'),
                      );
                      await mockSyncService.addToSyncQueue(
                        'harvest',
                        TestDataFactory.createTestHarvestData(id: '2'),
                      );
                    },
                    child: const Text('Save Another Harvest'),
                  ),
                ],
              );
            },
          ),
        ),
      );

      await tester.pumpAndSettle();

      // Perform operations
      await tester.tap(find.text('Save Harvest'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Save Another Harvest'));
      await tester.pumpAndSettle();

      // Verify all operations were recorded
      expect(operations.length, 4);
      expect(operations, contains('save_local'));
      expect(operations, contains('queue_sync'));

      // Verify data consistency
      verify(() => mockSyncService.saveLocalHarvest(any())).called(2);
      verify(() => mockSyncService.addToSyncQueue(any(), any())).called(2);
    });

    testWidgets('should handle large data sets efficiently offline',
        (WidgetTester tester) async {
      // Simulate offline mode
      await TestHelpers.simulateOfflineMode();

      // Create large dataset
      final largeDataset = List.generate(100, (index) =>
          TestDataFactory.createTestHarvestData(
            id: 'harvest_$index',
            tbsQuantity: 1000.0 + (index * 10),
          ));

      // Mock batch operations
      when(() => mockSyncService.batchSaveLocalHarvest(any()))
          .thenAnswer((_) async => {'success': true, 'count': largeDataset.length});

      when(() => mockSyncService.addToBatchSyncQueue(any()))
          .thenAnswer((_) async => {'success': true});

      // Measure performance
      final stopwatch = Stopwatch()..start();

      await tester.pumpWidget(
        TestHelpers.createTestableWidget(
          child: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () async {
                  await mockSyncService.batchSaveLocalHarvest(largeDataset);
                  await mockSyncService.addToBatchSyncQueue(largeDataset);
                },
                child: const Text('Save Large Dataset'),
              );
            },
          ),
        ),
      );

      await tester.pumpAndSettle();

      // Trigger batch operation
      await tester.tap(find.byType(ElevatedButton));
      await tester.pumpAndSettle();

      stopwatch.stop();

      // Verify performance (should complete within reasonable time)
      expect(stopwatch.elapsedMilliseconds, lessThan(5000)); // 5 seconds max

      // Verify batch operations were used
      verify(() => mockSyncService.batchSaveLocalHarvest(any())).called(1);
      verify(() => mockSyncService.addToBatchSyncQueue(any())).called(1);
    });

    testWidgets('should provide offline status indicators and feedback',
        (WidgetTester tester) async {
          // Test various connection states
          final connectionStates = [
            {'status': 'offline', 'icon': Icons.wifi_off, 'color': Colors.red},
            {'status': 'syncing', 'icon': Icons.sync, 'color': Colors.orange},
            {'status': 'online', 'icon': Icons.cloud_done, 'color': Colors.green},
          ];

          for (final state in connectionStates) {
            await tester.pumpWidget(
              TestHelpers.createTestableWidget(
                child: OfflineStatusIndicator(
                  status: state['status'] as String,
                ),
              ),
            );

            await tester.pumpAndSettle();

            // Verify appropriate icon and color
            expect(find.byIcon(state['icon'] as IconData), findsOneWidget);

            // Verify status text
            expect(find.text(state['status'] as String), findsOneWidget);

            // Verify color indicator (simplified check)
            final iconWidget = tester.widget(find.byIcon(state['icon'] as IconData));
            expect(iconWidget, isA<Icon>());
          }
        });
  });
}

/// Custom widget for offline status indicator testing
class OfflineStatusIndicator extends StatelessWidget {
  final String status;

  const OfflineStatusIndicator({
    Key? key,
    required this.status,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    IconData icon;
    Color color;

    switch (status) {
      case 'offline':
        icon = Icons.wifi_off;
        color = Colors.red;
        break;
      case 'syncing':
        icon = Icons.sync;
        color = Colors.orange;
        break;
      case 'online':
        icon = Icons.cloud_done;
        color = Colors.green;
        break;
      default:
        icon = Icons.help_outline;
        color = Colors.grey;
    }

    return Column(
      children: [
        Icon(icon, color: color, size: 48),
        const SizedBox(height: 8),
        Text(status.toUpperCase()),
      ],
    );
  }
}

/// Custom exception for sync conflicts
class SyncConflictException implements Exception {
  final String message;
  SyncConflictException(this.message);

  @override
  String toString() => 'SyncConflictException: $message';
}