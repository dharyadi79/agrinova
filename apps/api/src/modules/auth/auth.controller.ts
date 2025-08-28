import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Response,
  HttpCode,
  HttpStatus,
  Get,
  Patch,
  Delete,
  Param,
  Query,
  Headers,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
// import { ThrottlerGuard } from '@nestjs/throttler'; // Temporarily disabled

import { AuthService } from './auth.service';
import { TokenService } from './services/token.service';
import { DeviceService } from './services/device.service';
import { TwoFactorService } from './services/two-factor.service';
import { BiometricService } from './services/biometric.service';
import { OfflineAuthService } from './services/offline-auth.service';
import { CookieAuthService } from './services/cookie-auth.service';
import { MobileAuthService } from './services/mobile-auth.service';

import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { DeviceAuthGuard } from './guards/device-auth.guard';
import { CookieJwtGuard } from './guards/cookie-jwt.guard';
import { CSRFGuard } from './guards/csrf.guard';

import {
  LoginDto,
  RegisterDto,
  RefreshTokenDto,
  ChangePasswordDto,
  ResetPasswordDto,
  RequestPasswordResetDto,
  ForceChangePasswordDto,
  DeviceRegistrationDto,
  BiometricSetupDto,
  TwoFactorSetupDto,
  VerifyTwoFactorDto,
  OfflineLoginDto,
  OfflineSetupDto,
} from './dto';
import {
  MobileLoginDto,
  MobileTokenRefreshDto,
  DeviceRegistrationMobileDto,
  BiometricSetupMobileDto,
  OfflineTokenValidationDto,
} from './dto/mobile-auth.dto';
import { GetUser } from './decorators/get-user.decorator';
import { Public } from './decorators/public.decorator';
import { Roles } from './decorators/roles.decorator';
import { SkipCSRF } from './decorators/skip-csrf.decorator';
import { UserRole } from '../../types/user-roles.enum';
import { Request as ExpressRequest, Response as ExpressResponse } from 'express';

@ApiTags('Authentication')
@Controller('auth')
// @UseGuards(ThrottlerGuard) // Temporarily disabled
export class AuthController {
  constructor(
    private authService: AuthService,
    private tokenService: TokenService,
    private deviceService: DeviceService,
    private twoFactorService: TwoFactorService,
    private biometricService: BiometricService,
    private offlineAuthService: OfflineAuthService,
    private cookieAuthService: CookieAuthService,
    private mobileAuthService: MobileAuthService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LocalAuthGuard)
  @ApiOperation({ summary: 'User login with username/email and password' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 423, description: 'Account locked' })
  @ApiHeader({ name: 'x-device-id', description: 'Device identifier' })
  @ApiHeader({ name: 'x-platform', description: 'Platform type (WEB, MOBILE_ANDROID, MOBILE_IOS)' })
  async login(
    @Body() loginDto: LoginDto,
    @Request() req: any,
    @Headers('x-device-id') deviceId?: string,
    @Headers('x-platform') platform?: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.authService.login(req.user, {
      deviceId,
      platform,
      userAgent,
      ipAddress: req.ip,
    });
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register new user account' })
  @ApiResponse({ status: 201, description: 'User registered successfully' })
  @ApiResponse({ status: 400, description: 'Registration failed' })
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtRefreshGuard)
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  @ApiResponse({ status: 200, description: 'Token refreshed successfully' })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
  async refreshToken(
    @Body() refreshTokenDto: RefreshTokenDto,
    @Request() req: any,
  ) {
    return this.tokenService.refreshAccessToken(
      refreshTokenDto.refreshToken,
      req.user.id,
    );
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout user and invalidate session' })
  @ApiResponse({ status: 200, description: 'Logout successful' })
  async logout(
    @GetUser() user: any,
    @Headers('x-device-id') deviceId?: string,
  ) {
    return this.authService.logout(user.id, deviceId);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout from all devices' })
  @ApiResponse({ status: 200, description: 'Logged out from all devices' })
  async logoutAll(@GetUser() user: any) {
    return this.authService.logoutAll(user.id);
  }

  // Cookie-based Authentication Endpoints
  @Public()
  @Post('web/login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LocalAuthGuard)
  @SkipCSRF()
  @ApiOperation({ summary: 'Web login with httpOnly cookies' })
  @ApiResponse({ status: 200, description: 'Login successful with secure cookies' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 423, description: 'Account locked' })
  @ApiHeader({ name: 'x-device-id', description: 'Device identifier' })
  @ApiHeader({ name: 'x-platform', description: 'Platform type (WEB)' })
  async webLogin(
    @Body() loginDto: LoginDto,
    @Request() req: ExpressRequest,
    @Response() res: ExpressResponse,
    @Headers('x-device-id') deviceId?: string,
    @Headers('x-platform') platform?: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    // Get authenticated user from LocalAuthGuard
    const user = (req as any).user;
    
    // Create session
    const loginResult = await this.authService.login(user, {
      deviceId,
      platform: platform || 'WEB',
      userAgent,
      ipAddress: req.ip,
    });

    // Set secure cookies
    const cookieAuthResult = await this.cookieAuthService.setAuthCookies(
      res,
      user,
      loginResult.session.sessionId,
      { deviceId, platform, userAgent, ipAddress: req.ip },
    );

    return res.json({
      success: true,
      message: 'Login successful',
      csrfToken: cookieAuthResult.csrfToken,
      user: cookieAuthResult.user,
      expiresAt: cookieAuthResult.session.expiresAt,
    });
  }

  @Post('web/logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CookieJwtGuard, CSRFGuard)
  @ApiOperation({ summary: 'Web logout with cookie cleanup' })
  @ApiResponse({ status: 200, description: 'Logout successful' })
  @ApiHeader({ name: 'x-csrf-token', description: 'CSRF token' })
  async webLogout(
    @Request() req: ExpressRequest,
    @Response() res: ExpressResponse,
    @Headers('x-device-id') deviceId?: string,
  ) {
    const user = (req as any).user;
    const sessionId = (req as any).session?.sessionId;

    // Logout from auth service
    await this.authService.logout(user.sub || user.id, deviceId);

    // Clear cookies
    this.cookieAuthService.clearAuthCookies(res);

    return res.json({
      success: true,
      message: 'Logout successful',
    });
  }

  @Get('web/me')
  @UseGuards(CookieJwtGuard)
  @ApiOperation({ summary: 'Get current user profile (cookie-based)' })
  @ApiResponse({ status: 200, description: 'User profile retrieved' })
  async webGetProfile(@GetUser() user: any) {
    return this.authService.getUserProfile(user.sub || user.id);
  }

  @Post('web/refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CookieJwtGuard)
  @ApiOperation({ summary: 'Refresh session cookies' })
  @ApiResponse({ status: 200, description: 'Session refreshed successfully' })
  async webRefreshSession(
    @Request() req: ExpressRequest,
    @Response() res: ExpressResponse,
  ) {
    const refreshResult = await this.cookieAuthService.refreshSessionCookie(req, res);

    if (!refreshResult) {
      this.cookieAuthService.clearAuthCookies(res);
      throw new UnauthorizedException('Session refresh failed');
    }

    return res.json({
      success: true,
      message: 'Session refreshed',
      csrfToken: refreshResult.csrfToken,
      expiresAt: refreshResult.session.expiresAt,
    });
  }

  @Get('web/csrf-token')
  @UseGuards(CookieJwtGuard)
  @ApiOperation({ summary: 'Get new CSRF token' })
  @ApiResponse({ status: 200, description: 'CSRF token retrieved' })
  async getCSRFToken(
    @Request() req: ExpressRequest,
    @Response() res: ExpressResponse,
  ) {
    const refreshResult = await this.cookieAuthService.refreshSessionCookie(req, res);

    if (!refreshResult) {
      throw new UnauthorizedException('Failed to generate CSRF token');
    }

    return res.json({
      csrfToken: refreshResult.csrfToken,
    });
  }

  @Patch('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change user password' })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid current password' })
  async changePassword(
    @GetUser() user: any,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(
      user.id,
      changePasswordDto.currentPassword,
      changePasswordDto.newPassword,
    );
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  @ApiResponse({ status: 200, description: 'Password reset email sent' })
  async requestPasswordReset(
    @Body() requestPasswordResetDto: RequestPasswordResetDto,
  ) {
    return this.authService.requestPasswordReset(requestPasswordResetDto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password with token' })
  @ApiResponse({ status: 200, description: 'Password reset successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    return this.authService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.newPassword,
    );
  }

  @Public()
  @Post('force-change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Force change password for users who must change password' })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 400, description: 'Password change not required' })
  async forceChangePassword(@Body() forceChangePasswordDto: ForceChangePasswordDto) {
    return this.authService.forceChangePassword(
      forceChangePasswordDto.username,
      forceChangePasswordDto.currentPassword,
      forceChangePasswordDto.newPassword,
    );
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'User profile retrieved' })
  async getProfile(@GetUser() user: any) {
    return this.authService.getUserProfile(user.id);
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user active sessions' })
  @ApiResponse({ status: 200, description: 'Sessions retrieved' })
  async getSessions(@GetUser() user: any) {
    return this.authService.getUserSessions(user.id);
  }

  @Delete('sessions/:sessionId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Terminate specific session' })
  @ApiResponse({ status: 200, description: 'Session terminated' })
  async terminateSession(
    @GetUser() user: any,
    @Param('sessionId') sessionId: string,
  ) {
    return this.authService.terminateSession(user.id, sessionId);
  }

  // Device Management
  @Post('devices/register')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register new device' })
  @ApiResponse({ status: 201, description: 'Device registered successfully' })
  async registerDevice(
    @GetUser() user: any,
    @Body() deviceRegistrationDto: DeviceRegistrationDto,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.deviceService.registerDevice(user.id, {
      ...deviceRegistrationDto,
      userAgent,
    });
  }

  @Get('devices')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user devices' })
  @ApiResponse({ status: 200, description: 'Devices retrieved' })
  async getDevices(@GetUser() user: any) {
    return this.deviceService.getUserDevices(user.id);
  }

  @Patch('devices/:deviceId/authorize')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Authorize device (Admin/Manager only)' })
  @ApiResponse({ status: 200, description: 'Device authorized' })
  async authorizeDevice(
    @GetUser() user: any,
    @Param('deviceId') deviceId: string,
  ) {
    return this.deviceService.authorizeDevice(deviceId, user.id);
  }

  @Delete('devices/:deviceId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke device access' })
  @ApiResponse({ status: 200, description: 'Device revoked' })
  async revokeDevice(
    @GetUser() user: any,
    @Param('deviceId') deviceId: string,
  ) {
    return this.deviceService.revokeDevice(user.id, deviceId);
  }

  // Two-Factor Authentication
  @Post('2fa/setup')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Setup two-factor authentication' })
  @ApiResponse({ status: 200, description: '2FA setup initiated' })
  async setupTwoFactor(
    @GetUser() user: any,
    @Body() twoFactorSetupDto: TwoFactorSetupDto,
  ) {
    return this.twoFactorService.setupTwoFactor(user.id, twoFactorSetupDto);
  }

  @Post('2fa/verify')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify and enable two-factor authentication' })
  @ApiResponse({ status: 200, description: '2FA enabled successfully' })
  async verifyTwoFactor(
    @GetUser() user: any,
    @Body() verifyTwoFactorDto: VerifyTwoFactorDto,
  ) {
    return this.twoFactorService.verifyAndEnable(user.id, verifyTwoFactorDto);
  }

  @Delete('2fa')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disable two-factor authentication' })
  @ApiResponse({ status: 200, description: '2FA disabled' })
  async disableTwoFactor(
    @GetUser() user: any,
    @Body() verifyTwoFactorDto: VerifyTwoFactorDto,
  ) {
    return this.twoFactorService.disable(user.id, verifyTwoFactorDto);
  }

  // Biometric Authentication
  @Post('biometric/setup')
  @UseGuards(JwtAuthGuard, DeviceAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Setup biometric authentication for device' })
  @ApiResponse({ status: 200, description: 'Biometric setup successful' })
  async setupBiometric(
    @GetUser() user: any,
    @Body() biometricSetupDto: BiometricSetupDto,
    @Headers('x-device-id') deviceId: string,
  ) {
    if (!deviceId) {
      throw new BadRequestException('Device ID required for biometric setup');
    }
    return this.biometricService.setupBiometric(user.id, deviceId, biometricSetupDto);
  }

  @Delete('biometric/:deviceId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disable biometric authentication for device' })
  @ApiResponse({ status: 200, description: 'Biometric disabled' })
  async disableBiometric(
    @GetUser() user: any,
    @Param('deviceId') deviceId: string,
  ) {
    return this.biometricService.disableBiometric(user.id, deviceId);
  }

  // Offline Authentication
  @Post('offline/setup')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Setup offline authentication' })
  @ApiResponse({ status: 200, description: 'Offline authentication setup successful' })
  async setupOfflineAuth(
    @GetUser() user: any,
    @Body() offlineSetupDto: OfflineSetupDto,
  ) {
    return this.offlineAuthService.setupOfflineAuth(user.id, offlineSetupDto);
  }

  @Public()
  @Post('offline/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Offline login for mobile devices' })
  @ApiResponse({ status: 200, description: 'Offline login successful' })
  @ApiResponse({ status: 401, description: 'Invalid offline credentials' })
  async offlineLogin(
    @Body() offlineLoginDto: OfflineLoginDto,
    @Headers('x-device-id') deviceId?: string,
  ) {
    if (!deviceId) {
      throw new BadRequestException('Device ID required for offline login');
    }
    return this.offlineAuthService.offlineLogin(offlineLoginDto, deviceId);
  }

  @Post('offline/sync')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Sync offline authentication data' })
  @ApiResponse({ status: 200, description: 'Offline sync successful' })
  async syncOfflineAuth(@GetUser() user: any) {
    return this.offlineAuthService.syncOfflineAuth(user.id);
  }

  @Delete('offline')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disable offline authentication' })
  @ApiResponse({ status: 200, description: 'Offline authentication disabled' })
  async disableOfflineAuth(@GetUser() user: any) {
    return this.offlineAuthService.disableOfflineAuth(user.id);
  }

  // Mobile Authentication
  @Post('mobile/login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mobile login with device binding' })
  @ApiResponse({ status: 200, description: 'Mobile login successful' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async mobileLogin(
    @Body() mobileLoginDto: MobileLoginDto,
    @Request() req: any
  ) {
    const user = await this.authService.validateUser(
      mobileLoginDto.username,
      mobileLoginDto.password
    );
    
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.mobileAuthService.mobileLogin(user, {
      deviceId: mobileLoginDto.deviceId,
      deviceFingerprint: mobileLoginDto.deviceFingerprint,
      biometricHash: mobileLoginDto.biometricHash,
      rememberDevice: mobileLoginDto.rememberDevice,
      platform: req.headers['x-platform'],
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip || req.connection.remoteAddress,
    });
  }

  @Post('mobile/refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh mobile tokens with device validation' })
  @ApiResponse({ status: 200, description: 'Tokens refreshed successfully' })
  @ApiResponse({ status: 401, description: 'Invalid refresh token or device' })
  async refreshMobileTokens(
    @Body() refreshDto: MobileTokenRefreshDto,
  ) {
    return this.mobileAuthService.refreshMobileTokens(
      refreshDto.refreshToken,
      refreshDto.deviceId,
      refreshDto.fingerprint,
    );
  }

  @Post('mobile/device/register')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register mobile device for user' })
  @ApiResponse({ status: 201, description: 'Device registered successfully' })
  async registerMobileDevice(
    @GetUser() user: any,
    @Body() deviceDto: DeviceRegistrationMobileDto,
  ) {
    return this.mobileAuthService.registerOrUpdateDevice(user.id, {
      deviceId: deviceDto.deviceId,
      fingerprint: deviceDto.fingerprint,
      platform: deviceDto.platform,
      osVersion: deviceDto.osVersion,
      appVersion: deviceDto.appVersion,
      buildNumber: deviceDto.buildNumber,
      model: deviceDto.model,
      brand: deviceDto.brand,
      deviceName: deviceDto.deviceName || `${deviceDto.brand} ${deviceDto.model}`,
    });
  }

  @Post('mobile/offline/validate')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate offline token for mobile use' })
  @ApiResponse({ status: 200, description: 'Offline token validated' })
  @ApiResponse({ status: 401, description: 'Invalid offline token' })
  async validateOfflineToken(
    @Body() validationDto: OfflineTokenValidationDto,
  ) {
    const result = await this.mobileAuthService.validateOfflineToken(
      validationDto.offlineToken,
      validationDto.deviceId,
      validationDto.fingerprint,
    );
    
    if (!result.valid) {
      throw new UnauthorizedException(result.reason);
    }
    
    return { valid: true, payload: result.payload };
  }

  @Delete('mobile/device/:deviceId/revoke')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke mobile device access' })
  @ApiResponse({ status: 200, description: 'Device access revoked' })
  async revokeMobileDevice(
    @GetUser() user: any,
    @Param('deviceId') deviceId: string,
  ) {
    await this.mobileAuthService.revokeDevice(user.id, deviceId);
    return { message: 'Device access revoked successfully' };
  }

  @Patch('mobile/device/:deviceId/trust')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Trust mobile device to reduce security checks' })
  @ApiResponse({ status: 200, description: 'Device trusted successfully' })
  async trustMobileDevice(
    @GetUser() user: any,
    @Param('deviceId') deviceId: string,
  ) {
    await this.mobileAuthService.trustDevice(user.id, deviceId);
    return { message: 'Device trusted successfully' };
  }

  // Security
  @Get('security/events')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user security events' })
  @ApiResponse({ status: 200, description: 'Security events retrieved' })
  async getSecurityEvents(
    @GetUser() user: any,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.authService.getSecurityEvents(user.id, { page, limit });
  }

  @Get('security/login-attempts')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user login attempts' })
  @ApiResponse({ status: 200, description: 'Login attempts retrieved' })
  async getLoginAttempts(
    @GetUser() user: any,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.authService.getLoginAttempts(user.id, { page, limit });
  }
}