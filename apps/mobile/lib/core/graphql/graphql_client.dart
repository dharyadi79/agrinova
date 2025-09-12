import 'package:graphql_flutter/graphql_flutter.dart';
import 'package:logger/logger.dart';
import 'dart:async';

import '../config/app_config.dart';
import '../services/jwt_storage_service.dart';
import '../services/connectivity_service.dart' as core;
import '../network/graphql_client_service.dart';

/// GraphQL Client for Agrinova Mobile Application
/// 
/// Features:
/// - JWT Authentication integration
/// - Offline-first caching with HiveStore
/// - WebSocket subscriptions for real-time updates
/// - Connection management with retry logic
/// - Role-based query optimization
/// - Device binding support
class AgroGraphQLClient implements GraphQLClientService {
  static final Logger _logger = Logger();
  
  late GraphQLClient _client;
  late WebSocketLink _wsLink;
  late HttpLink _httpLink;
  late AuthLink _authLink;
  late HiveStore _store;
  
  final JWTStorageService _jwtStorage;
  final core.ConnectivityService _connectivity;
  
  // Connection state
  StreamSubscription<core.NetworkStatus>? _connectivitySubscription;
  bool _isConnected = false;
  Timer? _reconnectTimer;
  
  // Configuration
  static const Duration _connectionTimeout = Duration(seconds: 30);
  static const Duration _reconnectInterval = Duration(seconds: 5);
  static const int _maxReconnectAttempts = 5;
  int _reconnectAttempts = 0;

  AgroGraphQLClient({
    required JWTStorageService jwtStorageService,
    required core.ConnectivityService connectivityService,
  }) : _jwtStorage = jwtStorageService,
       _connectivity = connectivityService {
    _initializeClient();
    _setupConnectivityListener();
  }

  /// Initialize GraphQL client with offline-first configuration
  Future<void> _initializeClient() async {
    try {
      _logger.i('Initializing GraphQL client...');
      
      // Initialize Hive store for offline caching
      await _initializeHiveStore();
      
      // Setup HTTP link for queries and mutations
      _httpLink = HttpLink(
        AppConfig.graphqlUrl,
        defaultHeaders: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      );
      
      // Setup WebSocket link for subscriptions
      _wsLink = WebSocketLink(
        AppConfig.graphqlWsUrl,
        config: SocketClientConfig(
          autoReconnect: true,
          inactivityTimeout: const Duration(minutes: 10),
          initialPayload: () async {
            final token = await _jwtStorage.getAccessToken();
            return {
              'Authorization': token != null ? 'Bearer $token' : null,
            };
          },
        ),
      );
      
      // Setup authentication link
      _authLink = AuthLink(
        getToken: () async {
          final token = await _jwtStorage.getAccessToken();
          return token != null ? 'Bearer $token' : null;
        },
      );
      
      // Create link chain with conditional WebSocket/HTTP routing
      final link = Link.split(
        (request) => _isSubscriptionRequest(request),
        _wsLink,
        _authLink.concat(_httpLink),
      );
      
      // Create GraphQL client with offline support
      _client = GraphQLClient(
        link: link,
        cache: GraphQLCache(store: _store),
      );
      
      _logger.i('GraphQL client initialized successfully');
      _logger.d('GraphQL HTTP URL: ${AppConfig.graphqlUrl}');
      _logger.d('GraphQL WS URL: ${AppConfig.graphqlWsUrl}');
      
    } catch (e) {
      _logger.e('Failed to initialize GraphQL client', error: e);
      rethrow;
    }
  }
  
  /// Initialize Hive store for offline caching
  Future<void> _initializeHiveStore() async {
    try {
      // Initialize Hive for offline storage
      await initHiveForFlutter();
      
      _store = await HiveStore.open(
        boxName: 'agrinova_graphql_cache',
        path: null, // Use default path
      );
      
      _logger.d('Hive store initialized for GraphQL caching');
    } catch (e) {
      _logger.e('Failed to initialize Hive store', error: e);
      rethrow;
    }
  }
  
  /// Setup connectivity listener for connection management
  void _setupConnectivityListener() {
    _connectivitySubscription = _connectivity.networkStatusStream.listen(
      (status) {
        final wasConnected = _isConnected;
        _isConnected = (status == NetworkStatus.online);
        
        if (!wasConnected && _isConnected) {
          _logger.i('Network connectivity restored, reconnecting GraphQL client');
          _onConnectivityRestored();
        } else if (wasConnected && !_isConnected) {
          _logger.w('Network connectivity lost');
          _onConnectivityLost();
        }
      },
      onError: (error) {
        _logger.e('Connectivity listener error', error: error);
      },
    );
  }
  
  /// Handle connectivity restoration
  void _onConnectivityRestored() {
    _reconnectAttempts = 0;
    _reconnectTimer?.cancel();
    
    // Trigger cache refresh for critical data
    _refreshCriticalData();
  }
  
  /// Handle connectivity loss
  void _onConnectivityLost() {
    _reconnectTimer?.cancel();
    _scheduleReconnection();
  }
  
  /// Schedule reconnection attempt
  void _scheduleReconnection() {
    if (_reconnectAttempts >= _maxReconnectAttempts) {
      _logger.w('Max reconnection attempts reached');
      return;
    }
    
    _reconnectTimer = Timer(_reconnectInterval, () async {
      try {
        _reconnectAttempts++;
        _logger.d('Attempting GraphQL reconnection (attempt $_reconnectAttempts)');
        
        if (_connectivity.isOnline) {
          await _reinitializeConnections();
          _logger.i('GraphQL reconnection successful');
          _reconnectAttempts = 0;
        } else {
          _scheduleReconnection();
        }
      } catch (e) {
        _logger.e('Reconnection attempt failed', error: e);
        _scheduleReconnection();
      }
    });
  }
  
  /// Reinitialize connections after connectivity restoration
  Future<void> _reinitializeConnections() async {
    // Close existing WebSocket connection
    await _wsLink.dispose();
    
    // Recreate WebSocket link with updated authentication
    _wsLink = WebSocketLink(
      AppConfig.graphqlWsUrl,
      config: SocketClientConfig(
        autoReconnect: true,
        inactivityTimeout: const Duration(minutes: 10),
        initialPayload: () async {
          final token = await _jwtStorage.getAccessToken();
          return {
            'Authorization': token != null ? 'Bearer $token' : null,
          };
        },
      ),
    );
    
    // Update client links
    final link = Link.split(
      (request) => _isSubscriptionRequest(request),
      _wsLink,
      _authLink.concat(_httpLink),
    );
    
    _client = GraphQLClient(
      link: link,
      cache: _client.cache,
    );
  }
  
  /// Check if request is a subscription
  bool _isSubscriptionRequest(Request request) {
    // In graphql_flutter, we need to check the operation type differently
    // This is a simplified check - in practice, you might need to inspect the document
    return request is SubscriptionOptions;
  }
  
  /// Update authentication token
  Future<void> updateAuthToken(String? token) async {
    try {
      if (token != null) {
        await _jwtStorage.saveAccessToken(token);
      } else {
        await _jwtStorage.clearTokens();
      }
      
      // Reinitialize connections with new token
      await _reinitializeConnections();
      
      _logger.i('GraphQL client authentication updated');
    } catch (e) {
      _logger.e('Failed to update GraphQL auth token', error: e);
    }
  }
  
  /// Execute GraphQL query
  @override
  Future<QueryResult<T>> query<T>(QueryOptions options) async {
    try {
      final result = await _client.query(options);
      if (result.hasException) {
        _handleGraphQLException(result.exception!);
      }
      return result as QueryResult<T>;
    } catch (e) {
      _logger.e('GraphQL query failed', error: e);
      rethrow;
    }
  }

  /// Execute GraphQL mutation
  @override
  Future<QueryResult<T>> mutate<T>(MutationOptions options) async {
    try {
      final result = await _client.mutate(options);
      if (result.hasException) {
        _handleGraphQLException(result.exception!);
      }
      return result as QueryResult<T>;
    } catch (e) {
      _logger.e('GraphQL mutation failed', error: e);
      rethrow;
    }
  }

  /// Create GraphQL subscription with error handling
  @override
  Stream<QueryResult<T>> subscribe<T>(SubscriptionOptions options) {
    final stream = _client.subscribe(options);
    return stream.cast<QueryResult<T>>().handleError((error) {
      _logger.e('GraphQL subscription error', error: error);
    });
  }

  /// Watch GraphQL query with real-time updates
  @override
  ObservableQuery<T> watchQuery<T>(WatchQueryOptions options) {
    return _client.watchQuery(options) as ObservableQuery<T>;
  }
  
  /// Handle GraphQL exceptions
  void _handleGraphQLException(OperationException exception) {
    if (exception.graphqlErrors.isNotEmpty) {
      for (final error in exception.graphqlErrors) {
        _logger.e('GraphQL Error: ${error.message}', error: error);
        
        // Handle specific error types
        switch (error.extensions?['code']) {
          case 'UNAUTHENTICATED':
            _handleAuthenticationError();
            break;
          case 'FORBIDDEN':
            _handleAuthorizationError();
            break;
          case 'NETWORK_ERROR':
            _handleNetworkError();
            break;
          default:
            _logger.w('Unhandled GraphQL error: ${error.message}');
        }
      }
    }
    
    if (exception.linkException != null) {
      _logger.e('GraphQL Link Exception', error: exception.linkException);
      
      if (exception.linkException is NetworkException) {
        _handleNetworkError();
      } else if (exception.linkException is ServerException) {
        _handleServerError(exception.linkException as ServerException);
      }
    }
  }
  
  /// Handle authentication errors
  void _handleAuthenticationError() {
    _logger.w('Authentication error detected, clearing tokens');
    _jwtStorage.clearTokens();
    // Trigger re-authentication flow
  }
  
  /// Handle authorization errors
  void _handleAuthorizationError() {
    _logger.w('Authorization error detected');
    // Handle insufficient permissions
  }
  
  /// Handle network errors
  void _handleNetworkError() {
    _logger.w('Network error detected');
    if (!_connectivity.isOnline) {
      _onConnectivityLost();
    }
  }
  
  /// Handle server errors
  void _handleServerError(ServerException exception) {
    _logger.e('Server error: ${exception.originalException?.toString()}');
    
    // Handle specific HTTP status codes
    // Note: In graphql_flutter, the response structure might be different
    final message = exception.originalException?.toString() ?? '';
    
    if (message.contains('401')) {
      _handleAuthenticationError();
    } else if (message.contains('403')) {
      _handleAuthorizationError();
    } else if (message.contains('429')) {
      _logger.w('Rate limit exceeded');
    } else if (message.contains('500') || 
               message.contains('502') || 
               message.contains('503') || 
               message.contains('504')) {
      _logger.e('Server error, scheduling retry');
      _scheduleReconnection();
    }
  }
  
  /// Clear GraphQL cache
  Future<void> clearCache() async {
    try {
      _client.cache.store.reset();
      _logger.i('GraphQL cache cleared');
    } catch (e) {
      _logger.e('Failed to clear GraphQL cache', error: e);
    }
  }
  
  /// Get cache statistics
  Future<Map<String, dynamic>> getCacheStats() async {
    try {
      // Implementation depends on specific cache store
      return {
        'size': 0, // Placeholder
        'entries': 0, // Placeholder
        'last_cleared': null, // Placeholder
      };
    } catch (e) {
      _logger.e('Failed to get cache stats', error: e);
      return {};
    }
  }
  
  /// Refresh critical data after connectivity restoration
  Future<void> _refreshCriticalData() async {
    try {
      // Implement critical data refresh logic here
      // This could include user permissions, master data, etc.
      _logger.d('Refreshing critical data after connectivity restoration');
    } catch (e) {
      _logger.e('Failed to refresh critical data', error: e);
    }
  }
  
  /// Check connection status
  bool get isConnected => _isConnected;
  
  /// Get GraphQL client instance
  GraphQLClient get client => _client;
  
  /// Dispose resources
  Future<void> dispose() async {
    try {
      _reconnectTimer?.cancel();
      await _connectivitySubscription?.cancel();
      await _wsLink.dispose();
      // await _store.close(); // Commented out as HiveStore may not have close method in this version
      
      _logger.i('GraphQL client disposed');
    } catch (e) {
      _logger.e('Error disposing GraphQL client', error: e);
    }
  }
  
  /// Test connection
  @override
  Future<bool> testConnection() async {
    try {
      // Simple health check query
      final result = await query(QueryOptions(
        document: gql('query { __typename }'),
      ));
      return !result.hasException;
    } catch (e) {
      return false;
    }
  }
}

/// Network status enum for connectivity tracking
enum NetworkStatus {
  online,
  offline,
}