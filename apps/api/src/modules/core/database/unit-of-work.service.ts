import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { Prisma, PrismaClient } from '@prisma/client';

export type TransactionManager = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

@Injectable()
export class UnitOfWork {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Execute operations within a database transaction
   * Ensures data consistency across multiple operations
   */
  async transaction<T>(
    fn: (transactionManager: TransactionManager) => Promise<T>,
    options?: {
      maxWait?: number;
      timeout?: number;
      isolationLevel?: Prisma.TransactionIsolationLevel;
    }
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      return fn(tx);
    }, options);
  }

  /**
   * Execute multiple operations in a single transaction with rollback support
   */
  async executeWithRollback<T>(
    operations: Array<(tx: TransactionManager) => Promise<any>>,
    onError?: (error: Error) => Promise<void>
  ): Promise<T[]> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const results = [];
        for (const operation of operations) {
          const result = await operation(tx);
          results.push(result);
        }
        return results;
      });
    } catch (error) {
      if (onError) {
        await onError(error as Error);
      }
      throw error;
    }
  }

  /**
   * Check if we're currently in a transaction context
   */
  isInTransaction(): boolean {
    // This would need to be implemented based on context tracking
    // For now, return false as we don't have context tracking
    return false;
  }
}