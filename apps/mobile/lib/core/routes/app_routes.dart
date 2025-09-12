import 'package:flutter/material.dart';

import '../../features/auth/presentation/pages/login_page.dart';
import '../../features/auth/presentation/pages/auth_wrapper.dart';
import '../../features/dashboard/presentation/pages/dashboard_page.dart';
import '../../features/dashboard/presentation/pages/mandor_page.dart';
import '../../features/dashboard/presentation/pages/asisten_page.dart';
import '../../features/dashboard/presentation/pages/manager_page.dart';
import '../../features/dashboard/presentation/pages/area_manager_page.dart';
import '../../features/dashboard/presentation/pages/satpam_page.dart';
import '../../features/dashboard/presentation/pages/company_admin_page.dart';
import '../../features/dashboard/presentation/pages/super_admin_page.dart';
import '../../features/gate_check/presentation/pages/guest_registration_page.dart';
import '../../features/gate_check/presentation/pages/gate_check_history_page.dart';
import '../../features/settings/pages/settings_page.dart';
import '../../features/settings/pages/network_settings_page.dart';

class AppRoutes {
  static const String initial = '/';
  static const String login = '/login';
  static const String dashboard = '/dashboard';
  static const String mandor = '/mandor';
  static const String asisten = '/asisten';
  static const String manager = '/manager';
  static const String areaManager = '/area-manager';
  static const String satpam = '/satpam';
  static const String companyAdmin = '/company-admin';
  static const String superAdmin = '/super-admin';
  static const String profile = '/profile';
  static const String settings = '/settings';
  static const String guestRegistration = '/guest-registration';
  static const String gateCheckHistory = '/gate-check-history';

  static Route<dynamic> generateRoute(RouteSettings routeSettings) {
    switch (routeSettings.name) {
      case initial:
        return MaterialPageRoute(
          builder: (context) => AuthWrapper(),
        );

      case login:
        return MaterialPageRoute(
          builder: (context) => LoginPage(),
        );

      case dashboard:
        return MaterialPageRoute(
          builder: (context) => DashboardPage(),
        );

      case mandor:
        return MaterialPageRoute(
          builder: (context) => MandorPage(),
        );

      case asisten:
        return MaterialPageRoute(
          builder: (context) => AsistenPage(),
        );

      case manager:
        return MaterialPageRoute(
          builder: (context) => ManagerPage(),
        );

      case areaManager:
        return MaterialPageRoute(
          builder: (context) => AreaManagerPage(),
        );

      case satpam:
        return MaterialPageRoute(
          builder: (context) => SatpamPage(),
        );

      case companyAdmin:
        return MaterialPageRoute(
          builder: (context) => CompanyAdminPage(),
        );

      case superAdmin:
        return MaterialPageRoute(
          builder: (context) => SuperAdminPage(),
        );

      case guestRegistration:
        return MaterialPageRoute(
          builder: (context) => GuestRegistrationPage(),
        );

      case gateCheckHistory:
        return MaterialPageRoute(
          builder: (context) => GateCheckHistoryPage(),
        );

      case settings:
        return MaterialPageRoute(
          builder: (context) => const SettingsPage(),
        );

      case '/network-settings':
        return MaterialPageRoute(
          builder: (context) => const NetworkSettingsPage(),
        );

      default:
        return MaterialPageRoute(
          builder: (context) => Scaffold(
            appBar: AppBar(
              title: Text('Page Not Found'),
            ),
            body: Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    Icons.error_outline,
                    size: 64,
                    color: Colors.grey,
                  ),
                  SizedBox(height: 16),
                  Text(
                    'Page not found: ${routeSettings.name}',
                    style: TextStyle(
                      fontSize: 18,
                      color: Colors.grey[600],
                    ),
                  ),
                  SizedBox(height: 24),
                  ElevatedButton(
                    onPressed: () => Navigator.pushReplacementNamed(context, initial),
                    child: Text('Go to Home'),
                  ),
                ],
              ),
            ),
          ),
        );
    }
  }

  // Helper method to navigate based on user role
  static String getDashboardRoute(String userRole) {
    switch (userRole.toUpperCase()) {
      case 'MANDOR':
        return mandor;
      case 'ASISTEN':
        return asisten;
      case 'MANAGER':
        return manager;
      case 'AREA_MANAGER':
        return areaManager;
      case 'SATPAM':
        return satpam;
      case 'COMPANY_ADMIN':
        return companyAdmin;
      case 'SUPER_ADMIN':
        return superAdmin;
      default:
        return dashboard;
    }
  }

  // Navigation helper methods
  static void navigateToLogin(BuildContext context) {
    Navigator.pushNamedAndRemoveUntil(
      context,
      login,
      (route) => false,
    );
  }

  static void navigateToDashboard(BuildContext context, String userRole) {
    final route = getDashboardRoute(userRole);
    Navigator.pushNamedAndRemoveUntil(
      context,
      route,
      (route) => false,
    );
  }

  static void navigateToPage(BuildContext context, String routeName) {
    Navigator.pushNamed(context, routeName);
  }

  static void navigateAndReplace(BuildContext context, String routeName) {
    Navigator.pushReplacementNamed(context, routeName);
  }
  
  // Role-specific navigation helpers
  static void navigateToMandorDashboard(BuildContext context) {
    navigateAndReplace(context, mandor);
  }
  
  static void navigateToAsistenDashboard(BuildContext context) {
    navigateAndReplace(context, asisten);
  }
  
  static void navigateToManagerDashboard(BuildContext context) {
    navigateAndReplace(context, manager);
  }
  
  static void navigateToAreaManagerDashboard(BuildContext context) {
    navigateAndReplace(context, areaManager);
  }
  
  static void navigateToSatpamDashboard(BuildContext context) {
    navigateAndReplace(context, satpam);
  }
  
  static void navigateToCompanyAdminDashboard(BuildContext context) {
    navigateAndReplace(context, companyAdmin);
  }
  
  static void navigateToSuperAdminDashboard(BuildContext context) {
    navigateAndReplace(context, superAdmin);
  }

  // Gate check navigation helpers
  static void navigateToGuestRegistration(BuildContext context) {
    navigateToPage(context, guestRegistration);
  }

  static void navigateToGateCheckHistory(BuildContext context) {
    navigateToPage(context, gateCheckHistory);
  }
  
  // Check if route exists
  static bool routeExists(String routeName) {
    const validRoutes = [
      initial,
      login,
      dashboard,
      mandor,
      asisten,
      manager,
      areaManager,
      satpam,
      companyAdmin,
      superAdmin,
      profile,
      settings,
      guestRegistration,
      gateCheckHistory,
    ];
    return validRoutes.contains(routeName);
  }
  
  // Get all available dashboard routes
  static List<String> getAllDashboardRoutes() {
    return [
      mandor,
      asisten,
      manager,
      areaManager,
      satpam,
      companyAdmin,
      superAdmin,
    ];
  }
  
  // Get route name from role
  static String getRouteFromRole(String role) {
    return getDashboardRoute(role);
  }
  
  // Get role from route name
  static String? getRoleFromRoute(String routeName) {
    switch (routeName) {
      case mandor:
        return 'MANDOR';
      case asisten:
        return 'ASISTEN';
      case manager:
        return 'MANAGER';
      case areaManager:
        return 'AREA_MANAGER';
      case satpam:
        return 'SATPAM';
      case companyAdmin:
        return 'COMPANY_ADMIN';
      case superAdmin:
        return 'SUPER_ADMIN';
      default:
        return null;
    }
  }
}