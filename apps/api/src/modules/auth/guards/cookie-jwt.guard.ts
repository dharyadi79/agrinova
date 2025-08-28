import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CookieAuthService } from '../services/cookie-auth.service';
import { Request } from 'express';

@Injectable()
export class CookieJwtGuard extends AuthGuard('jwt') {
  private readonly logger = new Logger(CookieJwtGuard.name);

  constructor(private cookieAuthService: CookieAuthService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    try {
      // Try cookie-based authentication first
      const validatedData = await this.cookieAuthService.validateSessionCookie(request);
      
      if (validatedData) {
        // Set user data on request for downstream handlers
        request.user = validatedData.user;
        request.session = { sessionId: validatedData.sessionId };
        
        this.logger.debug(`Cookie auth successful for user ${validatedData.user.sub}`);
        return true;
      }
    } catch (cookieError) {
      this.logger.debug('Cookie auth failed, trying JWT bearer token:', cookieError.message);
      
      // Fallback to traditional JWT bearer token authentication
      try {
        const result = await super.canActivate(context);
        if (result) {
          this.logger.debug('JWT bearer auth successful');
          return true;
        }
      } catch (jwtError) {
        this.logger.debug('JWT bearer auth also failed:', jwtError.message);
      }
    }

    throw new UnauthorizedException('Authentication required');
  }

  getRequest(context: ExecutionContext): Request {
    return context.switchToHttp().getRequest<Request>();
  }
}