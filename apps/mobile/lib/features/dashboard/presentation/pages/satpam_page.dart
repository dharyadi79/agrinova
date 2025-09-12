import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:logger/logger.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../../gate_check/presentation/pages/enhanced_satpam_dashboard.dart';
import '../../../../core/services/role_service.dart';
import '../../../../shared/widgets/logout_menu_widget.dart';

/// Enhanced Satpam Page - 100% Database-Driven
/// 
/// This page serves as a lightweight wrapper that immediately redirects
/// to the EnhancedSatpamDashboard which provides comprehensive database
/// integration and offline-first functionality.
/// 
/// Features:
/// - Direct routing to enhanced dashboard
/// - No legacy mock data usage
/// - Optimized loading performance
class SatpamPage extends StatelessWidget {
  static final Logger _logger = Logger();

  const SatpamPage({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, state) {
        if (state is AuthAuthenticated) {
          _logger.i('Loading Enhanced Satpam Dashboard (100% Database-Driven) for user: ${state.user.username}');
          
          // Return the enhanced dashboard with comprehensive database integration
          return const EnhancedSatpamDashboard();
        }

        return _buildLoadingScreen();
      },
    );
  }

  // Legacy method removed - all functionality moved to EnhancedSatpamDashboard
  // This ensures 100% database-driven operation without mock data fallbacks

  // Legacy welcome section removed - functionality moved to EnhancedSatpamDashboard

  // Legacy activity section removed - replaced with database-driven implementation

  // Legacy mock data methods removed - all data now comes from database services

  // Legacy truck item builder removed - EnhancedSatpamDashboard handles all vehicle data

  // Legacy gate logs removed - database-driven logs now used exclusively

  // All mock data methods removed to ensure 100% database-driven operation

  // Legacy navigation removed - EnhancedSatpamDashboard provides comprehensive navigation

  Widget _buildLoadingScreen() {
    return Scaffold(
      appBar: AppBar(title: Text('Dashboard Satpam')),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(),
            SizedBox(height: 16),
            Text('Memuat dashboard...'),
          ],
        ),
      ),
    );
  }

  // Legacy sync handler removed - EnhancedSatpamDashboard handles all sync operations

  // Legacy navigation methods removed - EnhancedSatpamDashboard provides comprehensive navigation

  // Legacy truck processing removed - EnhancedSatpamDashboard handles all vehicle operations

  // Legacy detail view removed - EnhancedSatpamDashboard provides comprehensive vehicle details

  // Legacy detail row builder removed - not needed in database-driven architecture

  // Legacy bottom navigation handler removed - EnhancedSatpamDashboard handles all navigation
}