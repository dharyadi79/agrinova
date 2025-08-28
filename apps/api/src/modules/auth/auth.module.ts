import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
// import { ThrottlerModule } from '@nestjs/throttler'; // Temporarily disabled


import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { TokenService } from './services/token.service';
import { PasswordService } from './services/password.service';
import { SessionService } from './services/session.service';
import { DeviceService } from './services/device.service';
import { TwoFactorService } from './services/two-factor.service';
import { BiometricService } from './services/biometric.service';
import { OfflineAuthService } from './services/offline-auth.service';
import { SecurityEventService } from './services/security-event.service';
import { CookieAuthService } from './services/cookie-auth.service';
import { CSRFService } from './services/csrf.service';
import { MobileAuthService } from './services/mobile-auth.service';

import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtRefreshStrategy } from './strategies/jwt-refresh.strategy';
import { LocalStrategy } from './strategies/local.strategy';

import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { DeviceAuthGuard } from './guards/device-auth.guard';
import { OfflineAuthGuard } from './guards/offline-auth.guard';
import { CookieJwtGuard } from './guards/cookie-jwt.guard';
import { CSRFGuard } from './guards/csrf.guard';

@Module({
  imports: [
    // ThrottlerModule disabled temporarily
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        const secret = configService.get<string>('jwt.secret');
        const expiresIn = configService.get<string>('jwt.expiresIn', '15m');
        
        if (!secret) {
          throw new Error('JWT_SECRET environment variable is required but not provided. Please check your .env file.');
        }
        
        return {
          secret,
          signOptions: {
            expiresIn,
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    // Services
    AuthService,
    TokenService,
    PasswordService,
    SessionService,
    DeviceService,
    TwoFactorService,
    BiometricService,
    OfflineAuthService,
    SecurityEventService,
    CookieAuthService,
    CSRFService,
    MobileAuthService,

    // Strategies
    LocalStrategy,
    JwtStrategy,
    JwtRefreshStrategy,

    // Guards
    JwtAuthGuard,
    JwtRefreshGuard,
    LocalAuthGuard,
    RolesGuard,
    DeviceAuthGuard,
    OfflineAuthGuard,
    CookieJwtGuard,
    CSRFGuard,
  ],
  exports: [
    AuthService,
    TokenService,
    PasswordService,
    SessionService,
    DeviceService,
    TwoFactorService,
    BiometricService,
    OfflineAuthService,
    SecurityEventService,
    CookieAuthService,
    CSRFService,
    MobileAuthService,
    JwtAuthGuard,
    RolesGuard,
    DeviceAuthGuard,
    OfflineAuthGuard,
    CookieJwtGuard,
    CSRFGuard,
  ],
})
export class AuthModule {}