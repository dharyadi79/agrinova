import { Injectable, Logger } from '@nestjs/common';

/**
 * Inflight service to prevent duplicate requests
 * Replacement for the deprecated 'inflight' npm package
 */
@Injectable()
export class InflightService {
  private readonly logger = new Logger(InflightService.name);
  private readonly pendingRequests = new Map<string, Promise<any>>();

  /**
   * Execute a function only once for the same key while it's pending
   * Subsequent calls with the same key will return the same Promise
   */
  async execute<T>(key: string, fn: () => Promise<T>): Promise<T> {
    // Check if request is already in flight
    if (this.pendingRequests.has(key)) {
      this.logger.debug(`Request already in flight for key: ${key}`);
      return this.pendingRequests.get(key) as Promise<T>;
    }

    // Create new request
    const promise = this.executeWithCleanup(key, fn);
    this.pendingRequests.set(key, promise);

    return promise;
  }

  /**
   * Execute function with automatic cleanup
   */
  private async executeWithCleanup<T>(key: string, fn: () => Promise<T>): Promise<T> {
    try {
      this.logger.debug(`Starting request for key: ${key}`);
      const result = await fn();
      this.logger.debug(`Completed request for key: ${key}`);
      return result;
    } catch (error) {
      this.logger.error(`Request failed for key: ${key}`, error);
      throw error;
    } finally {
      // Clean up completed request
      this.pendingRequests.delete(key);
    }
  }

  /**
   * Check if a request is currently in flight
   */
  isInFlight(key: string): boolean {
    return this.pendingRequests.has(key);
  }

  /**
   * Cancel a pending request (if possible)
   */
  cancel(key: string): boolean {
    if (this.pendingRequests.has(key)) {
      this.pendingRequests.delete(key);
      this.logger.debug(`Cancelled request for key: ${key}`);
      return true;
    }
    return false;
  }

  /**
   * Get current pending request count
   */
  getPendingCount(): number {
    return this.pendingRequests.size;
  }

  /**
   * Get all pending request keys
   */
  getPendingKeys(): string[] {
    return Array.from(this.pendingRequests.keys());
  }

  /**
   * Clear all pending requests (force cleanup)
   */
  clearAll(): void {
    const count = this.pendingRequests.size;
    this.pendingRequests.clear();
    if (count > 0) {
      this.logger.warn(`Force cleared ${count} pending requests`);
    }
  }

  /**
   * Execute with timeout
   */
  async executeWithTimeout<T>(
    key: string,
    fn: () => Promise<T>,
    timeoutMs: number = 30000
  ): Promise<T> {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        this.cancel(key);
        reject(new Error(`Request timeout after ${timeoutMs}ms for key: ${key}`));
      }, timeoutMs);
    });

    return Promise.race([
      this.execute(key, fn),
      timeoutPromise
    ]);
  }

  /**
   * Batch execute multiple requests
   */
  async executeBatch<T>(
    requests: Array<{ key: string; fn: () => Promise<T> }>
  ): Promise<Array<{ key: string; result?: T; error?: Error }>> {
    const promises = requests.map(async ({ key, fn }) => {
      try {
        const result = await this.execute(key, fn);
        return { key, result };
      } catch (error) {
        return { key, error: error as Error };
      }
    });

    return Promise.all(promises);
  }
}