import 'package:graphql_flutter/graphql_flutter.dart';

/// GraphQL client service interface for GraphQL operations
abstract class GraphQLClientService {
  /// Execute GraphQL query
  Future<QueryResult<T>> query<T>(QueryOptions options);

  /// Execute GraphQL mutation
  Future<QueryResult<T>> mutate<T>(MutationOptions options);

  /// Subscribe to GraphQL subscription
  Stream<QueryResult<T>> subscribe<T>(SubscriptionOptions options);

  /// Watch GraphQL query (reactive)
  ObservableQuery<T> watchQuery<T>(WatchQueryOptions options);

  /// Test connection
  Future<bool> testConnection();
}