import { Injectable } from '@nestjs/common';
import { InflightService } from './inflight.service';

/**
 * Decorator to prevent duplicate method calls using inflight protection
 */
export function Inflight(keyGenerator?: (args: any[]) => string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      // Get the inflight service from the instance
      const inflightService: InflightService = this.inflightService;
      
      if (!inflightService) {
        throw new Error(`InflightService must be injected to use @Inflight decorator in ${target.constructor.name}`);
      }

      // Generate inflight key
      const defaultKeyGenerator = (args: any[]) => 
        `${target.constructor.name}.${propertyKey}:${JSON.stringify(args)}`;
      
      const generateKey = keyGenerator || defaultKeyGenerator;
      const key = generateKey(args);

      // Execute with inflight protection
      return inflightService.execute(key, () => originalMethod.apply(this, args));
    };

    return descriptor;
  };
}

/**
 * Decorator to prevent duplicate method calls with timeout
 */
export function InflightWithTimeout(timeoutMs: number, keyGenerator?: (args: any[]) => string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      // Get the inflight service from the instance
      const inflightService: InflightService = this.inflightService;
      
      if (!inflightService) {
        throw new Error(`InflightService must be injected to use @InflightWithTimeout decorator in ${target.constructor.name}`);
      }

      // Generate inflight key
      const defaultKeyGenerator = (args: any[]) => 
        `${target.constructor.name}.${propertyKey}:${JSON.stringify(args)}`;
      
      const generateKey = keyGenerator || defaultKeyGenerator;
      const key = generateKey(args);

      // Execute with inflight protection and timeout
      return inflightService.executeWithTimeout(key, () => originalMethod.apply(this, args), timeoutMs);
    };

    return descriptor;
  };
}

/**
 * Injectable decorator for classes that use inflight decorators
 */
export function InjectInflight<T extends { new (...args: any[]): {} }>(constructor: T) {
  @Injectable()
  class WrappedClass extends constructor {
    constructor(...args: any[]) {
      super(...args);
      
      // Ensure InflightService is available
      const inflightService = args.find(arg => arg instanceof InflightService);
      if (inflightService) {
        (this as any).inflightService = inflightService;
      }
    }
  }
  
  return WrappedClass;
}