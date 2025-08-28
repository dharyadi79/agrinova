import { PanenRepository } from '../storage/repositories/panenRepository';
import { PanenSyncService } from './panenSyncService';
import { StorageService } from '../storage/storageService';
import NetInfo from '@react-native-community/netinfo';
import { AppState, AppStateStatus } from 'react-native';

export interface UploadTask {
  id: string;
  type: 'PANEN' | 'GATE_CHECK' | 'APPROVAL';
  entityId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  priority: number;
  createdAt: string;
  scheduledAt?: string;
  retryCount: number;
  maxRetries: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  lastError?: string;
  estimatedSize: number; // in bytes
}

export class UploadQueue {
  private static instance: UploadQueue;
  private panenRepository: PanenRepository;
  private panenSyncService: PanenSyncService;
  private isProcessing = false;
  private processingInterval?: NodeJS.Timeout;
  private retryInterval?: NodeJS.Timeout;
  private appStateSubscription?: any;
  private networkSubscription?: any;
  private isOnline = false;
  private isAppActive = true;

  private constructor() {
    this.panenRepository = PanenRepository.getInstance();
    this.panenSyncService = PanenSyncService.getInstance();
  }

  static getInstance(): UploadQueue {
    if (!UploadQueue.instance) {
      UploadQueue.instance = new UploadQueue();
    }
    return UploadQueue.instance;
  }

  async initialize(): Promise<void> {
    await this.setupNetworkListener();
    await this.setupAppStateListener();
    await this.startProcessing();
    
    console.log('Upload queue initialized');
  }

  private async setupNetworkListener(): Promise<void> {
    // Initial network status
    const networkState = await NetInfo.fetch();
    this.isOnline = networkState.isConnected && networkState.isInternetReachable;

    // Listen for network changes
    this.networkSubscription = NetInfo.addEventListener((state) => {
      const wasOnline = this.isOnline;
      this.isOnline = state.isConnected && state.isInternetReachable;

      console.log(`Network status changed: ${this.isOnline ? 'online' : 'offline'}`);

      // If we just came online, process the queue
      if (!wasOnline && this.isOnline) {
        this.processQueue();
      }
    });
  }

  private setupAppStateListener(): void {
    this.appStateSubscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      const wasActive = this.isAppActive;
      this.isAppActive = nextAppState === 'active';

      console.log(`App state changed: ${nextAppState}`);

      // If app becomes active and we're online, process the queue
      if (!wasActive && this.isAppActive && this.isOnline) {
        this.processQueue();
      }

      // If app goes to background, save current state
      if (wasActive && !this.isAppActive) {
        this.saveUploadState();
      }
    });
  }

  private async startProcessing(): Promise<void> {
    // Process queue every 30 seconds when app is active and online
    this.processingInterval = setInterval(async () => {
      if (this.isAppActive && this.isOnline && !this.isProcessing) {
        await this.processQueue();
      }
    }, 30 * 1000);

    // Retry failed items every 5 minutes
    this.retryInterval = setInterval(async () => {
      if (this.isAppActive && this.isOnline) {
        await this.retryFailedItems();
      }
    }, 5 * 60 * 1000);

    // Initial processing
    if (this.isOnline) {
      await this.processQueue();
    }
  }

  async processQueue(): Promise<void> {
    if (this.isProcessing || !this.isOnline) {
      return;
    }

    this.isProcessing = true;
    console.log('Processing upload queue...');

    try {
      // Get pending panen sync items
      const panenItems = await this.panenRepository.getPendingSyncQueue();
      
      if (panenItems.length === 0) {
        console.log('No items in upload queue');
        return;
      }

      console.log(`Processing ${panenItems.length} items from upload queue`);

      // Process items in priority order
      for (const item of panenItems) {
        if (!this.isOnline) {
          console.log('Lost network connection, stopping queue processing');
          break;
        }

        await this.processUploadItem(item);
        
        // Small delay between items to prevent overwhelming the server
        await this.delay(500);
      }

      // Update upload statistics
      await this.updateUploadStatistics();

    } catch (error) {
      console.error('Error processing upload queue:', error);
    } finally {
      this.isProcessing = false;
      console.log('Upload queue processing completed');
    }
  }

  private async processUploadItem(item: any): Promise<void> {
    try {
      console.log(`Processing upload item: ${item.action} for ${item.panenId}`);

      // Update status to processing
      await this.panenRepository.updateSyncQueueItem(item.id, {
        status: 'PROCESSING',
      });

      // Process through panen sync service
      await this.panenSyncService.syncPendingPanen();

    } catch (error) {
      console.error(`Failed to process upload item ${item.id}:`, error);
      
      // Update with error info
      await this.panenRepository.updateSyncQueueItem(item.id, {
        status: 'FAILED',
        retryCount: item.retryCount + 1,
        lastError: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  private async retryFailedItems(): Promise<void> {
    try {
      const failedItems = await this.panenRepository.getPendingSyncQueue();
      const retriableItems = failedItems.filter(
        item => item.status === 'FAILED' && item.retryCount < item.maxRetries
      );

      if (retriableItems.length === 0) {
        return;
      }

      console.log(`Retrying ${retriableItems.length} failed upload items`);

      for (const item of retriableItems) {
        // Reset status to pending for retry
        await this.panenRepository.updateSyncQueueItem(item.id, {
          status: 'PENDING',
        });
      }

      // Process the retried items
      await this.processQueue();

    } catch (error) {
      console.error('Error retrying failed upload items:', error);
    }
  }

  // Manual queue operations
  async addPanenToQueue(panenId: string, action: 'CREATE' | 'UPDATE' | 'DELETE', priority = 1): Promise<void> {
    const panen = await this.panenRepository.getPanenById(panenId);
    if (!panen) {
      throw new Error(`Panen ${panenId} not found`);
    }

    await this.panenRepository.addToSyncQueue(panenId, action, panen);
    
    // If online, process immediately for high priority items
    if (this.isOnline && priority > 2) {
      setImmediate(() => this.processQueue());
    }
  }

  async cancelUpload(panenId: string): Promise<void> {
    const queueItems = await this.panenRepository.getPendingSyncQueue();
    const targetItem = queueItems.find(item => item.panenId === panenId);

    if (targetItem && targetItem.status === 'PENDING') {
      await this.panenRepository.updateSyncQueueItem(targetItem.id, {
        status: 'CANCELLED',
      });
      console.log(`Cancelled upload for panen ${panenId}`);
    }
  }

  async retryUpload(panenId: string): Promise<void> {
    const queueItems = await this.panenRepository.getPendingSyncQueue();
    const targetItem = queueItems.find(item => item.panenId === panenId);

    if (targetItem && (targetItem.status === 'FAILED' || targetItem.status === 'CANCELLED')) {
      await this.panenRepository.updateSyncQueueItem(targetItem.id, {
        status: 'PENDING',
        retryCount: 0,
        lastError: undefined,
      });
      
      if (this.isOnline) {
        setImmediate(() => this.processQueue());
      }
      
      console.log(`Retrying upload for panen ${panenId}`);
    }
  }

  async clearCompletedItems(): Promise<void> {
    // This would be implemented to clean up old completed items
    // from the sync queue to prevent database growth
  }

  // Upload progress and statistics
  async getUploadStatistics(): Promise<{
    pending: number;
    processing: number;
    completed: number;
    failed: number;
    totalSize: number;
  }> {
    const queueItems = await this.panenRepository.getPendingSyncQueue();
    
    return {
      pending: queueItems.filter(item => item.status === 'PENDING').length,
      processing: queueItems.filter(item => item.status === 'PROCESSING').length,
      completed: 0, // Completed items are removed from queue
      failed: queueItems.filter(item => item.status === 'FAILED').length,
      totalSize: 0, // Would calculate based on estimated sizes
    };
  }

  async getQueueStatus(): Promise<{
    isProcessing: boolean;
    isOnline: boolean;
    nextProcessingTime?: string;
    itemsInQueue: number;
  }> {
    const queueItems = await this.panenRepository.getPendingSyncQueue();
    
    return {
      isProcessing: this.isProcessing,
      isOnline: this.isOnline,
      itemsInQueue: queueItems.length,
    };
  }

  // Background upload optimization
  async optimizeUploadSchedule(): Promise<void> {
    // Implement smart scheduling based on:
    // - Network conditions (WiFi vs cellular)
    // - Battery level
    // - App usage patterns
    // - Time of day
    
    const queueItems = await this.panenRepository.getPendingSyncQueue();
    
    // Prioritize WiFi uploads
    const networkState = await NetInfo.fetch();
    const isWiFi = networkState.type === 'wifi';
    
    if (isWiFi) {
      // Process all items when on WiFi
      await this.processQueue();
    } else {
      // On cellular, only process high priority items
      const highPriorityItems = queueItems.filter(item => item.priority >= 3);
      if (highPriorityItems.length > 0) {
        await this.processQueue();
      }
    }
  }

  private async updateUploadStatistics(): Promise<void> {
    const stats = await this.getUploadStatistics();
    await StorageService.setItem('upload_queue_stats', {
      ...stats,
      lastUpdated: new Date().toISOString(),
    });
  }

  private async saveUploadState(): Promise<void> {
    const state = {
      isProcessing: this.isProcessing,
      lastProcessedAt: new Date().toISOString(),
    };
    
    await StorageService.setItem('upload_queue_state', state);
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Cleanup and shutdown
  destroy(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
    }
    
    if (this.retryInterval) {
      clearInterval(this.retryInterval);
    }
    
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
    }
    
    if (this.networkSubscription) {
      this.networkSubscription();
    }
    
    console.log('Upload queue destroyed');
  }

  // Bandwidth management
  async adjustUploadRate(): Promise<void> {
    const networkState = await NetInfo.fetch();
    
    // Adjust processing delay based on connection type
    let processingDelay = 500; // Default delay between items
    
    switch (networkState.type) {
      case 'wifi':
        processingDelay = 200; // Faster on WiFi
        break;
      case 'cellular':
        if (networkState.details?.cellularGeneration === '3g') {
          processingDelay = 2000; // Slower on 3G
        } else {
          processingDelay = 1000; // Medium on 4G/5G
        }
        break;
      default:
        processingDelay = 1000;
    }
    
    // Store for use in processQueue
    await StorageService.setItem('upload_processing_delay', processingDelay);
  }
}