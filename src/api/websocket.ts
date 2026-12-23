import type {WsConnectionState, WsEquipmentEvent} from '../types/equipment.ts';

interface EquipmentSocketOptions {
  onStateChange: (state: WsConnectionState) => void;
  onEvent: (event: WsEquipmentEvent) => void;
  onReconnectSuccess: () => void;
}

export class EquipmentWebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private retryAttempt = 0;
  private disposed = false;
  private hasConnectedOnce = false;
  private options: EquipmentSocketOptions;

  constructor(options: EquipmentSocketOptions) {
    this.options = options;
  }

  private getUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws/equipment`;
  }

  connect(): void {
    if (this.disposed) return;
    this.clearTimers();

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.options.onStateChange(this.hasConnectedOnce ? 'reconnecting' : 'connecting');

    try {
      const socket = new WebSocket(this.getUrl());
      this.ws = socket;

      socket.onopen = () => {
        if (this.disposed) {
          socket.close();
          return;
        }
        const isReconnect = this.hasConnectedOnce;
        this.hasConnectedOnce = true;
        this.retryAttempt = 0;
        this.options.onStateChange('live');
        if (isReconnect) {
          this.options.onReconnectSuccess();
        }
        this.startHeartbeat();
      };

      socket.onmessage = (msg) => {
        if (this.disposed) return;
        try {
          const payload = JSON.parse(String(msg.data)) as WsEquipmentEvent;
          if (payload && payload.event) {
            this.options.onEvent(payload);
          }
        } catch {
          // Ignore malformed payloads cleanly
        }
      };

      socket.onclose = () => {
        this.clearHeartbeat();
        this.ws = null;
        if (this.disposed) {
          this.options.onStateChange('offline');
          return;
        }
        this.scheduleReconnect();
      };

      socket.onerror = () => {
        // onclose will trigger reconnection with backoff
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  forceReconnect(): void {
    if (this.disposed) return;
    this.retryAttempt = 0;
    this.clearTimers();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connect();
  }

  private startHeartbeat(): void {
    this.clearHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({type: 'ping'}));
        } catch {
          // Socket close handler will reconnect
        }
      }
    }, 25_000);
  }

  private clearHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect(): void {
    this.options.onStateChange('reconnecting');
    const baseDelay = Math.min(15_000, 1000 * 2 ** this.retryAttempt);
    const jitter = Math.floor(Math.random() * 400);
    this.retryAttempt = Math.min(this.retryAttempt + 1, 6);

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, baseDelay + jitter);
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimers();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
