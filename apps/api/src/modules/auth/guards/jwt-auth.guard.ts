import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean> {
    this.logger.debug(`JWT Auth Guard called for ${context.switchToHttp().getRequest().url}`);
    
    // Check if route is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      this.logger.debug('Route is public, skipping JWT authentication');
      return true;
    }

    this.logger.debug('Route requires JWT authentication, proceeding with validation');
    return super.canActivate(context);
  }

  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    // Enhanced error handling with more detailed messages
    if (err) {
      this.logger.error(`JWT authentication error: ${err.message}`, err.stack);
      throw err;
    }

    if (!user) {
      const request = context.switchToHttp().getRequest();
      const authHeader = request.headers.authorization;
      
      if (!authHeader) {
        throw new UnauthorizedException('Authorization header missing');
      }

      if (!authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedException('Invalid authorization header format. Expected: Bearer <token>');
      }

      // Log JWT validation failure details
      if (info) {
        this.logger.warn(`JWT validation failed: ${info.name || info.message}`, {
          info,
          path: request.url,
          method: request.method,
          ip: request.ip,
          userAgent: request.headers['user-agent'],
        });

        // Provide specific error messages based on JWT error type
        switch (info.name) {
          case 'TokenExpiredError':
            throw new UnauthorizedException('JWT token has expired');
          case 'JsonWebTokenError':
            throw new UnauthorizedException('Invalid JWT token');
          case 'NotBeforeError':
            throw new UnauthorizedException('JWT token not active yet');
          default:
            throw new UnauthorizedException('JWT token validation failed');
        }
      }

      throw new UnauthorizedException('Authentication failed');
    }

    // Add additional user context to request
    const request = context.switchToHttp().getRequest();
    request.user = user;
    request.userId = user.id;
    request.userRole = user.role;
    request.companyId = user.companyId;

    return user;
  }
}