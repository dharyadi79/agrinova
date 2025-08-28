/**
 * EventEmitter utility for domain event handling
 * Supports typed event handling for domain-driven architecture
 */

type EventListener<T = any> = (data: T) => void;

export class EventEmitter {
  private listeners: Map<string, EventListener[]> = new Map();

  /**
   * Subscribe to an event
   */
  on<T = any>(event: string, listener: EventListener<T>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }

    const eventListeners = this.listeners.get(event)!;
    eventListeners.push(listener);

    // Return unsubscribe function
    return () => {
      const index = eventListeners.indexOf(listener);
      if (index > -1) {
        eventListeners.splice(index, 1);
      }
    };
  }

  /**
   * Subscribe to an event (one-time only)
   */
  once<T = any>(event: string, listener: EventListener<T>): void {
    const unsubscribe = this.on(event, (data: T) => {
      listener(data);
      unsubscribe();
    });
  }

  /**
   * Emit an event
   */
  emit<T = any>(event: string, data: T): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      // Create a copy of listeners to avoid issues if listeners are modified during iteration
      const listenersCopy = [...eventListeners];
      listenersCopy.forEach(listener => {
        try {
          listener(data);
        } catch (error) {
          console.error(`Error in event listener for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Remove all listeners for an event
   */
  removeAllListeners(event: string): void {
    this.listeners.delete(event);
  }

  /**
   * Remove a specific listener
   */
  removeListener<T = any>(event: string, listener: EventListener<T>): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      const index = eventListeners.indexOf(listener);
      if (index > -1) {
        eventListeners.splice(index, 1);
      }
    }
  }

  /**
   * Get the number of listeners for an event
   */
  listenerCount(event: string): number {
    const eventListeners = this.listeners.get(event);
    return eventListeners ? eventListeners.length : 0;
  }

  /**
   * Get all event names that have listeners
   */
  eventNames(): string[] {
    return Array.from(this.listeners.keys());
  }

  /**
   * Clear all listeners
   */
  clear(): void {
    this.listeners.clear();
  }
}

// Create a global event emitter instance for the app
export const globalEventEmitter = new EventEmitter();