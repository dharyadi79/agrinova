import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class EnvValidationMiddleware implements NestMiddleware {
  private readonly logger = new Logger(EnvValidationMiddleware.name);
  private validationRun = false;

  constructor(private configService: ConfigService) {}

  use(req: Request, res: Response, next: NextFunction) {
    // Run validation only once on first request
    if (!this.validationRun) {
      this.validateEnvironment();
      this.validationRun = true;
    }
    next();
  }

  private validateEnvironment(): void {
    this.logger.log('🔍 Running runtime environment validation...');

    const validationResults = {
      passed: 0,
      failed: 0,
      warnings: 0,
      errors: []
    };

    // Critical validations
    const criticalChecks = [
      {
        name: 'Database URL',
        key: 'DATABASE_URL',
        required: true,
        validate: (value: string) => value && (value.startsWith('postgresql://') || value.startsWith('postgres://'))
      },
      {
        name: 'JWT Secret',
        key: 'JWT_SECRET', 
        required: true,
        validate: (value: string) => value && value.length >= 32
      },
      {
        name: 'Server Port',
        key: 'PORT',
        required: false,
        validate: (value: string) => !value || (!isNaN(parseInt(value)) && parseInt(value) > 0)
      }
    ];

    // Warning checks
    const warningChecks = [
      {
        name: 'CORS Origin',
        key: 'CORS_ORIGIN',
        validate: (value: string) => !!value,
        warning: 'CORS origin not specified, using default'
      },
      {
        name: 'Firebase Project ID',
        key: 'FIREBASE_PROJECT_ID',
        validate: (value: string) => !!value,
        warning: 'Firebase not configured, push notifications will not work'
      },
      {
        name: 'JWT Refresh Secret',
        key: 'JWT_REFRESH_SECRET',
        validate: (value: string) => !!value,
        warning: 'JWT refresh secret not set, using main JWT secret'
      }
    ];

    // Run critical checks
    criticalChecks.forEach(check => {
      const value = this.configService.get(check.key);
      
      if (!value && check.required) {
        validationResults.failed++;
        validationResults.errors.push(`❌ ${check.name}: Missing required value (${check.key})`);
      } else if (value && check.validate && !check.validate(value)) {
        validationResults.failed++;
        validationResults.errors.push(`❌ ${check.name}: Invalid value format`);
      } else {
        validationResults.passed++;
        this.logger.log(`✅ ${check.name}: Valid`);
      }
    });

    // Run warning checks
    warningChecks.forEach(check => {
      const value = this.configService.get(check.key);
      
      if (!value || (check.validate && !check.validate(value))) {
        validationResults.warnings++;
        this.logger.warn(`⚠️  ${check.name}: ${check.warning}`);
      } else {
        this.logger.log(`✅ ${check.name}: Valid`);
      }
    });

    // Log summary
    this.logger.log(`\n📊 Environment Validation Summary:`);
    this.logger.log(`   ✅ Passed: ${validationResults.passed}`);
    this.logger.log(`   ⚠️  Warnings: ${validationResults.warnings}`);
    this.logger.log(`   ❌ Failed: ${validationResults.failed}`);

    if (validationResults.errors.length > 0) {
      this.logger.error('\n💥 Critical Configuration Errors:');
      validationResults.errors.forEach(error => this.logger.error(`   ${error}`));
      
      // Don't throw in production, just log
      if (this.configService.get('NODE_ENV') === 'development') {
        throw new Error('Critical environment validation failed. Check the logs above.');
      }
    } else {
      this.logger.log('\n🎉 Environment validation completed successfully!');
    }
  }
}