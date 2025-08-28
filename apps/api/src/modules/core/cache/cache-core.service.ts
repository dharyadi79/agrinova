import { Injectable, Logger } from '@nestjs/common';
import { InflightService } from '../utils/inflight.service';

export interface CacheOptions {
  ttl?: number;
  tags?: string[];
  namespace?: string;
}

@Injectable()
export class CacheCoreService {
  private readonly logger = new Logger(CacheCoreService.name);
  private readonly memoryCache = new Map<string, { data: any; expires: number; tags: string[] }>();

  constructor(private readonly inflightService: InflightService) {}

  /**
   * Memory-only caching with inflight protection (Redis removed)
   */
  async getWithCache<T>(
    key: string,
    fetcher: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    const { ttl = 3600, tags = [], namespace = 'default' } = options;
    const fullKey = this.buildKey(namespace, key);

    try {
      // L1: Memory cache
      const memoryResult = this.getFromMemory<T>(fullKey);
      if (memoryResult !== null) {
        this.logger.debug(`Cache HIT (Memory): ${fullKey}`);
        return memoryResult;
      }

      // L2: Database (via fetcher) with inflight protection
      this.logger.debug(`Cache MISS: ${fullKey}`);
      const data = await this.inflightService.execute(`cache:${fullKey}`, async () => {
        // Double-check cache in case another request populated it
        const memoryResult = this.getFromMemory<T>(fullKey);
        if (memoryResult !== null) {
          this.logger.debug(`Cache HIT after inflight wait: ${fullKey}`);
          return memoryResult;
        }

        const fetchedData = await fetcher();
        // Store in memory cache
        this.setInMemory(fullKey, fetchedData, ttl, tags);
        return fetchedData;
      });

      return data;
    } catch (error) {
      this.logger.error(`Cache error for key ${fullKey}:`, error);
      // Fallback to direct fetch if caching fails
      return fetcher();
    }
  }

  /**
   * Set cache value in memory only
   */
  async set<T>(
    key: string,
    value: T,
    options: CacheOptions = {}
  ): Promise<void> {
    const { ttl = 3600, tags = [], namespace = 'default' } = options;
    const fullKey = this.buildKey(namespace, key);

    try {
      this.setInMemory(fullKey, value, ttl, tags);
    } catch (error) {
      this.logger.error(`Failed to set cache for key ${fullKey}:`, error);
    }
  }

  /**
   * Delete cache entry from memory
   */
  async delete(key: string, namespace: string = 'default'): Promise<void> {
    const fullKey = this.buildKey(namespace, key);

    try {
      this.memoryCache.delete(fullKey);
    } catch (error) {
      this.logger.error(`Failed to delete cache for key ${fullKey}:`, error);
    }
  }

  /**
   * Clear cache by tags (memory only)
   */
  async clearByTags(tags: string[]): Promise<void> {
    // Clear memory cache by tags
    const keysToDelete: string[] = [];
    this.memoryCache.forEach((entry, key) => {
      if (entry.tags.some(tag => tags.includes(tag))) {
        keysToDelete.push(key);
      }
    });
    
    keysToDelete.forEach(key => this.memoryCache.delete(key));
  }

  /**
   * Warm up cache with pre-computed data
   */
  async warmUp<T>(
    entries: Array<{ key: string; fetcher: () => Promise<T>; options?: CacheOptions }>
  ): Promise<void> {
    const promises = entries.map(({ key, fetcher, options }) =>
      this.getWithCache(key, fetcher, options).catch(error => {
        this.logger.error(`Failed to warm up cache for key ${key}:`, error);
      })
    );

    await Promise.allSettled(promises);
    this.logger.log(`Cache warm-up completed for ${entries.length} entries`);
  }

  private getFromMemory<T>(key: string): T | null {
    const entry = this.memoryCache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expires) {
      this.memoryCache.delete(key);
      return null;
    }

    return entry.data;
  }

  private setInMemory<T>(
    key: string,
    value: T,
    ttl: number,
    tags: string[]
  ): void {
    const expires = Date.now() + (ttl * 1000);
    this.memoryCache.set(key, { data: value, expires, tags });
  }


  private buildKey(namespace: string, key: string): string {
    return `${namespace}:${key}`;
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      memoryEntries: this.memoryCache.size,
      memoryKeys: Array.from(this.memoryCache.keys()),
      timestamp: new Date().toISOString()
    };
  }
}