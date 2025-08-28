import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    // Extract error details
    let message = exception.message;
    let details: any = null;

    if (typeof exceptionResponse === 'object') {
      message = (exceptionResponse as any).message || message;
      details = (exceptionResponse as any).message;
    }

    // Log error for monitoring
    this.logger.error(
      `HTTP ${status} Error: ${message}`,
      {
        path: request.url,
        method: request.method,
        statusCode: status,
        message,
        details,
        timestamp: new Date().toISOString(),
        userAgent: request.get('User-Agent'),
        ip: request.ip,
      },
    );

    // Prepare error response
    const errorResponse = {
      statusCode: status,
      message: this.getErrorMessage(status, message),
      error: HttpStatus[status],
      timestamp: new Date().toISOString(),
      path: request.url,
      ...(details && Array.isArray(details) && { details }),
    };

    response.status(status).json(errorResponse);
  }

  private getErrorMessage(status: number, message: string): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return message || 'Bad Request';
      case HttpStatus.UNAUTHORIZED:
        return 'Authentication required';
      case HttpStatus.FORBIDDEN:
        return 'Access denied';
      case HttpStatus.NOT_FOUND:
        return 'Resource not found';
      case HttpStatus.CONFLICT:
        return message || 'Resource conflict';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'Validation failed';
      case HttpStatus.INTERNAL_SERVER_ERROR:
        return 'Internal server error';
      default:
        return message;
    }
  }
}