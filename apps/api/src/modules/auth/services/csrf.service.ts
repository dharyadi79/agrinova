import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { CSRFTokenData } from '../interfaces/cookie-auth.interface';

@Injectable()
export class CSRFService {
  private readonly logger = new Logger(CSRFService.name);
  private readonly tokenStore = new Map<string, CSRFTokenData>();
  private readonly cleanupInterval = 5 * 60 * 1000; // 5 minutes

  constructor(private configService: ConfigService) {
    // Periodically clean up expired tokens
    setInterval(() => this.cleanupExpiredTokens(), this.cleanupInterval);
  }

  generateCSRFToken(sessionId: string, userId: string): string {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    const tokenData: CSRFTokenData = {
      token,
      sessionId,
      userId,
      expiresAt,
    };

    this.tokenStore.set(token, tokenData);

    this.logger.debug(`Generated CSRF token for user ${userId}, session ${sessionId}`);
    return token;
  }

  validateCSRFToken(token: string, sessionId: string, userId: string): boolean {
    const tokenData = this.tokenStore.get(token);

    if (!tokenData) {
      this.logger.warn(`CSRF token not found: ${token}`);
      return false;
    }

    if (tokenData.expiresAt < new Date()) {
      this.logger.warn(`CSRF token expired: ${token}`);
      this.tokenStore.delete(token);
      return false;
    }

    if (tokenData.sessionId !== sessionId || tokenData.userId !== userId) {
      this.logger.warn(`CSRF token validation failed: session/user mismatch`);
      return false;
    }

    return true;
  }

  invalidateCSRFToken(token: string): void {
    if (this.tokenStore.has(token)) {
      this.tokenStore.delete(token);
      this.logger.debug(`Invalidated CSRF token: ${token}`);
    }
  }

  invalidateUserTokens(userId: string): void {
    const tokensToDelete: string[] = [];
    
    for (const [token, tokenData] of this.tokenStore.entries()) {
      if (tokenData.userId === userId) {
        tokensToDelete.push(token);
      }
    }

    tokensToDelete.forEach(token => this.tokenStore.delete(token));
    this.logger.debug(`Invalidated ${tokensToDelete.length} CSRF tokens for user ${userId}`);
  }

  private cleanupExpiredTokens(): void {
    const now = new Date();
    const tokensToDelete: string[] = [];

    for (const [token, tokenData] of this.tokenStore.entries()) {
      if (tokenData.expiresAt < now) {
        tokensToDelete.push(token);
      }
    }

    tokensToDelete.forEach(token => this.tokenStore.delete(token));
    
    if (tokensToDelete.length > 0) {
      this.logger.debug(`Cleaned up ${tokensToDelete.length} expired CSRF tokens`);
    }
  }
}