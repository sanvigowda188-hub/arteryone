import type {AppNotification, BloodRequest} from '../types';

export type ArteryEvent =
  | {type: 'NOTIFICATION_CREATED'; payload: {recipientUserIds: string[]; notification: AppNotification}}
  | {type: 'CRITICAL_ALERT'; payload: {request: BloodRequest; hospitalName: string; matchedDonorIds: string[]}}
  | {type: 'REQUEST_UPDATED'; payload: {requestId: string}}
  | {type: 'INVENTORY_UPDATED'; payload: {bloodBankId: string}}
  | {type: 'CAMPAIGN_UPDATED'; payload: {campaignId: string}}
  | {type: 'DATA_CHANGED'; payload: {table: string}};

type Listener = (event: ArteryEvent) => void;

class EventBus {
  private listeners = new Set<Listener>();
  private channel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.channel = new BroadcastChannel('arteryone_realtime_bus');
      this.channel.onmessage = (msg) => {
        if (msg.data && typeof msg.data.type === 'string') {
          this.notifyLocal(msg.data as ArteryEvent);
        }
      };
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: ArteryEvent): void {
    this.notifyLocal(event);
    if (this.channel) {
      try {
        this.channel.postMessage(event);
      } catch {
        // Ignore broadcast errors in restricted frames
      }
    }
  }

  private notifyLocal(event: ArteryEvent): void {
    this.listeners.forEach((fn) => {
      try {
        fn(event);
      } catch {
        // Keep other listeners healthy
      }
    });
  }
}

export const eventBus = new EventBus();
