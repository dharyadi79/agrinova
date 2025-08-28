import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import '../core/config/app_config.dart';
import '../core/theme/app_theme.dart';
import '../core/router/app_router.dart';
import '../core/services/navigation_service.dart';
import '../core/di/dependency_injection.dart';

// Global blocs
import '../features/auth/presentation/bloc/auth_bloc.dart';
import '../features/sync/presentation/bloc/sync_bloc.dart';
import '../features/connectivity/presentation/bloc/connectivity_bloc.dart';
import '../features/notifications/presentation/bloc/notification_bloc.dart';

class AgrinovaApp extends StatelessWidget {
  const AgrinovaApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        // Global blocs that need to be available throughout the app
        BlocProvider<AuthBloc>(
          create: (context) => DependencyInjection.get<AuthBloc>()
            ..add(const AuthEvent.checkAuthStatus()),
        ),
        BlocProvider<ConnectivityBloc>(
          create: (context) => DependencyInjection.get<ConnectivityBloc>()
            ..add(const ConnectivityEvent.startMonitoring()),
        ),
        BlocProvider<SyncBloc>(
          create: (context) => DependencyInjection.get<SyncBloc>(),
        ),
        BlocProvider<NotificationBloc>(
          create: (context) => DependencyInjection.get<NotificationBloc>(),
        ),
      ],
      child: BlocBuilder<AuthBloc, AuthState>(
        builder: (context, authState) {
          return MaterialApp.router(
            title: AppConfig.appName,
            debugShowCheckedModeBanner: AppConfig.debugMode,
            
            // Theme
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,
            themeMode: ThemeMode.system,
            
            // Localization
            localizationsDelegates: const [
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            supportedLocales: const [
              Locale('id', 'ID'), // Indonesian
              Locale('en', 'US'), // English fallback
            ],
            locale: const Locale('id', 'ID'),
            
            // Routing
            routerConfig: AppRouter.getRouter(authState),
            
            // Navigation key for programmatic navigation
            builder: (context, child) {
              return Navigator(
                key: DependencyInjection.get<NavigationService>().navigatorKey,
                onGenerateRoute: (settings) {
                  return MaterialPageRoute(
                    builder: (context) => child ?? const SizedBox.shrink(),
                  );
                },
              );
            },
          );
        },
      ),
    );
  }
}

class AppWrapper extends StatefulWidget {
  final Widget child;

  const AppWrapper({
    Key? key,
    required this.child,
  }) : super(key: key);

  @override
  State<AppWrapper> createState() => _AppWrapperState();
}

class _AppWrapperState extends State<AppWrapper> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    
    switch (state) {
      case AppLifecycleState.resumed:
        // App is in foreground
        context.read<ConnectivityBloc>().add(
          const ConnectivityEvent.checkConnection(),
        );
        context.read<SyncBloc>().add(
          const SyncEvent.tryAutoSync(),
        );
        break;
        
      case AppLifecycleState.paused:
        // App is in background
        break;
        
      case AppLifecycleState.inactive:
        // App is inactive (during transitions)
        break;
        
      case AppLifecycleState.detached:
        // App is detached
        break;
        
      case AppLifecycleState.hidden:
        // App is hidden
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    return MultiBlocListener(
      listeners: [
        // Auth state listener
        BlocListener<AuthBloc, AuthState>(
          listener: (context, state) {
            state.whenOrNull(
              unauthenticated: () {
                // Clear all data when user logs out
                context.read<SyncBloc>().add(const SyncEvent.clearLocalData());
              },
            );
          },
        ),
        
        // Connectivity listener
        BlocListener<ConnectivityBloc, ConnectivityState>(
          listener: (context, state) {
            state.whenOrNull(
              connected: () {
                // Try to sync when connection is restored
                context.read<SyncBloc>().add(const SyncEvent.tryAutoSync());
              },
              disconnected: () {
                // Show offline indicator
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Row(
                      children: [
                        Icon(Icons.wifi_off, color: Colors.white),
                        SizedBox(width: 8),
                        Text('Mode Offline - Data akan disinkronkan nanti'),
                      ],
                    ),
                    backgroundColor: Colors.orange,
                    duration: Duration(seconds: 3),
                  ),
                );
              },
            );
          },
        ),
        
        // Sync listener
        BlocListener<SyncBloc, SyncState>(
          listener: (context, state) {
            state.whenOrNull(
              syncCompleted: (result) {
                if (result.hasErrors) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(
                        'Sinkronisasi selesai dengan ${result.errorCount} error',
                      ),
                      backgroundColor: Colors.orange,
                    ),
                  );
                } else {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(
                        'Sinkronisasi berhasil: ${result.syncedCount} record',
                      ),
                      backgroundColor: Colors.green,
                    ),
                  );
                }
              },
              syncFailed: (error) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text('Sinkronisasi gagal: $error'),
                    backgroundColor: Colors.red,
                  ),
                );
              },
            );
          },
        ),
        
        // Notification listener
        BlocListener<NotificationBloc, NotificationState>(
          listener: (context, state) {
            state.whenOrNull(
              notificationReceived: (notification) {
                // Handle in-app notifications
                if (notification.showInApp) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            notification.title,
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                          if (notification.body.isNotEmpty)
                            Text(notification.body),
                        ],
                      ),
                      action: SnackBarAction(
                        label: 'Lihat',
                        onPressed: () {
                          // Navigate to relevant screen based on notification type
                          _handleNotificationNavigation(context, notification);
                        },
                      ),
                    ),
                  );
                }
              },
            );
          },
        ),
      ],
      child: widget.child,
    );
  }

  void _handleNotificationNavigation(
    BuildContext context,
    AppNotification notification,
  ) {
    final navigationService = DependencyInjection.get<NavigationService>();
    
    switch (notification.type) {
      case NotificationType.panenApproval:
        navigationService.navigateTo('/panen/approval/${notification.data['panenId']}');
        break;
        
      case NotificationType.panenApproved:
      case NotificationType.panenRejected:
        navigationService.navigateTo('/panen/detail/${notification.data['panenId']}');
        break;
        
      case NotificationType.gateCheck:
        navigationService.navigateTo('/gate-check/detail/${notification.data['gateCheckId']}');
        break;
        
      case NotificationType.syncCompleted:
        navigationService.navigateTo('/sync/history');
        break;
        
      default:
        // Navigate to home or notification center
        navigationService.navigateTo('/notifications');
        break;
    }
  }
}

// Notification model for the app
class AppNotification {
  final String id;
  final String title;
  final String body;
  final NotificationType type;
  final Map<String, dynamic> data;
  final bool showInApp;
  final DateTime timestamp;

  const AppNotification({
    required this.id,
    required this.title,
    required this.body,
    required this.type,
    required this.data,
    this.showInApp = true,
    required this.timestamp,
  });
}

enum NotificationType {
  panenApproval,
  panenApproved,
  panenRejected,
  gateCheck,
  syncCompleted,
  syncFailed,
  general,
}