// Host karakter "PixelByte": PNGtuber pixel yang mulutnya ikut suara komentator (TTS).
//
// Suara Web Speech tidak bisa dianalisis volumenya (bukan bagian Web Audio), jadi gerak mulut
// diperkirakan dari teks: huruf vokal = mulut terbuka, konsonan/spasi = tertutup, mengikuti
// kecepatan bicara. Kalau browser mengirim event `boundary` (posisi kata), jadwal disinkronkan ulang.
//
// Sprite sheet: public/assets/host/pixelbyte.png — 4 frame 62×91 (tertutup, setengah, terbuka, kedip).
// Sumber & cara membuat ulang: host_char/tools/.

export const HOST_FRAME_W = 62;
export const HOST_FRAME_H = 91;
export const MOUTH = { CLOSED: 0, HALF: 1, OPEN: 2, BLINK: 3 };

const CHARS_PER_SEC = 14; // perkiraan kecepatan TTS Indonesia pada rate 1.0
const OPEN_VOWELS = /[aoàáâäòóôö]/;
const HALF_VOWELS = /[eiuèéêëìíîïùúûü]/;
const PAUSE = /[\s.,!?…:;—–-]/;

/**
 * Frame mulut untuk posisi bicara tertentu (murni, mudah dites).
 * @param text   kalimat yang diucapkan
 * @param ms     lama bicara sejak posisi `fromChar`
 * @param rate   kecepatan TTS (1 = normal)
 * @param fromChar indeks karakter awal (dari event boundary)
 */
export function mouthAt(text, ms, rate = 1, fromChar = 0) {
  const cps = CHARS_PER_SEC * Math.max(0.5, rate);
  const i = fromChar + Math.floor((ms / 1000) * cps);
  if (i >= text.length) {
    // TTS masih bicara padahal perkiraan teks sudah habis (jeda koma, angka dibaca panjang):
    // lanjut "ngoceh" generik sampai onend datang.
    return [MOUTH.HALF, MOUTH.OPEN, MOUTH.HALF, MOUTH.CLOSED][Math.floor(ms / 90) % 4];
  }
  const c = text[i].toLowerCase();
  if (PAUSE.test(c)) return MOUTH.CLOSED;
  if (OPEN_VOWELS.test(c)) return MOUTH.OPEN;
  if (HALF_VOWELS.test(c)) return MOUTH.HALF;
  // konsonan setelah vokal: mulut belum sempat menutup penuh (mis. "an", "ar")
  const prev = (text[i - 1] || ' ').toLowerCase();
  if (OPEN_VOWELS.test(prev) || HALF_VOWELS.test(prev)) return MOUTH.HALF;
  return MOUTH.CLOSED;
}

export const HOST_DEFAULTS = { enabled: true, pos: 'br', scale: 3, subtitle: true };

export class Host {
  constructor({ src = '/assets/host/pixelbyte.png', clock = () => performance.now(), random = Math.random } = {}) {
    this.clock = clock;
    this.random = random;
    this.settings = { ...HOST_DEFAULTS };
    this.talk = null; // { text, rate, start, fromChar }
    this.subtitle = null; // { text, until }
    this.nextBlink = clock() + 2000;
    this.blinkUntil = 0;
    this.img = null;
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => (this.img = img);
      img.src = src;
    }
  }

  apply(s = {}) {
    for (const [k, v] of Object.entries(s)) if (v !== undefined) this.settings[k] = v;
  }

  // ---- dipanggil dari voice.js ----
  speakStart(text, rate = 1) {
    const now = this.clock();
    this.talk = { text: String(text || ''), rate, start: now, fromChar: 0 };
    this.subtitle = { text: this.talk.text, until: Infinity };
  }

  boundary(charIndex) {
    if (!this.talk || !Number.isFinite(charIndex)) return;
    this.talk.fromChar = charIndex;
    this.talk.start = this.clock();
  }

  speakEnd() {
    this.talk = null;
    if (this.subtitle) this.subtitle.until = this.clock() + 1200;
  }

  /** Frame yang sedang tampil (0..3). */
  frame(now = this.clock()) {
    if (this.talk) return mouthAt(this.talk.text, now - this.talk.start, this.talk.rate, this.talk.fromChar);
    if (now >= this.nextBlink) {
      this.blinkUntil = now + 130;
      // sesekali kedip dua kali
      this.nextBlink = now + (this.random() < 0.2 ? 260 : 3500 + this.random() * 1500);
    }
    return now < this.blinkUntil ? MOUTH.BLINK : MOUTH.CLOSED;
  }

  /** Gambar host + subtitle. Area game 1080×1920, `safe` = batas arena dari CONFIG. */
  draw(ctx, safe, { W, H, font } = {}) {
    const s = this.settings;
    if (!s.enabled || !this.img) return;
    const now = this.clock();
    const f = this.frame(now);
    const sc = Math.max(1, Math.min(6, Math.round(s.scale) || 3));
    const w = HOST_FRAME_W * sc;
    const h = HOST_FRAME_H * sc;
    const right = s.pos === 'br' || s.pos === 'tr';
    const bottom = s.pos === 'br' || s.pos === 'bl';
    const x = right ? W - safe.right - w : safe.left;
    // napas pelan saat diam, sedikit "loncat" saat mulut terbuka lebar
    const bob = this.talk ? (f === MOUTH.OPEN ? -sc : 0) : Math.round(Math.sin(now / 700) * 0.6) * sc;
    const y = (bottom ? safe.bottom - h : safe.top) + bob;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.img, f * HOST_FRAME_W, 0, HOST_FRAME_W, HOST_FRAME_H, Math.round(x), Math.round(y), w, h);
    ctx.restore();

    if (s.subtitle && this.subtitle && now < this.subtitle.until) {
      this.drawBubble(ctx, this.subtitle.text, { x, y, w, h, right, bottom, W, font, now });
    } else if (this.subtitle && now >= this.subtitle.until) {
      this.subtitle = null;
    }
  }

  drawBubble(ctx, text, { x, y, w, h, right, bottom, W, font }) {
    const size = 40;
    const pad = 16;
    const maxW = Math.min(560, W - w - 80);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = `${size}px ${font}`;
    const lines = wrap(ctx, text, maxW - pad * 2).slice(0, 3);
    const bw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2);
    const bh = lines.length * size + pad * 2 - 6;
    // di samping kepala host, ekor menunjuk ke host
    const bx = right ? x - bw - 18 : x + w + 18;
    const headY = y + h * 0.28;
    const by = Math.round(bottom ? Math.max(y, headY - bh / 2) : headY - bh / 2);
    ctx.fillStyle = 'rgba(11,16,38,0.88)';
    ctx.fillRect(Math.round(bx), by, Math.round(bw), Math.round(bh));
    ctx.strokeStyle = '#b14dff';
    ctx.lineWidth = 4;
    ctx.strokeRect(Math.round(bx) + 2, by + 2, Math.round(bw) - 4, Math.round(bh) - 4);
    // ekor pixel
    ctx.fillStyle = '#b14dff';
    for (let i = 0; i < 3; i++) {
      const tx = right ? Math.round(bx + bw) + i * 4 : Math.round(bx) - 4 - i * 4;
      ctx.fillRect(tx, by + 18 + i * 4, 4, 20 - i * 8);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, Math.round(bx + pad), by + pad - 4 + i * size));
    ctx.restore();
  }
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const word of words) {
    const t = cur ? cur + ' ' + word : word;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
