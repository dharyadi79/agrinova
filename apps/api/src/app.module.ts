import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_FILTER, APP_PIPE, APP_GUARD } from '@nestjs/core';
import * as fs from 'fs';
import * as path from 'path';

// Configuration
import { configuration } from './config/configuration';
import { ThrottlerConfig } from './config/throttler.config';

// Infrastructure
import { DatabaseModule } from './infrastructure/database/database.module';
import { FirebaseModule } from './infrastructure/firebase/firebase.module';

// Core modules (new enhanced architecture)
import { CoreModule } from './modules/core/core.module';

// Business modules (enhanced with CQRS)
import { HarvestModule } from './modules/harvest/harvest.module';
import { AuthModule } from './modules/auth/auth.module';
import { NotificationModule } from './modules/notification/notification.module';
import { SyncModule } from './modules/sync/sync.module';
import { SecurityModule } from './modules/security/security.module';

// Integration modules
import { PksModule } from './modules/pks/pks.module';
import { FinanceModule } from './modules/finance/finance.module';
import { HrisModule } from './modules/hris/hris.module';
import { ApiKeyModule } from './modules/api-key/api-key.module';

// Legacy modules (to be migrated)
import { PanenModule } from './modules/panen/panen.module';
import { CompanyModule } from './modules/company/company.module';
import { EstateModule } from './modules/estate/estate.module';
import { UserManagementModule } from './modules/user-management/user-management.module';
import { SuperAdminModule } from './modules/super-admin/super-admin.module';
import { EmployeeModule } from './modules/employee/employee.module';

// Debug and Health check
import { DebugModule } from './modules/debug/debug.module';
import { HealthModule } from './health/health.module';

// Common
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ValidationPipe } from './common/pipes/validation.pipe';

// Guards
import { TenantGuard } from './modules/security/guards/tenant.guard';
import { RateLimitGuard } from './modules/security/guards/rate-limit.guard';

/**
 * Determines which environment file to use and logs the detection
 */
function getEnvFilePath(): string | string[] {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const cwd = process.cwd();
  
  // Define possible environment files in order of priority
  const envFiles = [
    `.env.${nodeEnv}.local`,
    `.env.local`,
    `.env.${nodeEnv}`,
    '.env'
  ];

  const existingFiles: string[] = [];
  const checkedFiles: { file: string; exists: boolean; absolutePath: string }[] = [];

  for (const envFile of envFiles) {
    const envPath = path.resolve(cwd, envFile);
    const exists = fs.existsSync(envPath);
    
    checkedFiles.push({
      file: envFile,
      exists,
      absolutePath: envPath
    });

    if (exists) {
      existingFiles.push(envFile);
    }
  }

  // Log environment file detection results
  console.log('\n🔧 Environment File Detection Results:');
  console.log(`📂 Working Directory: ${cwd}`);
  console.log(`🌍 NODE_ENV: ${nodeEnv}`);
  console.log('\n📝 File Check Results:');
  
  checkedFiles.forEach(({ file, exists, absolutePath }) => {
    const status = exists ? '✅ EXISTS' : '❌ NOT FOUND';
    console.log(`   ${status} ${file} -> ${absolutePath}`);
  });

  if (existingFiles.length > 0) {
    console.log(`\n🎯 Environment files that will be loaded (in order):`);
    existingFiles.forEach((file, index) => {
      console.log(`   ${index + 1}. ${file}`);
    });
    
    // Return all existing files - ConfigModule will load them in the correct order
    return existingFiles;
  } else {
    console.log('\n⚠️  No environment files found, using system environment variables only');
    return [];
  }
}

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: getEnvFilePath(),
      expandVariables: true,
    }),

    // Event-driven architecture
    CqrsModule,
    EventEmitterModule.forRoot({
      // Use this instance across the whole app
      global: true,
    }),

    // Rate limiting
    ThrottlerModule.forRootAsync(ThrottlerConfig),

    // Infrastructure modules
    DatabaseModule,
    FirebaseModule,

    // Core modules (enhanced architecture)
    CoreModule,

    // Business modules (enhanced with CQRS)
    HarvestModule,
    AuthModule,
    NotificationModule,
    SyncModule,
    SecurityModule,

    // Integration modules
    PksModule,
    FinanceModule,
    HrisModule,
    ApiKeyModule,

    // Legacy modules (maintain compatibility)
    PanenModule,
    CompanyModule,
    EstateModule,
    UserManagementModule,
    SuperAdminModule,
    EmployeeModule,

    // Debug and Health check
    DebugModule,
    HealthModule,
  ],
  providers: [
    // Global exception filter
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    
    // Global validation pipe
    {
      provide: APP_PIPE,
      useClass: ValidationPipe,
    },

    // Global guards (applied to all routes unless overridden)
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
    // Note: TenantGuard removed from global guards - it should run after authentication
    // and will be applied locally to controllers that need tenant isolation
  ],
})
export class AppModule {}