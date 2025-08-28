import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class LocalAuthGuard extends AuthGuard('local') {
  private readonly logger = new Logger(LocalAuthGuard.name);

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    
    // Validate request body
    if (!request.body) {
      throw new BadRequestException('Request body is required');
    }

    const { username, password } = request.body;

    if (!username || !password) {
      throw new BadRequestException('Username and password are required');
    }

    // Validate username format (basic validation)
    if (typeof username !== 'string' || username.trim().length === 0) {
      throw new BadRequestException('Invalid username format');
    }

    // Validate password format
    if (typeof password !== 'string' || password.length === 0) {
      throw new BadRequestException('Invalid password format');
    }

    // Check for common injection attempts
    const suspiciousPatterns = [
      /[<>]/g, // HTML/XML tags
      /javascript:/i,
      /vbscript:/i,
      /on\w+\s*=/i, // Event handlers
      /sql|union|select|insert|update|delete|drop|create|alter/i, // SQL injection
    ];

    const isSuspicious = suspiciousPatterns.some(pattern => 
      pattern.test(username) || pattern.test(password)
    );

    if (isSuspicious) {
      this.logger.warn('Suspicious login attempt detected', {
        username: username.substring(0, 10) + '***', // Partially mask for logging
        ip: request.ip,
        userAgent: request.headers['user-agent'],
      });
      throw new BadRequestException('Invalid input detected');
    }

    return super.canActivate(context) as Promise<boolean>;
  }

  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();

    if (err) {
      this.logger.error(`Local authentication error: ${err.message}`, {
        error: err.stack,
        path: request.url,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
      });
      throw err;
    }

    if (!user) {
      // Log failed authentication attempt
      this.logger.warn('Local authentication failed', {
        username: request.body?.username?.substring(0, 10) + '***',
        path: request.url,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
        info,
      });

      throw new UnauthorizedException('Invalid credentials');
    }

    // Add user context to request
    request.user = user;
    request.userId = user.id;
    request.userRole = user.role;
    request.companyId = user.companyId;

    return user;
  }
}