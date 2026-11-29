// LikePower: mengubah paket like TikTok (teragregasi, ±5 dtk sekali, maks ±15) menjadi
// tenaga yang mulus per pesawat (lihat reports/Riset MVP 2 Pixel Jet War.md):
//  1. Aliran: tiap paket dialirkan merata selama LIKE_FLOW_MS (2 like pertama langsung,
//     supaya ada feedback instan) → ammo tidak habis lalu diam menunggu paket berikutnya.
//  2. Intensitas: like/detik dalam jendela TAP_WINDOW_MS → interval tembak 400 → 300 ms.
//  3. Meter overdrive: like yang mengalir mengisi meter dengan diminishing returns per jendela
//     (1–10 = 100%, 11–20 = 50%, >20 = 0) → satu orang tidak bisa mendominasi dengan spam.
import { CONFIG } from './config.js';

export class LikePower {
  constructor() {
    this.chunks = []; // { left, rate } like yang masih mengalir (rate = like/ms)
    this.events = []; // { t, n } paket mentah, untuk menghitung intensitas
    this.carry = 0; // pecahan like yang belum jadi bilangan bulat
    this.meter = 0; // 0..OVERDRIVE_FULL
    this.winStart = 0;
    this.winLikes = 0;
    this.lastLikeAt = -Infinity;
  }

  /** Paket like masuk. Kembalikan jumlah like yang langsung dilepas (feedback instan). */
  add(n, now) {
    n = Math.max(1, Math.floor(Number(n) || 1));
    this.events.push({ t: now, n });
    this.lastLikeAt = now;
    const instant = Math.min(n, CONFIG.LIKE_INSTANT);
    const rest = n - instant;
    if (rest > 0) this.chunks.push({ left: rest, rate: rest / CONFIG.LIKE_FLOW_MS });
    this.credit(instant, now);
    return instant;
  }

  /** Like per detik (dibatasi TAP_RATE_CAP) dari paket dalam jendela terakhir. */
  rate(now) {
    const from = now - CONFIG.TAP_WINDOW_MS;
    while (this.events.length && this.events[0].t < from) this.events.shift();
    let sum = 0;
    for (const e of this.events) sum += e.n;
    return Math.min(CONFIG.TAP_RATE_CAP, sum / (CONFIG.TAP_WINDOW_MS / 1000));
  }

  /** Interval tembak: lambat di ≤ TAP_RATE_SLOW, cepat di ≥ TAP_RATE_FAST, linear di antaranya. */
  fireInterval(now) {
    const r = this.rate(now);
    const k = Math.max(0, Math.min(1, (r - CONFIG.TAP_RATE_SLOW) / (CONFIG.TAP_RATE_FAST - CONFIG.TAP_RATE_SLOW)));
    return CONFIG.FIRE_INTERVAL_MS + (CONFIG.FIRE_INTERVAL_FAST_MS - CONFIG.FIRE_INTERVAL_MS) * k;
  }

  /** Jalankan aliran; kembalikan jumlah like (bulat) yang dilepas tick ini. */
  update(dtMs, now) {
    let out = this.carry;
    for (const c of this.chunks) {
      const take = Math.min(c.left, c.rate * dtMs);
      c.left -= take;
      out += take;
    }
    if (this.chunks.length && this.chunks[0].left <= 1e-9) this.chunks = this.chunks.filter((c) => c.left > 1e-9);
    const whole = Math.floor(out + 1e-9);
    this.carry = out - whole;
    if (whole > 0) this.credit(whole, now);

    // meter meluruh pelan kalau lama tidak ada like — kecuali sudah penuh (laser siap
    // menunggu target tidak boleh hilang)
    if (now - this.lastLikeAt > CONFIG.OVERDRIVE_DECAY_AFTER_MS && this.meter > 0 && !this.full) {
      this.meter = Math.max(0, this.meter * (1 - CONFIG.OVERDRIVE_DECAY_PER_S * (dtMs / 1000)));
    }
    return whole;
  }

  /** Isi meter dengan diminishing returns per jendela LIKE_DR_WINDOW_MS. */
  credit(n, now) {
    if (now - this.winStart >= CONFIG.LIKE_DR_WINDOW_MS) {
      this.winStart = now;
      this.winLikes = 0;
    }
    for (let i = 0; i < n; i++) {
      this.winLikes += 1;
      const pts = this.winLikes <= CONFIG.LIKE_DR_FULL ? 1 : this.winLikes <= CONFIG.LIKE_DR_HALF ? 0.5 : 0;
      this.meter = Math.min(CONFIG.OVERDRIVE_FULL * 1.5, this.meter + pts);
    }
  }

  get full() {
    return this.meter >= CONFIG.OVERDRIVE_FULL;
  }

  /** Pakai meter untuk satu overdrive; sisa disimpan maks OVERDRIVE_CARRY × penuh. */
  consume() {
    this.meter = Math.min(this.meter - CONFIG.OVERDRIVE_FULL, CONFIG.OVERDRIVE_FULL * CONFIG.OVERDRIVE_CARRY);
  }

  get fraction() {
    return Math.max(0, Math.min(1, this.meter / CONFIG.OVERDRIVE_FULL));
  }
}
