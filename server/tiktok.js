// Koneksi TikTok LIVE: connect, auto-reconnect (exponential backoff), normalisasi event.
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';

/** Detik/ms tunggu yang diminta server signing saat rate limit (SignatureRateLimitError.retryAfter). */
export function retryAfterMs(err) {
  const v = Number(err?.retryAfter);
  if (!Number.isFinite(v) || v <= 0) return 0;
  return v > 1000 ? v : v * 1000; // library bisa memberi detik atau ms
}
import { config } from './config.js';

const BACKOFF_MIN_MS = 2000;
const BACKOFF_MAX_MS = 60000;
const DEDUP_WINDOW_MS = 30000;

const firstUrl = (img) => img?.urlList?.[0] || img?.url?.[0] || img?.urls?.[0] || null;

/**
 * Ambil data user dari event mentah. TikTok mengirim dua bentuk skema:
 *  - definisi tipe library (proto v2): user.userId / uniqueId / profilePicture.url[]
 *  - yang terlihat di live asli (29 Nov 2026): user.id / displayId / avatarThumb.urlList[]
 * Keduanya didukung.
 */
export function extractUser(raw) {
  const u = raw?.user ?? raw?.userInfo ?? {};
  const avatarUrl =
    firstUrl(u.profilePicture) ||
    firstUrl(u.avatarThumb) ||
    firstUrl(u.avatarMedium) ||
    firstUrl(u.avatarJpg) ||
    u.profilePictureUrl ||
    null;
  const userId = String(u.userId || u.id || u.idStr || raw?.userId || '');
  const uniqueId = String(u.uniqueId || u.displayId || u.username || '');
  return {
    userId,
    uniqueId: uniqueId || (u.nickname ? String(u.nickname) : ''),
    nickname: String(u.nickname || uniqueId || ''),
    avatarUrl,
  };
}

/** Isi komen: `comment` (skema library) atau `content` (skema live asli). */
export function extractComment(raw) {
  return String(raw?.comment ?? raw?.content ?? '');
}

/**
 * Normalisasi event gift. Mendukung skema proto (giftDetails.diamondCount/giftName/giftType)
 * dan variasi lain (gift.*, extendedGiftInfo.*). Gift streak (giftType 1 / combo) dikirim
 * berulang selama streak berjalan → hanya dihitung saat repeatEnd (kalau tidak, dobel).
 * @returns {{ giftId, name, diamonds, count, final: boolean }}
 */
export function extractGift(raw) {
  const d = raw?.giftDetails ?? raw?.gift ?? raw?.extendedGiftInfo ?? {};
  const diamonds = Number(d.diamondCount ?? d.diamond_count ?? raw?.diamondCount ?? 0) || 0;
  const giftType = Number(d.giftType ?? d.type ?? raw?.giftType ?? 0);
  const streakable = giftType === 1 || d.combo === true;
  const repeatEnd = raw?.repeatEnd === true || Number(raw?.repeatEnd) === 1;
  const count = Math.max(1, Number(raw?.repeatCount || raw?.comboCount || 1) || 1);
  const img = d.giftImage ?? d.image ?? d.icon;
  return {
    imageUrl: img?.urlList?.[0] || img?.url?.[0] || img?.urls?.[0] || null,
    giftId: String(raw?.giftId ?? d.id ?? ''),
    name: String(d.giftName ?? d.name ?? raw?.giftName ?? 'Gift'),
    diamonds,
    count,
    final: !streakable || repeatEnd,
  };
}

/** Jumlah like dalam satu event: `likeCount` (library) atau `count` (skema lain). */
export function extractLikeCount(raw) {
  const n = Number(raw?.likeCount ?? raw?.count ?? raw?.likeCnt ?? 1);
  return Number.isFinite(n) && n > 0 ? n : 1;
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
      ...(config.eulerApiKey ? { signApiKey: config.eulerApiKey } : {}),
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
      const wait = retryAfterMs(err);
      this.setStatus({ tiktok: 'error', error: wait ? `${msg} (rate limit, tunggu ${Math.ceil(wait / 1000)} dtk)` : msg });
      this.scheduleReconnect(wait);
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

  scheduleReconnect(minWaitMs = 0) {
    if (!this.wantConnected) return;
    clearTimeout(this.retryTimer);
    // hormati retry-after dari server signing, kalau lebih lama dari backoff biasa
    const wait = Math.max(this.retryMs, minWaitMs);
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
      this.emit('chat', { user: extractUser(data), comment: extractComment(data) });
    });

    conn.on(WebcastEvent.LIKE, (data) => {
      this.logRaw('like', data);
      this.status.lastEventAt = Date.now();
      const count = extractLikeCount(data);
      this.emit('like', { user: extractUser(data), count });
    });

    // penonton masuk live → komentator menyapa (game tidak berubah)
    conn.on(WebcastEvent.MEMBER, (data) => {
      this.logRaw('member', data);
      this.status.lastEventAt = Date.now();
      this.emit('member', { user: extractUser(data) });
    });

    let giftRawLogged = 0;
    conn.on(WebcastEvent.GIFT, (data) => {
      this.logRaw('gift', data);
      // skema gift belum diverifikasi di live asli → simpan 10 event mentah pertama untuk dicek
      if (giftRawLogged < 10) {
        giftRawLogged++;
        try {
          fs.appendFileSync(path.join(config.dataDir, 'raw-gifts.log'), JSON.stringify({ t: Date.now(), data }, (_k, v) => (typeof v === 'bigint' ? String(v) : v)) + '\n');
        } catch {}
      }
      const msgId = data?.common?.msgId ? String(data.common.msgId) : null;
      const gift = extractGift(data);
      if (!gift.final) return; // streak masih berjalan
      if (this.isDuplicate(msgId)) return;
      this.status.lastEventAt = Date.now();
      this.emit('gift', { user: extractUser(data), gift });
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
