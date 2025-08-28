import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response, Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { SessionService } from './session.service';
import { CSRFService } from './csrf.service';
import { CookieAuthResponse, CookieOptions } from '../interfaces/cookie-auth.interface';
import { TokenPayload } from './token.service';

@Injectable()
export class CookieAuthService {
  private readonly logger = new Logger(CookieAuthService.name);

  constructor(
    private configService: ConfigService,
    private jwtService: JwtService,
    private sessionService: SessionService,
    private csrfService: CSRFService,
  ) {}

  private getCookieOptions(): CookieOptions {
    const isProduction = this.configService.get('NODE_ENV') === 'production';
    const domain = this.configService.get('COOKIE_DOMAIN');
    
    return {
      httpOnly: true,
      secure: isProduction, // Only secure in production
      sameSite: isProduction ? 'strict' : 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      domain: isProduction ? domain : undefined,
      path: '/',
    };
  }

  async setAuthCookies(
    response: Response,
    user: any,
    sessionId: string,
    deviceInfo: any,
  ): Promise<CookieAuthResponse> {
    try {
      const cookieOptions = this.getCookieOptions();

      // Create session token payload
      const tokenPayload: TokenPayload = {
        sub: user.id,
        username: user.username,
        role: user.role,
        companyId: user.companyId,
        sessionId,
      };

      // Generate session token (similar to JWT but for cookies)
      const sessionToken = await this.jwtService.signAsync(tokenPayload, {
        secret: this.configService.get('jwt.secret'),
        expiresIn: '24h',
      });

      // Generate CSRF token
      const csrfToken = this.csrfService.generateCSRFToken(sessionId, user.id);

      // Set httpOnly session cookie
      response.cookie('session_token', sessionToken, cookieOptions);

      // Set CSRF token cookie (not httpOnly, needed by frontend)
      response.cookie('csrf_token', csrfToken, {
        ...cookieOptions,
        httpOnly: false, // Frontend needs to read this
        maxAge: 60 * 60 * 1000, // 1 hour (shorter than session)
      });

      // Set user info cookie (basic info only, not httpOnly)
      const userInfo = {
        id: user.id,
        username: user.username,
        role: user.role,
        companyId: user.companyId,
      };

      response.cookie('user_info', JSON.stringify(userInfo), {
        ...cookieOptions,
        httpOnly: false, // Frontend needs to read this
      });

      this.logger.debug(`Set auth cookies for user ${user.id}, session ${sessionId}`);

      return {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          companyId: user.companyId,
          company: user.company,
        },
        csrfToken,
        session: { sessionId, expiresAt: new Date(Date.now() + cookieOptions.maxAge) },
      };
    } catch (error) {
      this.logger.error('Failed to set auth cookies:', error);
      throw error;
    }
  }

  async validateSessionCookie(request: Request): Promise<any> {
    try {
      const sessionToken = request.cookies?.session_token;

      if (!sessionToken) {
        throw new UnauthorizedException('Session token not found');
      }

      // Verify and decode the session token
      const payload = await this.jwtService.verifyAsync(sessionToken, {
        secret: this.configService.get('jwt.secret'),
      });

      // Validate session exists and is active
      const session = await this.sessionService.getSession(payload.sessionId);
      if (!session || !session.isActive) {
        throw new UnauthorizedException('Invalid or expired session');
      }

      return {
        user: payload,
        sessionId: payload.sessionId,
      };
    } catch (error) {
      this.logger.warn('Session cookie validation failed:', error.message);
      throw new UnauthorizedException('Invalid session');
    }
  }

  validateCSRFToken(request: Request, sessionId: string, userId: string): boolean {
    const csrfToken = request.headers['x-csrf-token'] as string;
    
    if (!csrfToken) {
      this.logger.warn('CSRF token missing in request headers');
      return false;
    }

    return this.csrfService.validateCSRFToken(csrfToken, sessionId, userId);
  }

  clearAuthCookies(response: Response): void {
    const cookieOptions = {
      httpOnly: true,
      secure: this.configService.get('NODE_ENV') === 'production',
      sameSite: 'strict' as const,
      path: '/',
    };

    response.clearCookie('session_token', cookieOptions);
    response.clearCookie('csrf_token', { ...cookieOptions, httpOnly: false });
    response.clearCookie('user_info', { ...cookieOptions, httpOnly: false });

    this.logger.debug('Cleared auth cookies');
  }

  async refreshSessionCookie(
    request: Request,
    response: Response,
  ): Promise<CookieAuthResponse | null> {
    try {
      const validatedData = await this.validateSessionCookie(request);
      const { user, sessionId } = validatedData;

      // Create new session token
      const tokenPayload: TokenPayload = {
        sub: user.sub,
        username: user.username,
        role: user.role,
        companyId: user.companyId,
        sessionId,
      };

      const newSessionToken = await this.jwtService.signAsync(tokenPayload, {
        secret: this.configService.get('jwt.secret'),
        expiresIn: '24h',
      });

      // Generate new CSRF token
      const newCSRFToken = this.csrfService.generateCSRFToken(sessionId, user.sub);

      const cookieOptions = this.getCookieOptions();

      // Update cookies
      response.cookie('session_token', newSessionToken, cookieOptions);
      response.cookie('csrf_token', newCSRFToken, {
        ...cookieOptions,
        httpOnly: false,
        maxAge: 60 * 60 * 1000, // 1 hour
      });

      this.logger.debug(`Refreshed session cookie for user ${user.sub}`);

      return {
        user,
        csrfToken: newCSRFToken,
        session: { sessionId, expiresAt: new Date(Date.now() + cookieOptions.maxAge) },
      };
    } catch (error) {
      this.logger.warn('Failed to refresh session cookie:', error.message);
      return null;
    }
  }
}