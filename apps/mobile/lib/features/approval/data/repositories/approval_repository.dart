import 'package:agrinova_mobile/core/graphql/graphql_client.dart';
import 'package:graphql_flutter/graphql_flutter.dart';
import '../../domain/entities/approval_item.dart';

abstract class ApprovalRepository {
  Future<List<ApprovalItem>> getPendingApprovals({
    String? status,
    String? divisionId,
    String? search,
  });

  Future<ApprovalStats> getApprovalStats();

  Future<void> approveHarvest(String id, {String? notes});

  Future<void> rejectHarvest(String id, String reason);
}

class ApprovalRepositoryImpl implements ApprovalRepository {
  final AgroGraphQLClient _graphQLClient;

  ApprovalRepositoryImpl({required AgroGraphQLClient graphQLClient})
      : _graphQLClient = graphQLClient;

  @override
  Future<List<ApprovalItem>> getPendingApprovals({
    String? status,
    String? divisionId,
    String? search,
  }) async {
    const query = r'''
      query PendingApprovals($filter: ApprovalFilterInput) {
        pendingApprovals(filter: $filter) {
          items {
            id
            mandor {
              id
              name
            }
            block {
              id
              name
            }
            division {
              id
              name
            }
            harvestDate
            employeeCount
            tbsCount
            weight
            submittedAt
            elapsedTime
            status
            hasPhoto
            photoUrls
            priority
            notes
          }
        }
      }
    ''';

    final variables = {
      'filter': {
        if (status != null) 'status': status,
        if (divisionId != null) 'divisionId': divisionId,
        if (search != null) 'search': search,
      }
    };

    final result = await _graphQLClient.query(
      QueryOptions(
        document: gql(query),
        variables: variables,
        fetchPolicy: FetchPolicy.networkOnly, // Always fresh data for approvals
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

    final data = result.data?['pendingApprovals']?['items'] as List?;
    if (data == null) return [];

    return data.map((json) {
      // Mapping nested objects to flattened entity structure
      final mandor = json['mandor'] ?? {};
      final block = json['block'] ?? {};
      final division = json['division'] ?? {};

      return ApprovalItem(
        id: json['id'],
        mandorName: mandor['name'] ?? 'Unknown',
        mandorId: mandor['id'] ?? '',
        blockName: block['name'] ?? 'Unknown',
        blockId: block['id'] ?? '',
        divisionName: division['name'] ?? 'Unknown',
        divisionId: division['id'] ?? '',
        harvestDate: DateTime.tryParse(json['harvestDate']) ?? DateTime.now(),
        employeeCount: json['employeeCount'] ?? 0,
        tbsCount: json['tbsCount'] ?? 0,
        weight: (json['weight'] as num?)?.toDouble() ?? 0.0,
        submittedAt: DateTime.tryParse(json['submittedAt']) ?? DateTime.now(),
        elapsedTime: json['elapsedTime'] ?? '',
        status: json['status'] ?? 'PENDING',
        hasPhoto: json['hasPhoto'] ?? false,
        photoUrls: (json['photoUrls'] as List?)?.map((e) => e.toString()).toList(),
        priority: json['priority'] ?? 'NORMAL',
        notes: json['notes'],
      );
    }).toList();
  }

  @override
  Future<ApprovalStats> getApprovalStats() async {
    // This query might need adjustment based on actual schema capability
    // Using `asistenDashboardStats` as per schema inspection
    const query = r'''
      query AsistenDashboardStats {
        asistenDashboardStats {
          pendingApprovals
          approvedToday
          rejectedToday
        }
      }
    ''';

    final result = await _graphQLClient.query(
      QueryOptions(
        document: gql(query),
        fetchPolicy: FetchPolicy.networkOnly,
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

    final data = result.data?['asistenDashboardStats'];
    if (data == null) {
      return const ApprovalStats(
          pendingCount: 0, approvedCount: 0, rejectedCount: 0);
    }

    return ApprovalStats(
      pendingCount: data['pendingApprovals'] ?? 0,
      approvedCount: data['approvedToday'] ?? 0,
      rejectedCount: data['rejectedToday'] ?? 0,
    );
  }

  @override
  Future<void> approveHarvest(String id, {String? notes}) async {
    const mutation = r'''
      mutation ApproveHarvest($id: ID!, $notes: String) {
        approveHarvest(id: $id, notes: $notes) {
          success
          message
        }
      }
    ''';

    final result = await _graphQLClient.mutate(
      MutationOptions(
        document: gql(mutation),
        variables: {'id': id, 'notes': notes},
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

    final success = result.data?['approveHarvest']?['success'] ?? false;
    if (!success) {
      final message = result.data?['approveHarvest']?['message'] ?? 'Failed to approve';
      throw Exception(message);
    }
  }

  @override
  Future<void> rejectHarvest(String id, String reason) async {
    const mutation = r'''
      mutation RejectHarvest($id: ID!, $reason: String!) {
        rejectHarvest(id: $id, reason: $reason) {
          success
          message
        }
      }
    ''';

    final result = await _graphQLClient.mutate(
      MutationOptions(
        document: gql(mutation),
        variables: {'id': id, 'reason': reason},
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

      final success = result.data?['rejectHarvest']?['success'] ?? false;
    if (!success) {
      final message = result.data?['rejectHarvest']?['message'] ?? 'Failed to reject';
      throw Exception(message);
    }
  }
}
