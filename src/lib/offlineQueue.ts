// Offline Action Queue with optimistic offline support and auto-retry
import { callRpc } from './supabase';

export interface QueuedAction {
  id: string;
  functionName: string;
  params: Record<string, any>;
  timestamp: number;
  retries: number;
}

const QUEUE_STORAGE_KEY = 'beatout_offline_actions_queue';

class OfflineQueueManager {
  private queue: QueuedAction[] = [];
  private isProcessing = false;
  private listeners: ((status: 'synced' | 'syncing' | 'offline' | 'error', pendingCount: number) => void)[] = [];

  constructor() {
    this.loadQueue();
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.processQueue());
      window.addEventListener('offline', () => this.notifyListeners('offline'));
    }
  }

  private loadQueue() {
    try {
      const data = localStorage.getItem(QUEUE_STORAGE_KEY);
      if (data) {
        this.queue = JSON.parse(data);
      }
    } catch (e) {
      this.queue = [];
    }
  }

  private saveQueue() {
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(this.queue));
    } catch (e) {
      console.error('Failed to save offline queue', e);
    }
  }

  public subscribe(listener: (status: 'synced' | 'syncing' | 'offline' | 'error', pendingCount: number) => void) {
    this.listeners.push(listener);
    listener(this.getStatus(), this.queue.length);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners(status: 'synced' | 'syncing' | 'offline' | 'error') {
    this.listeners.forEach(listener => listener(status, this.queue.length));
  }

  public getStatus(): 'synced' | 'syncing' | 'offline' | 'error' {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return 'offline';
    }
    if (this.isProcessing) return 'syncing';
    if (this.queue.length > 0) return 'syncing';
    return 'synced';
  }

  public getPendingCount(): number {
    return this.queue.length;
  }

  public async enqueueAction(functionName: string, params: Record<string, any>): Promise<any> {
    const action: QueuedAction = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      functionName,
      params,
      timestamp: Date.now(),
      retries: 0
    };

    // If online, attempt direct execution first
    if (typeof navigator === 'undefined' || navigator.onLine) {
      this.notifyListeners('syncing');
      const { data, error } = await callRpc(functionName, params);
      if (!error) {
        this.notifyListeners('synced');
        return data;
      }
      console.warn(`Direct execution failed for ${functionName}, queueing for retry:`, error.message);
    }

    // Otherwise or on network error, add to queue
    this.queue.push(action);
    this.saveQueue();
    this.notifyListeners(navigator.onLine ? 'error' : 'offline');

    // Return optimistic success indicator so UI doesn't stall
    return { queued: true, actionId: action.id };
  }

  public async processQueue() {
    if (this.isProcessing || this.queue.length === 0 || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return;
    }

    this.isProcessing = true;
    this.notifyListeners('syncing');

    const remaining: QueuedAction[] = [];

    for (const action of this.queue) {
      try {
        const { error } = await callRpc(action.functionName, action.params);
        if (error) {
          action.retries += 1;
          if (action.retries < 5) {
            remaining.push(action);
          } else {
            console.error(`Action ${action.id} permanently failed after 5 retries:`, error);
          }
        }
      } catch (err) {
        action.retries += 1;
        remaining.push(action);
        break; // stop processing batch if network broke again
      }
    }

    this.queue = remaining;
    this.saveQueue();
    this.isProcessing = false;
    this.notifyListeners(this.queue.length === 0 ? 'synced' : 'error');
  }
}

export const offlineQueue = new OfflineQueueManager();
