import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CookieAuthService } from '../services/cookie-auth.service';
import { Request } from 'express';

@Injectable()
export class CSRFGuard implements CanActivate {
  private readonly logger = new Logger(CSRFGuard.name);

  constructor(
    private cookieAuthService: CookieAuthService,
    private reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // Skip CSRF validation for GET, HEAD, OPTIONS requests
    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method.toUpperCase();
    
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      return true;
    }

    // Check if CSRF protection is disabled for this endpoint
    const skipCSRF = this.reflector.get<boolean>('skipCSRF', context.getHandler());
    if (skipCSRF) {
      return true;
    }

    // Validate CSRF token
    try {
      const user = request.user as any;
      const sessionId = request.session?.sessionId;

      if (!user || !sessionId) {
        throw new UnauthorizedException('User session required for CSRF validation');
      }

      const isValid = this.cookieAuthService.validateCSRFToken(
        request,
        sessionId,
        user.id || user.sub,
      );

      if (!isValid) {
        this.logger.warn(`CSRF validation failed for user ${user.id || user.sub}`);
        throw new UnauthorizedException('Invalid CSRF token');
      }

      return true;
    } catch (error) {
      this.logger.error('CSRF guard error:', error);
      throw new UnauthorizedException('CSRF validation failed');
    }
  }
}