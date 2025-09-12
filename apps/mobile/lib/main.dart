import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:firebase_core/firebase_core.dart';

import 'core/config/app_config.dart';
import 'core/di/service_locator.dart';
import 'core/services/config_service.dart';
import 'core/services/auth_service.dart';
import 'core/constants/api_constants.dart';
import 'features/auth/presentation/blocs/auth_bloc.dart';
import 'core/theme/app_theme.dart';
import 'core/routes/app_routes.dart';
import 'features/auth/presentation/pages/auth_wrapper.dart';
import 'shared/widgets/app_bloc_observer.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Initialize Firebase
  await Firebase.initializeApp();
  
  // Initialize Hive for local storage
  await Hive.initFlutter();
  
  // Initialize configuration service
  print('🚀 Initializing Agrinova Mobile App...');
  await _initializeConfiguration();
  
  // Initialize dependency injection
  await ServiceLocator.initialize();
  
  // Set preferred orientations
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);
  
  // Set BLoC observer for debugging
  Bloc.observer = AppBlocObserver();
  
  runApp(const AgrinovaApp());
}

/// Initialize configuration service
Future<void> _initializeConfiguration() async {
  try {
    print('🔧 Starting configuration initialization...');
    
    // Initialize ConfigService (manual configuration only)
    final config = await ConfigService.initialize();
    
    // Update ApiConstants with configuration
    print('📡 Setting ApiConstants base URL from: ${ApiConstants.baseUrl}');
    ApiConstants.setBaseUrl(config.baseUrl);
    print('📡 ApiConstants base URL updated to: ${ApiConstants.baseUrl}');
    
    print('✅ Configuration initialization completed');
    print('   Environment: ${config.environment.name}');
    print('   Base URL: ${config.baseUrl}');
    print('   Configuration Mode: Manual Only');
    print('   Online Status: ${config.isOnline ? 'Connected' : 'Offline'}');
    
    // Add a small delay to ensure config is fully propagated
    await Future.delayed(const Duration(milliseconds: 100));
    
  } catch (e) {
    print('❌ Configuration initialization failed: $e');
    print('🔄 Using fallback configuration...');
    
    // Fallback to default configuration
    ApiConstants.resetBaseUrl();
    print('📡 ApiConstants reset to fallback: ${ApiConstants.baseUrl}');
  }
}

class AgrinovaApp extends StatelessWidget {
  const AgrinovaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => ServiceLocator.get<AuthBloc>()..add(const AuthCheckRequested()),
      child: MaterialApp(
        title: AppConfig.appName,
        debugShowCheckedModeBanner: false,
        theme: AppTheme.lightTheme,
        darkTheme: AppTheme.darkTheme,
        themeMode: ThemeMode.system,
        home: const AuthWrapper(),
        onGenerateRoute: AppRoutes.generateRoute,
        builder: (context, child) {
          return MediaQuery(
            data: MediaQuery.of(context).copyWith(
              textScaler: const TextScaler.linear(1.0),
            ),
            child: child!,
          );
        },
      ),
    );
  }
}