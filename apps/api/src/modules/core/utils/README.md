# Inflight Service - Replacement for `inflight` npm package

This service replaces the deprecated `inflight` npm package with a modern Map + Promise implementation.

## Overview

The `InflightService` prevents duplicate function executions for the same key while a request is already in progress. This is useful for:
- Preventing duplicate API calls
- Caching expensive computations
- Rate limiting function execution
- Avoiding race conditions

## Features

- ✅ **Modern Implementation**: Uses Map + Promise instead of deprecated inflight package
- ✅ **TypeScript Support**: Full type safety and IntelliSense
- ✅ **Decorator Support**: Easy-to-use decorators for method protection
- ✅ **Timeout Support**: Built-in timeout handling for long-running operations
- ✅ **Batch Operations**: Execute multiple operations with individual inflight protection
- ✅ **Monitoring**: Track pending requests and cleanup capabilities
- ✅ **Memory Safe**: Automatic cleanup of completed requests

## Usage

### Basic Service Injection

```typescript
import { Injectable } from '@nestjs/common';
import { InflightService } from '../core/utils/utils.module';

@Injectable()
export class MyService {
  constructor(private readonly inflightService: InflightService) {}

  async expensiveOperation(id: string): Promise<any> {
    return this.inflightService.execute(`expensive:${id}`, async () => {
      // Your expensive operation here
      const result = await this.performExpensiveComputation(id);
      return result;
    });
  }
}
```

### Using Decorators

```typescript
import { Injectable } from '@nestjs/common';
import { InflightService, Inflight, InflightWithTimeout } from '../core/utils/utils.module';

@Injectable()
export class MyService {
  constructor(private readonly inflightService: InflightService) {}

  // Basic inflight protection
  @Inflight((args) => `operation:${args[0]}`)
  async basicOperation(id: string): Promise<any> {
    // This will only execute once per unique ID while in progress
    return await this.performOperation(id);
  }

  // With timeout protection
  @InflightWithTimeout(5000, (args) => `external:${args[0]}`)
  async externalApiCall(url: string): Promise<any> {
    // Times out after 5 seconds
    return await this.fetchFromExternalApi(url);
  }
}
```

### Advanced Usage

```typescript
// Batch operations
const requests = [
  { key: 'task1', fn: () => this.processTask('task1') },
  { key: 'task2', fn: () => this.processTask('task2') },
];

const results = await this.inflightService.executeBatch(requests);

// Monitoring
const pendingCount = this.inflightService.getPendingCount();
const pendingKeys = this.inflightService.getPendingKeys();

// Manual cleanup (usually not needed)
this.inflightService.clearAll();
```

## API Reference

### InflightService Methods

#### `execute<T>(key: string, fn: () => Promise<T>): Promise<T>`
Execute a function with inflight protection.

#### `executeWithTimeout<T>(key: string, fn: () => Promise<T>, timeoutMs: number): Promise<T>`
Execute a function with timeout protection.

#### `executeBatch<T>(requests: Array<{key: string, fn: () => Promise<T>}>): Promise<Array<{key: string, result?: T, error?: Error}>>`
Execute multiple functions with individual inflight protection.

#### `isInFlight(key: string): boolean`
Check if a request is currently in progress.

#### `cancel(key: string): boolean`
Cancel a pending request (removes from tracking).

#### `getPendingCount(): number`
Get the number of currently pending requests.

#### `getPendingKeys(): string[]`
Get all currently pending request keys.

#### `clearAll(): void`
Clear all pending requests (force cleanup).

### Decorators

#### `@Inflight(keyGenerator?: (args: any[]) => string)`
Decorator for method-level inflight protection.

#### `@InflightWithTimeout(timeoutMs: number, keyGenerator?: (args: any[]) => string)`
Decorator with timeout support.

## Key Generation

The key generator function receives the method arguments and should return a unique string identifier:

```typescript
// Simple key based on first argument
@Inflight((args) => `user:${args[0]}`)

// Complex key based on multiple arguments
@Inflight((args) => `${args[0]}:${args[1]}:${JSON.stringify(args[2])}`)

// Default key (if not provided)
// `ClassName.methodName:${JSON.stringify(args)}`
```

## Error Handling

- Failed requests are automatically cleaned up
- Errors are propagated to all waiting callers
- Timeout errors include the key and timeout duration
- Batch operations include both successful results and errors

## Performance Considerations

- Memory usage is minimal - only pending requests are stored
- Automatic cleanup prevents memory leaks
- Keys should be reasonably short for optimal Map performance
- Consider using timeout for external API calls

## Migration from `inflight` package

### Before (with inflight package):
```javascript
const inflight = require('inflight');

function expensiveOperation(id, callback) {
  const key = `expensive:${id}`;
  return inflight(key, callback);
}
```

### After (with InflightService):
```typescript
@Injectable()
export class MyService {
  constructor(private readonly inflightService: InflightService) {}

  async expensiveOperation(id: string): Promise<any> {
    return this.inflightService.execute(`expensive:${id}`, async () => {
      return await this.performOperation(id);
    });
  }
}
```

## Testing

The service includes comprehensive tests covering:
- Basic inflight protection
- Error handling
- Timeout functionality  
- Concurrent request deduplication
- Cleanup and monitoring

Run tests with:
```bash
npm test -- inflight.service.spec.ts
```

## Dependencies Removed

This implementation completely removes:
- `inflight@1.0.6` (deprecated, memory leak issues)
- Transitive dependencies through older `glob` versions

The newer `glob@^10.4.5` is used instead, which doesn't depend on `inflight`.