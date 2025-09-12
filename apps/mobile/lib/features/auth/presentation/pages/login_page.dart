import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../blocs/auth_bloc.dart';
import '../blocs/biometric_auth_bloc.dart';
import '../../../../core/constants/api_constants.dart';
import '../../../../core/services/connectivity_service.dart';
import '../../../../core/services/jwt_storage_service.dart';
import '../../../../core/di/dependency_injection.dart';
import '../../../../core/utils/auth_debug_helper.dart';
import '../../../../core/utils/auth_test_helper.dart';
import 'biometric_settings_page.dart';
import '../../../settings/pages/network_settings_page.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({Key? key}) : super(key: key);

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _usernameController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _obscurePassword = true;
  bool _rememberDevice = false;
  bool _isOnline = true;
  bool _hasOfflineAuth = false;
  bool _biometricAvailable = false;
  bool _biometricEnabled = false;
  
  late final ConnectivityService _connectivityService;
  late final JWTStorageService _jwtStorageService;
  late final BiometricAuthBloc _biometricAuthBloc;

  @override
  void initState() {
    super.initState();
    _connectivityService = locate<ConnectivityService>();
    _jwtStorageService = locate<JWTStorageService>();
    _biometricAuthBloc = locate<BiometricAuthBloc>();
    _initializeLoginState();
  }

  @override
  void dispose() {
    _usernameController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _initializeLoginState() async {
    try {
      // Print debug info in development mode
      if (ApiConstants.isDebugMode) {
        AuthDebugHelper.printSystemInfo();
      }
      
      // Initialize connectivity service first
      await _connectivityService.initialize();
      
      // Check connectivity status - wait a moment for initialization
      await Future.delayed(const Duration(milliseconds: 100));
      _isOnline = _connectivityService.isOnline;
      
      // Check if offline authentication is available
      _hasOfflineAuth = await _jwtStorageService.hasValidOfflineAuth();
      
      // Check biometric status using the new BiometricAuthBloc
      _biometricAuthBloc.add(const BiometricStatusRequested());
      
      // Load last used username if available
      final userInfo = await _jwtStorageService.getUserInfo();
      if (userInfo != null && mounted) {
        _usernameController.text = userInfo.username;
      }
      
      // Listen to connectivity changes
      _connectivityService.networkStatusStream.listen((status) {
        AuthDebugHelper.printNetworkStatus(status);
        final isConnected = status == NetworkStatus.online;
        if (mounted) {
          setState(() {
            _isOnline = isConnected;
          });
        }
      });
      
      if (mounted) {
        setState(() {});
      }
    } catch (e) {
      print('Error initializing login state: $e');
      AuthDebugHelper.printAuthError(e);
      // Set safe defaults on error
      if (mounted) {
        setState(() {
          _isOnline = false;
          _hasOfflineAuth = false;
        });
      }
    }
  }

  void _login() async {
    if (_formKey.currentState!.validate()) {
      if (_isOnline) {
        // Online login
        context.read<AuthBloc>().add(AuthLoginRequested(
          username: _usernameController.text.trim(),
          password: _passwordController.text,
          rememberDevice: _rememberDevice,
        ));
      } else {
        // Offline login
        if (_hasOfflineAuth) {
          context.read<AuthBloc>().add(AuthOfflineLoginRequested(
            username: _usernameController.text.trim(),
            password: _passwordController.text,
          ));
        } else {
          // Debug offline authentication status
          await _jwtStorageService.debugOfflineAuthStatus();
          
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('No offline authentication available, please connect to internet'),
              backgroundColor: Colors.orange,
            ),
          );
        }
      }
    }
  }

  void _loginWithBiometric() {
    if (_biometricAvailable && _biometricEnabled) {
      _biometricAuthBloc.add(const BiometricAuthenticationRequested(
        reason: 'Gunakan biometrik untuk masuk ke Agrinova',
        allowFallback: true,
      ));
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Biometric authentication is not available or enabled'),
          backgroundColor: Colors.orange,
        ),
      );
    }
  }

  void _openBiometricSettings() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (context) => BlocProvider.value(
          value: _biometricAuthBloc,
          child: const BiometricSettingsPage(),
        ),
      ),
    ).then((_) {
      // Refresh biometric status when returning from settings
      _biometricAuthBloc.add(const BiometricStatusRequested());
    });
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.of(context).size;
    final theme = Theme.of(context);
    
    return Scaffold(
      floatingActionButton: FloatingActionButton(
        mini: true,
        onPressed: () {
          Navigator.of(context).push(
            MaterialPageRoute(
              builder: (context) => const NetworkSettingsPage(),
            ),
          );
        },
        backgroundColor: Colors.green[600],
        child: const Icon(
          Icons.settings_ethernet,
          color: Colors.white,
        ),
      ),
      body: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              theme.colorScheme.primary.withValues(alpha: 0.08),
              theme.colorScheme.surface,
              theme.colorScheme.secondary.withValues(alpha: 0.03),
            ],
          ),
        ),
        child: SafeArea(
          child: MultiBlocProvider(
            providers: [
              BlocProvider.value(value: context.read<AuthBloc>()),
              BlocProvider.value(value: _biometricAuthBloc),
            ],
            child: MultiBlocListener(
              listeners: [
                BlocListener<AuthBloc, AuthState>(
                  listener: (context, state) {
                    if (state is AuthError) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Row(
                            children: [
                              const Icon(Icons.error_outline, color: Colors.white),
                              const SizedBox(width: 12),
                              Expanded(child: Text(state.message)),
                            ],
                          ),
                          backgroundColor: Colors.red,
                          behavior: SnackBarBehavior.floating,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      );
                    }
                  },
                ),
                BlocListener<BiometricAuthBloc, BiometricAuthState>(
                  listener: (context, state) {
                    if (state is BiometricStatusLoaded) {
                      setState(() {
                        _biometricAvailable = state.capabilities.isFullySupported;
                        _biometricEnabled = state.isEnabled;
                      });
                    } else if (state is BiometricAuthSuccess) {
                      // Trigger auto-login after successful biometric auth
                      context.read<AuthBloc>().add(const AuthBiometricRequested());
                    }
                  },
                ),
              ],
              child: BlocBuilder<AuthBloc, AuthState>(
                builder: (context, state) {
              return SingleChildScrollView(
                padding: EdgeInsets.symmetric(
                  horizontal: size.width * 0.08,
                  vertical: 24,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SizedBox(height: size.height * 0.08),
                    
                    // Enhanced App Branding Section
                    _buildBrandingSection(context, theme),
                    
                    SizedBox(height: size.height * 0.06),
                    
                    // Modern Login Card
                    _buildLoginCard(context, theme, state, size),
                    
                    const SizedBox(height: 32),
                    
                    // App Version
                    Center(
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                        decoration: BoxDecoration(
                          color: theme.colorScheme.surface.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          'Version ${ApiConstants.appVersion}',
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: theme.colorScheme.onSurface.withValues(alpha: 0.6),
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// Professional branding section with logo and tagline
  Widget _buildBrandingSection(BuildContext context, ThemeData theme) {
    return Column(
      children: [
        // App Logo Container
        Container(
          width: 120,
          height: 120,
          decoration: BoxDecoration(
            color: theme.colorScheme.primary,
            borderRadius: BorderRadius.circular(28),
            boxShadow: [
              BoxShadow(
                color: theme.colorScheme.primary.withValues(alpha: 0.3),
                blurRadius: 20,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: Icon(
            Icons.eco_rounded,
            size: 60,
            color: theme.colorScheme.onPrimary,
          ),
        ),
        
        const SizedBox(height: 24),
        
        // App Name
        Text(
          'Agrinova',
          style: theme.textTheme.headlineLarge?.copyWith(
            fontWeight: FontWeight.bold,
            color: theme.colorScheme.onSurface,
            letterSpacing: -0.5,
          ),
        ),
        
        const SizedBox(height: 8),
        
        // Tagline
        Text(
          'Palm Oil Management System',
          style: theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.onSurface.withValues(alpha: 0.7),
            fontWeight: FontWeight.w500,
          ),
        ),
        
        const SizedBox(height: 16),
        
        // Connection Status Indicator
        _buildConnectionStatus(theme),
      ],
    );
  }

  /// Connection status indicator with modern design
  Widget _buildConnectionStatus(ThemeData theme) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: _isOnline 
            ? Colors.green.withValues(alpha: 0.1)
            : Colors.orange.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: _isOnline 
              ? Colors.green.withValues(alpha: 0.3)
              : Colors.orange.withValues(alpha: 0.3),
          width: 1,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(
              color: _isOnline ? Colors.green : Colors.orange,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 8),
          Text(
            _isOnline ? 'Online' : 'Offline Mode',
            style: theme.textTheme.bodySmall?.copyWith(
              color: _isOnline ? Colors.green.shade700 : Colors.orange.shade700,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  /// Modern login card with professional styling
  Widget _buildLoginCard(BuildContext context, ThemeData theme, AuthState state, Size size) {
    final isLoading = state is AuthLoading;
    
    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: theme.colorScheme.shadow.withValues(alpha: 0.08),
            blurRadius: 32,
            offset: const Offset(0, 16),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Login Header
              Text(
                'Welcome Back',
                style: theme.textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: theme.colorScheme.onSurface,
                ),
                textAlign: TextAlign.center,
              ),
              
              const SizedBox(height: 8),
              
              Text(
                'Sign in to your account',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurface.withValues(alpha: 0.7),
                ),
                textAlign: TextAlign.center,
              ),
              
              const SizedBox(height: 32),
              
              // Username Field
              _buildUsernameField(theme),
              
              const SizedBox(height: 20),
              
              // Password Field
              _buildPasswordField(theme),
              
              const SizedBox(height: 16),
              
              // Remember Device & Forgot Password
              Row(
                children: [
                  Expanded(
                    child: _buildRememberDeviceCheckbox(theme),
                  ),
                  if (_hasOfflineAuth && !_isOnline)
                    TextButton(
                      onPressed: () {
                        // TODO: Implement offline help
                      },
                      child: Text(
                        'Need Help?',
                        style: TextStyle(
                          color: theme.colorScheme.primary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                ],
              ),
              
              const SizedBox(height: 32),
              
              // Login Button
              _buildLoginButton(theme, isLoading),
              
              // Biometric Login Option
              if (_biometricAvailable && _biometricEnabled) ...[
                const SizedBox(height: 24),
                _buildBiometricLoginOption(theme, isLoading),
              ],
              
              // Offline Authentication Info
              if (!_isOnline && _hasOfflineAuth) ...[
                const SizedBox(height: 24),
                _buildOfflineAuthInfo(theme),
              ],
              
              // Debug Section for Development
              if (ApiConstants.isDebugMode) ...[
                const SizedBox(height: 24),
                _buildDebugSection(theme),
              ],
            ],
          ),
        ),
      ),
    );
  }

  /// Professional username input field
  Widget _buildUsernameField(ThemeData theme) {
    return TextFormField(
      controller: _usernameController,
      keyboardType: TextInputType.text,
      textInputAction: TextInputAction.next,
      decoration: InputDecoration(
        labelText: 'Username',
        hintText: 'Enter your username',
        prefixIcon: Icon(
          Icons.person_outline_rounded,
          color: theme.colorScheme.onSurface.withValues(alpha: 0.6),
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(
            color: theme.colorScheme.outline.withValues(alpha: 0.2),
          ),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(
            color: theme.colorScheme.outline.withValues(alpha: 0.2),
          ),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(
            color: theme.colorScheme.primary,
            width: 2,
          ),
        ),
        filled: true,
        fillColor: theme.colorScheme.surface,
      ),
      validator: (value) {
        if (value == null || value.trim().isEmpty) {
          return 'Username is required';
        }
        if (value.trim().length < 3) {
          return 'Username must be at least 3 characters';
        }
        return null;
      },
    );
  }

  /// Professional password input field
  Widget _buildPasswordField(ThemeData theme) {
    return TextFormField(
      controller: _passwordController,
      obscureText: _obscurePassword,
      textInputAction: TextInputAction.done,
      onFieldSubmitted: (_) => _login(),
      decoration: InputDecoration(
        labelText: 'Password',
        hintText: 'Enter your password',
        prefixIcon: Icon(
          Icons.lock_outline_rounded,
          color: theme.colorScheme.onSurface.withValues(alpha: 0.6),
        ),
        suffixIcon: IconButton(
          icon: Icon(
            _obscurePassword 
                ? Icons.visibility_outlined 
                : Icons.visibility_off_outlined,
            color: theme.colorScheme.onSurface.withValues(alpha: 0.6),
          ),
          onPressed: () {
            setState(() {
              _obscurePassword = !_obscurePassword;
            });
          },
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(
            color: theme.colorScheme.outline.withValues(alpha: 0.2),
          ),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(
            color: theme.colorScheme.outline.withValues(alpha: 0.2),
          ),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(
            color: theme.colorScheme.primary,
            width: 2,
          ),
        ),
        filled: true,
        fillColor: theme.colorScheme.surface,
      ),
      validator: (value) {
        if (value == null || value.isEmpty) {
          return 'Password is required';
        }
        if (value.length < 6) {
          return 'Password must be at least 6 characters';
        }
        return null;
      },
    );
  }

  /// Remember device checkbox with professional styling
  Widget _buildRememberDeviceCheckbox(ThemeData theme) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox(
          width: 20,
          height: 20,
          child: Checkbox(
            value: _rememberDevice,
            onChanged: (value) {
              setState(() {
                _rememberDevice = value ?? false;
              });
            },
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(4),
            ),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            'Trust this device',
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurface.withValues(alpha: 0.7),
            ),
          ),
        ),
      ],
    );
  }

  /// Professional login button with loading state
  Widget _buildLoginButton(ThemeData theme, bool isLoading) {
    return ElevatedButton(
      onPressed: isLoading ? null : _login,
      style: ElevatedButton.styleFrom(
        backgroundColor: theme.colorScheme.primary,
        foregroundColor: theme.colorScheme.onPrimary,
        padding: const EdgeInsets.symmetric(vertical: 16),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        elevation: 0,
      ),
      child: isLoading
          ? SizedBox(
              height: 20,
              width: 20,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                valueColor: AlwaysStoppedAnimation<Color>(
                  theme.colorScheme.onPrimary,
                ),
              ),
            )
          : Text(
              _isOnline ? 'Sign In' : 'Sign In Offline',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
                color: theme.colorScheme.onPrimary,
              ),
            ),
    );
  }

  /// Biometric login option with modern design
  Widget _buildBiometricLoginOption(ThemeData theme, bool isLoading) {
    return Column(
      children: [
        Row(
          children: [
            Expanded(
              child: Divider(
                color: theme.colorScheme.outline.withValues(alpha: 0.3),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Text(
                'OR',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.colorScheme.onSurface.withValues(alpha: 0.6),
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
            Expanded(
              child: Divider(
                color: theme.colorScheme.outline.withValues(alpha: 0.3),
              ),
            ),
          ],
        ),
        
        const SizedBox(height: 24),
        
        // Enhanced Biometric Login Section
        BlocBuilder<BiometricAuthBloc, BiometricAuthState>(
          builder: (context, biometricState) {
            return Column(
              children: [
                Container(
                  width: 80,
                  height: 80,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      colors: _biometricAvailable && _biometricEnabled
                        ? [theme.colorScheme.primary, theme.colorScheme.primary.withValues(alpha: 0.8)]
                        : [Colors.grey, Colors.grey.withValues(alpha: 0.8)],
                    ),
                    boxShadow: _biometricAvailable && _biometricEnabled
                      ? [
                          BoxShadow(
                            color: theme.colorScheme.primary.withValues(alpha: 0.3),
                            blurRadius: 20,
                            offset: const Offset(0, 8),
                          ),
                        ]
                      : null,
                  ),
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      borderRadius: BorderRadius.circular(40),
                      onTap: (!isLoading && _biometricAvailable && _biometricEnabled) 
                        ? _loginWithBiometric 
                        : null,
                      child: biometricState is BiometricAuthLoading
                        ? const Center(
                            child: SizedBox(
                              width: 24,
                              height: 24,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            ),
                          )
                        : const Icon(
                            Icons.fingerprint,
                            size: 40,
                            color: Colors.white,
                          ),
                    ),
                  ),
                ),
                
                const SizedBox(height: 12),
                
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      _biometricAvailable && _biometricEnabled
                        ? 'Touch for biometric login'
                        : 'Biometric not available',
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: theme.colorScheme.onSurface.withValues(alpha: 0.6),
                      ),
                    ),
                    if (_biometricAvailable) ...[
                      const SizedBox(width: 8),
                      IconButton(
                        onPressed: _openBiometricSettings,
                        icon: const Icon(Icons.settings, size: 16),
                        tooltip: 'Biometric Settings',
                      ),
                    ],
                  ],
                ),
            
                // Device capability info
                if (_biometricAvailable && !_biometricEnabled) ...[
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Colors.amber[50],
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: Colors.amber[300]!),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.info_outline, 
                          color: Colors.amber[600], 
                          size: 16,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Biometric login is available but not enabled. Enable it in settings after login.',
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: Colors.amber[800],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                
                if (!_biometricAvailable) ...[
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Colors.grey[100],
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: Colors.grey[300]!),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.fingerprint_outlined, 
                          color: Colors.grey[600], 
                          size: 16,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Biometric authentication is not available on this device.',
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: Colors.grey[600],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            );
          }
        ),
      ],
    );
  }

  /// Offline authentication information
  Widget _buildOfflineAuthInfo(ThemeData theme) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: theme.colorScheme.primaryContainer.withValues(alpha: 0.3),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: theme.colorScheme.primary.withValues(alpha: 0.3),
          width: 1,
        ),
      ),
      child: Row(
        children: [
          Icon(
            Icons.offline_bolt_rounded,
            color: theme.colorScheme.primary,
            size: 20,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              'Offline authentication available. Your data will sync when connected.',
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurface.withValues(alpha: 0.8),
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Debug section for development mode
  Widget _buildDebugSection(ThemeData theme) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.orange.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: Colors.orange.withValues(alpha: 0.3),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Icon(
                Icons.bug_report,
                color: Colors.orange,
                size: 20,
              ),
              const SizedBox(width: 8),
              Text(
                'Debug Mode',
                style: theme.textTheme.titleSmall?.copyWith(
                  color: Colors.orange.shade700,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () async {
                    final username = _usernameController.text.trim();
                    final password = _passwordController.text;
                    
                    // Run full diagnostic
                    await AuthDebugHelper.runFullDiagnostic(
                      username: username.isEmpty ? 'mandor1' : username,
                      password: password.isEmpty ? 'password123' : password,
                    );
                    
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Debug information printed to console'),
                          backgroundColor: Colors.orange,
                        ),
                      );
                    }
                  },
                  style: OutlinedButton.styleFrom(
                    side: BorderSide(color: Colors.orange.withValues(alpha: 0.5)),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  icon: const Icon(Icons.search, color: Colors.orange),
                  label: Text(
                    'Diagnostic',
                    style: TextStyle(color: Colors.orange.shade700),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () async {
                    final username = _usernameController.text.trim();
                    final password = _passwordController.text;
                    
                    // Run comprehensive auth test
                    await AuthTestHelper.testCompleteAuthFlow(
                      username: username.isEmpty ? 'mandor1' : username,
                      password: password.isEmpty ? 'password123' : password,
                    );
                    
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Auth test completed - check console'),
                          backgroundColor: Colors.blue,
                        ),
                      );
                    }
                  },
                  style: OutlinedButton.styleFrom(
                    side: BorderSide(color: Colors.blue.withValues(alpha: 0.5)),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  icon: const Icon(Icons.bug_report, color: Colors.blue),
                  label: Text(
                    'Test Auth',
                    style: TextStyle(color: Colors.blue.shade700),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'API: ${ApiConstants.baseUrl}\nPlatform: ${ApiConstants.androidPlatform}',
            style: theme.textTheme.bodySmall?.copyWith(
              color: Colors.orange.shade600,
              fontFamily: 'monospace',
            ),
          ),
        ],
      ),
    );
  }

}