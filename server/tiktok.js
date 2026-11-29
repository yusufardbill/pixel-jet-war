// Koneksi TikTok LIVE: connect, auto-reconnect (exponential backoff), normalisasi event.
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { config } from './config.js';

const BACKOFF_MIN_MS = 2000;
const BACKOFF_MAX_MS = 60000;
const DEDUP_WINDOW_MS = 30000;

/** Ambil data user yang relevan dari event mentah (v2: data.user = proto User). */
export function extractUser(raw) {
  const u = raw?.user ?? {};
  const avatarUrl =
    u.profilePicture?.url?.[0] ||
    u.profilePicture?.urls?.[0] ||
    u.avatarThumb?.url?.[0] ||
    u.profilePictureUrl ||
    null;
  return {
    userId: String(u.userId ?? u.id ?? u.uniqueId ?? ''),
    uniqueId: String(u.uniqueId ?? ''),
    nickname: String(u.nickname ?? u.uniqueId ?? ''),
    avatarUrl,
  };
}

export class TikTokBridge extends EventEmitter {
  constructor() {
    super();
    this.username = config.tiktokUsername;
    this.conn = null;
    this.status = { tiktok: 'disconnected', username: this.username };
    this.wantConnected = false;
    this.retryMs = BACKOFF_MIN_MS;
    this.retryTimer = null;
    this.seenMsg = new Map(); // msgId → ts
    this.rawLog = config.debugRaw
      ? fs.createWriteStream(path.join(config.dataDir, 'raw-events.log'), { flags: 'a' })
      : null;
  }

  setStatus(patch) {
    this.status = { ...this.status, ...patch, username: this.username };
    this.emit('status', this.status);
  }

  setUsername(name) {
    const clean = String(name || '').trim().replace(/^@/, '');
    if (!clean) return;
    this.username = clean;
    this.setStatus({});
  }

  async connect() {
    if (!this.username) {
      this.setStatus({ tiktok: 'error', error: 'TIKTOK_USERNAME kosong' });
      return;
    }
    this.wantConnected = true;
    clearTimeout(this.retryTimer);
    await this.teardown();
    this.setStatus({ tiktok: 'connecting', error: undefined });

    const conn = new TikTokLiveConnection(this.username, {
      processInitialData: false,
      enableExtendedGiftInfo: false,
      fetchRoomInfoOnConnect: true,
    });
    this.conn = conn;
    this.bindEvents(conn);

    try {
      const state = await conn.connect();
      if (this.conn !== conn) return; // superseded
      this.retryMs = BACKOFF_MIN_MS;
      this.setStatus({ tiktok: 'connected', roomId: state?.roomId, error: undefined, nextRetryAt: undefined });
      console.log(`[tiktok] connected @${this.username} room=${state?.roomId}`);
    } catch (err) {
      if (this.conn !== conn) return;
      const msg = err?.message || String(err);
      console.warn(`[tiktok] connect gagal: ${msg}`);
      this.setStatus({ tiktok: 'error', error: msg });
      this.scheduleReconnect();
    }
  }

  async disconnect() {
    this.wantConnected = false;
    clearTimeout(this.retryTimer);
    await this.teardown();
    this.setStatus({ tiktok: 'disconnected', roomId: undefined, error: undefined, nextRetryAt: undefined });
  }

  async teardown() {
    const c = this.conn;
    this.conn = null;
    if (!c) return;
    c.removeAllListeners?.();
    try {
      await c.disconnect();
    } catch {}
  }

  scheduleReconnect() {
    if (!this.wantConnected) return;
    clearTimeout(this.retryTimer);
    const wait = this.retryMs;
    this.retryMs = Math.min(this.retryMs * 2, BACKOFF_MAX_MS);
    console.log(`[tiktok] reconnect dalam ${wait / 1000}s`);
    this.setStatus({ tiktok: 'connecting', nextRetryAt: Date.now() + wait });
    this.retryTimer = setTimeout(() => this.connect(), wait);
  }

  isDuplicate(msgId) {
    if (!msgId) return false;
    const now = Date.now();
    if (this.seenMsg.size > 5000) {
      for (const [id, ts] of this.seenMsg) if (now - ts > DEDUP_WINDOW_MS) this.seenMsg.delete(id);
    }
    const prev = this.seenMsg.get(msgId);
    this.seenMsg.set(msgId, now);
    return prev !== undefined && now - prev < DEDUP_WINDOW_MS;
  }

  logRaw(kind, data) {
    if (!this.rawLog) return;
    try {
      this.rawLog.write(JSON.stringify({ t: Date.now(), kind, data }) + '\n');
    } catch {}
  }

  bindEvents(conn) {
    conn.on(WebcastEvent.CHAT, (data) => {
      this.logRaw('chat', data);
      const msgId = data?.common?.msgId ? String(data.common.msgId) : null;
      if (this.isDuplicate(msgId)) return;
      this.status.lastEventAt = Date.now();
      this.emit('chat', { user: extractUser(data), comment: String(data?.comment ?? '') });
    });

    conn.on(WebcastEvent.LIKE, (data) => {
      this.logRaw('like', data);
      this.status.lastEventAt = Date.now();
      const count = Math.max(1, Number(data?.likeCount) || 1);
      this.emit('like', { user: extractUser(data), count });
    });

    conn.on(WebcastEvent.STREAM_END, () => {
      if (this.conn !== conn) return;
      console.log('[tiktok] stream end');
      this.setStatus({ tiktok: 'disconnected', error: 'stream ended' });
      this.scheduleReconnect();
    });

    conn.on(ControlEvent.DISCONNECTED, () => {
      if (this.conn !== conn) return;
      console.log('[tiktok] disconnected');
      this.setStatus({ tiktok: 'disconnected' });
      this.scheduleReconnect();
    });

    conn.on(ControlEvent.ERROR, (err) => {
      if (this.conn !== conn) return;
      const msg = err?.info || err?.message || String(err?.exception ?? err);
      console.warn('[tiktok] error:', msg);
      this.setStatus({ error: String(msg).slice(0, 300) });
    });
  }
}
