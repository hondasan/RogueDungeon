import Peer, { type DataConnection } from 'peerjs';
import type { NetMessage } from '../game/types';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function peerIdFromCode(code: string): string {
  return `rogue2d-${code.trim().toUpperCase()}`;
}

export class PeerManager {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  public role: 'none' | 'host' | 'guest' = 'none';
  public roomCode = '';
  public isConnected = false;

  public onMessage: ((msg: NetMessage) => void) | null = null;
  public onPeerJoined: (() => void) | null = null;
  public onDisconnected: ((reason: string) => void) | null = null;

  public hostRoom(): Promise<string> {
    this.destroy();
    this.role = 'host';
    this.roomCode = generateRoomCode();
    const id = peerIdFromCode(this.roomCode);

    return new Promise((resolve, reject) => {
      const peer = new Peer(id, { debug: 1 });
      this.peer = peer;

      const timer = window.setTimeout(() => {
        reject(new Error('P2Pサーバーへの接続がタイムアウトしました。'));
      }, 12000);

      peer.on('open', () => {
        window.clearTimeout(timer);
        resolve(this.roomCode);
      });

      peer.on('connection', (connection) => {
        if (this.conn && this.conn.open) {
          connection.close();
          return;
        }
        this.bindConnection(connection, true);
      });

      peer.on('error', (err) => {
        window.clearTimeout(timer);
        reject(new Error(`通信エラー: ${err.message || err.type}`));
      });
    });
  }

  public joinRoom(code: string): Promise<void> {
    this.destroy();
    this.role = 'guest';
    this.roomCode = code.trim().toUpperCase();
    const targetId = peerIdFromCode(this.roomCode);

    return new Promise((resolve, reject) => {
      const peer = new Peer({ debug: 1 });
      this.peer = peer;

      const timer = window.setTimeout(() => {
        reject(new Error('ルームが見つからないか、接続がタイムアウトしました。'));
      }, 14000);

      peer.on('open', () => {
        const conn = peer.connect(targetId, { reliable: true });
        this.bindConnection(conn, false, () => {
          window.clearTimeout(timer);
          resolve();
        });
      });

      peer.on('error', (err) => {
        window.clearTimeout(timer);
        reject(new Error(`接続に失敗しました: ${err.message || err.type}`));
      });
    });
  }

  private bindConnection(
    conn: DataConnection,
    isHostSide: boolean,
    onOpenExtra?: () => void
  ): void {
    this.conn = conn;
    conn.on('open', () => {
      this.isConnected = true;
      if (isHostSide) {
        this.onPeerJoined?.();
      }
      onOpenExtra?.();
    });

    conn.on('data', (data) => {
      if (data && typeof data === 'object') {
        this.onMessage?.(data as NetMessage);
      }
    });

    conn.on('close', () => {
      this.isConnected = false;
      this.onDisconnected?.('相手との接続が切れました。');
    });

    conn.on('error', () => {
      this.isConnected = false;
      this.onDisconnected?.('P2P通信エラーが発生しました。');
    });
  }

  public send(msg: NetMessage): void {
    if (this.conn && this.conn.open) {
      this.conn.send(msg);
    }
  }

  public destroy(): void {
    this.isConnected = false;
    this.role = 'none';
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}
