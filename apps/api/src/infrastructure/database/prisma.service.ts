import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(private configService: ConfigService) {
    super({
      datasources: {
        db: {
          url: configService.get('database.url'),
        },
      },
      log: [
        {
          emit: 'event',
          level: 'query',
        },
        {
          emit: 'event',
          level: 'error',
        },
        {
          emit: 'event',
          level: 'info',
        },
        {
          emit: 'event',
          level: 'warn',
        },
      ],
    });
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('Connected to database successfully');

      // Log queries in development - disabled due to Prisma typing issues
      if (this.configService.get('nodeEnv') === 'development') {
        // this.$on('query', (e) => {
        //   this.logger.debug(`Query: ${e.query}`);
        //   this.logger.debug(`Params: ${e.params}`);
        //   this.logger.debug(`Duration: ${e.duration}ms`);
        // });
      }

      // Database event logging disabled due to Prisma typing issues
      // this.$on('error', (e) => {
      //   this.logger.error('Database error:', e);
      // });

      // this.$on('warn', (e) => {
      //   this.logger.warn('Database warning:', e);
      // });

      // this.$on('info', (e) => {
      //   this.logger.log('Database info:', e);
      // });

    } catch (error) {
      this.logger.error('Failed to connect to database:', error);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Disconnected from database');
  }

  async enableShutdownHooks(app: any) {
    // Shutdown hooks disabled due to Prisma typing issues
    // this.$on('beforeExit', async () => {
    //   await app.close();
    // });
  }

  // Utility methods for transactions
  async withTransaction<T>(fn: (prisma: PrismaClient) => Promise<T>): Promise<T> {
    return this.$transaction(fn);
  }

  // Health check method
  async healthCheck(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      this.logger.error('Database health check failed:', error);
      return false;
    }
  }

  // Get database metrics
  async getDatabaseMetrics() {
    try {
      const [
        userCount,
        companyCount,
        estateCount,
        panenCount,
        tbsCount,
      ] = await Promise.all([
        this.user.count(),
        this.company.count(),
        this.estate.count(),
        this.panen.count(),
        this.tBS.count(),
      ]);

      return {
        users: userCount,
        companies: companyCount,
        estates: estateCount,
        harvests: panenCount,
        tbs: tbsCount,
        timestamp: new Date(),
      };
    } catch (error) {
      this.logger.error('Failed to get database metrics:', error);
      throw error;
    }
  }
}