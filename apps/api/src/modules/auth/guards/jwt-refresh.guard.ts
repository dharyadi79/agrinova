import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtRefreshGuard extends AuthGuard('jwt-refresh') {
  private readonly logger = new Logger(JwtRefreshGuard.name);

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    
    // Validate request body for refresh token
    if (!request.body) {
      throw new BadRequestException('Request body is required');
    }

    const { refreshToken } = request.body;

    if (!refreshToken) {
      throw new BadRequestException('Refresh token is required');
    }

    // Validate refresh token format
    if (typeof refreshToken !== 'string' || refreshToken.trim().length === 0) {
      throw new BadRequestException('Invalid refresh token format');
    }

    // Basic token format validation (hex string)
    const tokenPattern = /^[a-fA-F0-9]{64}$/; // 32 bytes = 64 hex chars
    if (!tokenPattern.test(refreshToken)) {
      throw new BadRequestException('Invalid refresh token format');
    }

    return super.canActivate(context) as Promise<boolean>;
  }

  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();

    if (err) {
      this.logger.error(`JWT refresh authentication error: ${err.message}`, {
        error: err.stack,
        path: request.url,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
        deviceId: request.headers['x-device-id'],
      });
      throw err;
    }

    if (!user) {
      // Log failed refresh attempt
      this.logger.warn('JWT refresh authentication failed', {
        path: request.url,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
        deviceId: request.headers['x-device-id'],
        info,
      });

      // Provide specific error messages based on failure reason
      if (info && info.message) {
        switch (info.message) {
          case 'jwt expired':
            throw new UnauthorizedException('Refresh token has expired');
          case 'jwt malformed':
            throw new UnauthorizedException('Malformed refresh token');
          case 'invalid signature':
            throw new UnauthorizedException('Invalid refresh token signature');
          default:
            throw new UnauthorizedException('Invalid refresh token');
        }
      }

      throw new UnauthorizedException('Refresh token validation failed');
    }

    // Add user context to request
    request.user = user;
    request.userId = user.id;
    request.userRole = user.role;
    request.companyId = user.companyId;
    request.tokenId = user.tokenId;
    request.sessionId = user.sessionId;

    return user;
  }
}