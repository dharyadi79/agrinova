import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { ApiKeyService } from '../../api-key/api-key.service';

@Injectable()
export class ApiKeyAuthGuard implements CanActivate {
  constructor(private apiKeyService: ApiKeyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    
    // Extract API key from Authorization header
    const authHeader = request.headers.authorization;
    if (!authHeader) {
      throw new UnauthorizedException('Authorization header is required');
    }

    // Check if it follows Bearer token format
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      throw new UnauthorizedException('Authorization header must be in format: Bearer <API_KEY>');
    }

    const apiKey = parts[1];
    
    try {
      // Validate the API key
      const validation = await this.apiKeyService.validateApiKey(apiKey);
      
      if (!validation.isValid || !validation.apiKey) {
        throw new UnauthorizedException('Invalid or expired API key');
      }

      // Attach API key information to request for use in controllers
      (request as any).apiKey = validation.apiKey;
      
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('API key validation failed');
    }
  }
}