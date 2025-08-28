import { ThrottlerAsyncOptions, ThrottlerModuleOptions } from '@nestjs/throttler';
import { ConfigModule, ConfigService } from '@nestjs/config';

export const ThrottlerConfig: ThrottlerAsyncOptions = {
  imports: [ConfigModule],
  useFactory: (configService: ConfigService): ThrottlerModuleOptions => ({
    throttlers: [
      {
        name: 'default',
        ttl: configService.get<number>('rateLimit.ttl', 60000), // Default 1 minute in milliseconds
        limit: configService.get<number>('rateLimit.max', 100), // Default 100 requests
      },
    ],
  }),
  inject: [ConfigService],
};