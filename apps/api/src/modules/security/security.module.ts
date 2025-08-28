import { Module } from '@nestjs/common';
import { TenantGuard } from './guards/tenant.guard';
import { RateLimitGuard } from './guards/rate-limit.guard';

@Module({
  providers: [TenantGuard, RateLimitGuard],
  exports: [TenantGuard, RateLimitGuard],
})
export class SecurityModule {}