import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LoggingCoreService } from '../../core/logging/logging-core.service';

export interface RateLimitOptions {
  windowMs: number;  // Time window in milliseconds
  max: number;       // Maximum requests per window
  keyGenerator?: (req: any) => string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  message?: string;
  headers?: boolean;
}

export const RATE_LIMIT_KEY = 'rate_limit';
export const RateLimit = (options: RateLimitOptions) => 
  (target: any, propertyName: string, descriptor: PropertyDescriptor) => {
    Reflect.defineMetadata(RATE_LIMIT_KEY, options, descriptor.value);
  };

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);
  private readonly memoryStore = new Map<string, { count: number; resetTime: number }>();

  constructor(
    private readonly reflector: Reflector,
    private readonly loggingService: LoggingCoreService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();

    // Get rate limit configuration from decorator
    const rateLimitOptions = this.reflector.get<RateLimitOptions>(
      RATE_LIMIT_KEY,
      context.getHandler()
    );

    if (!rateLimitOptions) {
      // No rate limiting configured, allow request
      return true;
    }

    try {
      // Generate cache key for this request
      const key = this.generateKey(request, rateLimitOptions);
      
      // Check rate limit
      const result = await this.checkRateLimit(key, rateLimitOptions);

      // Add rate limit headers to response
      if (rateLimitOptions.headers !== false) {
        this.addRateLimitHeaders(response, result, rateLimitOptions);
      }

      if (result.blocked) {
        // Log rate limit violation
        await this.loggingService.logSecurityEvent(
          'SUSPICIOUS_ACTIVITY',
          'HIGH',
          'Rate limit exceeded',
          request.user?.id,
          {
            ipAddress: request.ip,
            userAgent: request.get('User-Agent'),
            metadata: {
              endpoint: `${request.method} ${request.route?.path || request.url}`,
              requestCount: result.totalHits,
              limit: rateLimitOptions.max,
              windowMs: rateLimitOptions.windowMs
            }
          }
        );

        const message = rateLimitOptions.message || 
          `Too many requests, please try again later.`;

        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            error: 'Too Many Requests',
            message,
            retryAfter: Math.round(result.msBeforeNext / 1000)
          },
          HttpStatus.TOO_MANY_REQUESTS
        );
      }

      return true;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error('Rate limit check failed:', error);
      // On error, allow the request (fail-open)
      return true;
    }
  }

  /**
   * Generate cache key for rate limiting
   */
  private generateKey(request: any, options: RateLimitOptions): string {
    if (options.keyGenerator) {
      return options.keyGenerator(request);
    }

    // Default key generation strategy
    const ip = this.getClientIp(request);
    const userId = request.user?.id || 'anonymous';
    const endpoint = `${request.method}:${request.route?.path || request.url}`;
    
    return `rate_limit:${endpoint}:${userId}:${ip}`;
  }

  /**
   * Check rate limit using memory store (Redis removed)
   */
  private async checkRateLimit(
    key: string,
    options: RateLimitOptions
  ): Promise<{
    totalHits: number;
    timeToExpire: number;
    blocked: boolean;
    msBeforeNext: number;
  }> {
    return this.memoryRateLimit(key, options);
  }

  /**
   * In-memory rate limiting (single instance only)
   */
  private memoryRateLimit(
    key: string,
    options: RateLimitOptions
  ): {
    totalHits: number;
    timeToExpire: number;
    blocked: boolean;
    msBeforeNext: number;
  } {
    const now = Date.now();
    const resetTime = now + options.windowMs;
    
    const entry = this.memoryStore.get(key);
    
    if (!entry || now > entry.resetTime) {
      // New window
      this.memoryStore.set(key, { count: 1, resetTime });
      return {
        totalHits: 1,
        timeToExpire: options.windowMs,
        blocked: false,
        msBeforeNext: 0
      };
    }

    // Increment count
    entry.count++;
    const blocked = entry.count > options.max;
    const msBeforeNext = blocked ? entry.resetTime - now : 0;

    return {
      totalHits: entry.count,
      timeToExpire: entry.resetTime - now,
      blocked,
      msBeforeNext
    };
  }

  /**
   * Add rate limit headers to response
   */
  private addRateLimitHeaders(
    response: any,
    result: {
      totalHits: number;
      timeToExpire: number;
      blocked: boolean;
      msBeforeNext: number;
    },
    options: RateLimitOptions
  ): void {
    response.set({
      'X-RateLimit-Limit': options.max.toString(),
      'X-RateLimit-Remaining': Math.max(0, options.max - result.totalHits).toString(),
      'X-RateLimit-Reset': new Date(Date.now() + result.timeToExpire).toISOString(),
    });

    if (result.blocked) {
      response.set('Retry-After', Math.round(result.msBeforeNext / 1000).toString());
    }
  }

  /**
   * Get client IP address with proxy support
   */
  private getClientIp(request: any): string {
    // Handle various proxy headers
    const forwarded = request.get('X-Forwarded-For');
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }

    return (
      request.get('X-Real-IP') ||
      request.get('X-Client-IP') ||
      request.connection?.remoteAddress ||
      request.socket?.remoteAddress ||
      request.ip ||
      'unknown'
    );
  }

  /**
   * Clear rate limit for a key (admin function)
   */
  async clearRateLimit(key: string): Promise<void> {
    try {
      this.memoryStore.delete(key);
    } catch (error) {
      this.logger.error(`Failed to clear rate limit for key ${key}:`, error);
    }
  }

  /**
   * Get rate limit status for a key
   */
  async getRateLimitStatus(key: string): Promise<{
    current: number;
    ttl: number;
  } | null> {
    try {
      const entry = this.memoryStore.get(key);
      if (!entry) {
        return null;
      }

      const ttl = Math.max(0, entry.resetTime - Date.now());
      return { current: entry.count, ttl };
    } catch (error) {
      this.logger.error(`Failed to get rate limit status for key ${key}:`, error);
      return null;
    }
  }
}

// Predefined rate limit configurations for common use cases
export const CommonRateLimits = {
  // Authentication endpoints
  LOGIN: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 attempts per 15 minutes
    message: 'Too many login attempts, please try again later.',
    keyGenerator: (req: any) => `login:${req.body?.email || req.ip}`
  } as RateLimitOptions,

  // General API endpoints
  API_GENERAL: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 requests per 15 minutes
    message: 'Too many requests, please slow down.'
  } as RateLimitOptions,

  // File upload endpoints
  UPLOAD: {
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10, // 10 uploads per hour
    message: 'Too many uploads, please try again later.'
  } as RateLimitOptions,

  // Password reset
  PASSWORD_RESET: {
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3, // 3 password reset attempts per hour
    message: 'Too many password reset attempts.'
  } as RateLimitOptions,

  // Sync endpoints (mobile)
  SYNC: {
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 20, // 20 sync requests per 5 minutes
    message: 'Too many sync requests, please wait.'
  } as RateLimitOptions,

  // Report generation
  REPORTS: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 report generations per 15 minutes
    message: 'Too many report requests, please wait.'
  } as RateLimitOptions
};