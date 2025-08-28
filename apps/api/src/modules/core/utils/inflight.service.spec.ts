import { Test, TestingModule } from '@nestjs/testing';
import { InflightService } from './inflight.service';

describe('InflightService', () => {
  let service: InflightService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [InflightService],
    }).compile();

    service = module.get<InflightService>(InflightService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should execute function only once for same key', async () => {
    let executionCount = 0;
    const testFunction = jest.fn(async () => {
      executionCount++;
      await new Promise(resolve => setTimeout(resolve, 100));
      return `result-${executionCount}`;
    });

    // Start two concurrent requests with the same key
    const [result1, result2] = await Promise.all([
      service.execute('test-key', testFunction),
      service.execute('test-key', testFunction),
    ]);

    // Function should be called only once
    expect(testFunction).toHaveBeenCalledTimes(1);
    expect(executionCount).toBe(1);
    
    // Both results should be the same
    expect(result1).toBe(result2);
    expect(result1).toBe('result-1');
  });

  it('should execute function separately for different keys', async () => {
    let executionCount = 0;
    const testFunction = jest.fn(async () => {
      executionCount++;
      return `result-${executionCount}`;
    });

    // Start two concurrent requests with different keys
    const [result1, result2] = await Promise.all([
      service.execute('test-key-1', testFunction),
      service.execute('test-key-2', testFunction),
    ]);

    // Function should be called twice
    expect(testFunction).toHaveBeenCalledTimes(2);
    expect(executionCount).toBe(2);
    
    // Results should be different
    expect(result1).toBe('result-1');
    expect(result2).toBe('result-2');
  });

  it('should handle errors correctly', async () => {
    const error = new Error('Test error');
    const testFunction = jest.fn(async () => {
      throw error;
    });

    await expect(service.execute('error-key', testFunction)).rejects.toThrow('Test error');
    
    // Should clean up after error
    expect(service.isInFlight('error-key')).toBe(false);
  });

  it('should timeout requests correctly', async () => {
    const testFunction = jest.fn(async () => {
      await new Promise(resolve => setTimeout(resolve, 2000));
      return 'should-not-reach-here';
    });

    await expect(
      service.executeWithTimeout('timeout-key', testFunction, 500)
    ).rejects.toThrow('Request timeout after 500ms');
    
    // Should clean up after timeout
    expect(service.isInFlight('timeout-key')).toBe(false);
  });

  it('should track pending requests', () => {
    const testFunction = async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
      return 'result';
    };

    expect(service.getPendingCount()).toBe(0);
    expect(service.getPendingKeys()).toEqual([]);

    const promise = service.execute('pending-key', testFunction);
    
    expect(service.getPendingCount()).toBe(1);
    expect(service.getPendingKeys()).toEqual(['pending-key']);
    expect(service.isInFlight('pending-key')).toBe(true);

    return promise.then(() => {
      expect(service.getPendingCount()).toBe(0);
      expect(service.isInFlight('pending-key')).toBe(false);
    });
  });

  it('should clear all pending requests', () => {
    const testFunction1 = async () => new Promise(resolve => setTimeout(resolve, 1000));
    const testFunction2 = async () => new Promise(resolve => setTimeout(resolve, 1000));

    service.execute('key1', testFunction1);
    service.execute('key2', testFunction2);

    expect(service.getPendingCount()).toBe(2);

    service.clearAll();

    expect(service.getPendingCount()).toBe(0);
    expect(service.getPendingKeys()).toEqual([]);
  });
});