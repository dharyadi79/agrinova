import { Injectable, Logger } from '@nestjs/common';
import { InflightService, Inflight, InflightWithTimeout } from './utils.module';

/**
 * Example service demonstrating inflight usage patterns
 * This can be used as a reference for other services
 */
@Injectable()
export class InflightExampleService {
  private readonly logger = new Logger(InflightExampleService.name);

  constructor(private readonly inflightService: InflightService) {}

  /**
   * Example 1: Basic inflight protection for expensive operations
   */
  @Inflight((args) => `expensiveOperation:${args[0]}`)
  async expensiveOperation(id: string): Promise<any> {
    this.logger.log(`Starting expensive operation for ID: ${id}`);
    
    // Simulate expensive operation
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const result = {
      id,
      processedAt: new Date(),
      data: `Processed data for ${id}`
    };
    
    this.logger.log(`Completed expensive operation for ID: ${id}`);
    return result;
  }

  /**
   * Example 2: Inflight with timeout protection
   */
  @InflightWithTimeout(5000, (args) => `fetchExternalData:${args[0]}`)
  async fetchExternalData(url: string): Promise<any> {
    this.logger.log(`Fetching external data from: ${url}`);
    
    // Simulate external API call
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    return {
      url,
      data: 'External API response',
      fetchedAt: new Date()
    };
  }

  /**
   * Example 3: Manual inflight control for complex scenarios
   */
  async complexBatchOperation(items: string[]): Promise<any[]> {
    const batchKey = `batch:${items.sort().join(',')}`;
    
    return this.inflightService.execute(batchKey, async () => {
      this.logger.log(`Processing batch of ${items.length} items`);
      
      const results = [];
      for (const item of items) {
        // Use nested inflight for individual items
        const itemResult = await this.inflightService.execute(
          `item:${item}`,
          async () => {
            await new Promise(resolve => setTimeout(resolve, 100));
            return { item, processed: true };
          }
        );
        results.push(itemResult);
      }
      
      this.logger.log(`Completed batch processing`);
      return results;
    });
  }

  /**
   * Example 4: Batch operations with different strategies
   */
  async executeBatchRequests(): Promise<void> {
    const requests = [
      { key: 'task1', fn: () => this.mockTask('Task 1', 1000) },
      { key: 'task2', fn: () => this.mockTask('Task 2', 2000) },
      { key: 'task3', fn: () => this.mockTask('Task 3', 1500) },
    ];

    const results = await this.inflightService.executeBatch(requests);
    
    results.forEach(({ key, result, error }) => {
      if (error) {
        this.logger.error(`Task ${key} failed:`, error);
      } else {
        this.logger.log(`Task ${key} completed:`, result);
      }
    });
  }

  /**
   * Example 5: Monitoring inflight requests
   */
  async getInflightStatus(): Promise<{
    pendingCount: number;
    pendingKeys: string[];
  }> {
    return {
      pendingCount: this.inflightService.getPendingCount(),
      pendingKeys: this.inflightService.getPendingKeys(),
    };
  }

  /**
   * Example 6: Cleanup operations
   */
  async cleanup(): Promise<void> {
    this.logger.log('Starting cleanup of inflight requests');
    this.inflightService.clearAll();
    this.logger.log('Cleanup completed');
  }

  private async mockTask(name: string, delay: number): Promise<string> {
    await new Promise(resolve => setTimeout(resolve, delay));
    return `${name} completed at ${new Date().toISOString()}`;
  }
}