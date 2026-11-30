// Komentator suara (TTS) via Web Speech API — gratis, jalan di browser halaman game.
//
// Anti-nyerocos:
//  - Prioritas 1–5. Antrean pendek (maks QUEUE_MAX); prioritas tinggi menyalip.
//  - "Jatah bicara": token bucket BUDGET kalimat per BUDGET_WINDOW_MS. Prioritas ≥ 4 tetap lolos.
//  - Kalimat basi dibuang (STALE_MS per prioritas).
//  - Sapaan & join yang datang berdekatan digabung: "Halo Ucup, Rara, dan 3 lainnya!".
//  - Tiap penonton disapa sekali per sesi; join diumumkan sekali per ronde per pemain.
//  - Template dirotasi: kalimat yang sama tidak dipakai dua kali berturut-turut.

// ---------------------------------------------------------------------------
// Template kalimat. {n}=nama, {t}=tim, {g}=gift, {e}=efek, {c}=angka, {list}=daftar nama,
// {cmd}=cara ikut ("komen A atau B" / "komen join").
// ---------------------------------------------------------------------------
export const LINES = {
  // Aturan kalimat (live pernah dibatasi karena "Harassment and Bullying"):
  //  - nama penonton hanya disebut dalam konteks positif (sapaan, terima kasih, pujian);
  //  - tanpa kosakata kekerasan (kill, darah, perang, hajar, ampun, ngamuk) dan tanpa menekan penonton.
  enter: [
    'Eh ada {n}! Halo!',
    'Halo {n}, selamat datang! {cmd} kalau mau ikut main.',
    'Wih, {n} mampir! Selamat datang!',
    'Selamat datang {n}! Santai aja, nonton juga boleh.',
    '{n} datang! Halo halo!',
    'Halo {n}! {cmd} buat dapet pesawat.',
    'Ada {n} nih! Selamat datang ya!',
    'Welcome {n}! Semoga betah!',
  ],
  enterMany: [
    'Halo {list}! Selamat datang semua!',
    'Wih rame! Ada {list}. Selamat datang!',
    'Selamat datang {list}!',
    '{list} baru masuk nih. Halo semua!',
    'Makin rame! Halo {list}!',
  ],
  join: [
    '{n} masuk {t}!',
    '{n} gabung ke {t}, mantap!',
    '{t} kedatangan {n}!',
    '{n} pilih {t}! Siap terbang!',
    'Pesawat {n} meluncur ke {t}!',
    'Oke, {n} dukung {t}!',
  ],
  joinCoop: [
    '{n} ikut terbang! Ayo lawan mesin!',
    'Pilot baru: {n}! Siap terbang!',
    '{n} gabung skuad! Gas!',
    'Mantap, {n} ikut ke angkasa!',
    '{n} siap terbang bareng tim!',
  ],
  joinMany: [
    '{list} langsung gabung! Mantap!',
    'Pilot nambah: {list}!',
    '{list} siap terbang!',
    'Gas! {list} ikut main!',
  ],
  gift: [
    '{n} kirim {g}! {e}!',
    'Makasih {n} buat {g}-nya! {e}!',
    'Wih, {g} dari {n}! {e}!',
    '{n} ngirim {g}! Gas, {e}!',
    'Terima kasih {n}! {g} diterima, {e}!',
    'Mantap {n}! {e} berkat {g}!',
  ],
  giftBig: [
    'Waduh, {n} kirim {g}! {e}! Makasih banyak!',
    'Keren banget, {n} kirim {g}! {e}!',
    'Sultan datang! {n} kirim {g}! {e}!',
    'Terima kasih banyak {n}! {g}! {e}!',
    'Gokil! {g} dari {n}! {e}!',
  ],
  firstBlood: [
    '{n} buka skor!',
    'Poin pertama dari {n}!',
    '{n} cetak skor duluan!',
    'Skor pertama buat {n}!',
    '{n} langsung panas, poin pertama!',
  ],
  streak3: [
    '{n} lagi panas! Tiga beruntun!',
    '{n} ON FIRE!',
    'Wih, {n} jago, tiga poin beruntun!',
    '{n} lagi on fire!',
    '{n} keren, tiga beruntun!',
  ],
  streak5: [
    'ACE! {n} lima beruntun!',
    'Mantap, {n} dapet ACE!',
    '{n} jadi ACE! Keren banget!',
    'Luar biasa {n}, lima poin beruntun!',
  ],
  streak8: [
    '{n} lagi di puncak! {c} beruntun!',
    'Hebat, {n} udah {c} poin beruntun!',
    '{n} jago parah, {c} beruntun!',
    '{c} beruntun! {n} keren banget!',
  ],
  lead: [
    '{t} ambil alih!',
    'Balik keadaan! {t} sekarang unggul!',
    '{t} di depan sekarang!',
    'Wah, {t} nyalip!',
  ],
  oneMinute: [
    'Satu menit lagi!',
    'Waktu tinggal semenit, gas terus!',
    'Semenit terakhir! Tap yang kenceng!',
    'Tinggal satu menit, semangat!',
  ],
  suddenDeath: [
    'Penentuan! Poin pertama menang!',
    'Seri! Sekarang babak penentuan!',
    'Penentuan! Siapa cetak poin duluan, dia menang!',
  ],
  coopStart: [
    'Mode co-op! Semua pilot lawan mesin!',
    'Kalian satu tim sekarang, lawan mesin!',
    'Co-op dimulai! Bareng-bareng lawan robot!',
    'Semua satu skuad! Ayo kalahkan mesinnya!',
  ],
  waveSpike: [
    'Gelombang besar datang!',
    'Awas, rombongan besar!',
    'Drone datang rame-rame!',
    'Siap-siap! Gelombang {c}, rombongan besar!',
  ],
  bossIncoming: [
    'Awas! Boss datang!',
    'Boss masuk arena! Lawan bareng-bareng!',
    'Ini dia bossnya! Semua tap sekarang!',
    'Waspada, boss muncul! Ayo semangat!',
    'Bos besar datang, kompak ya!',
  ],
  bossRage: ['Boss makin kuat!', 'Bossnya makin cepat, hati-hati!', 'Awas, boss naik level!'],
  bossDown: [
    'Boss jatuh! Kalian keren!',
    'Mantap! Boss berhasil dikalahkan!',
    'Bossnya kalah! Gokil!',
    'Boss beres! Pilot menang!',
  ],
  roundWin: [
    'Ronde selesai! {t} menang!',
    'Selamat {t}, kalian menang!',
    'Kemenangan buat {t}!',
    '{t} juara ronde ini!',
  ],
  roundWinMvp: [
    '{t} menang! MVP-nya {n}!',
    'Selamat {t}! Bintangnya {n}!',
    'Ronde buat {t}, MVP {n}, keren!',
  ],
  coopLose: [
    'Yah, mesin menang kali ini. Ayo coba lagi!',
    'Boss lolos! Ronde depan pasti bisa!',
    'Kalah tipis! Ayo coba lagi!',
    'Mesinnya masih terlalu kuat. Ajak teman biar menang!',
  ],
  draw: ['Seri! Ronde berikutnya pasti lebih seru!', 'Imbang! Siap-siap ronde berikutnya!'],
};

// Prioritas per jenis (5 = paling penting)
export const PRIORITY = {
  bossIncoming: 5,
  bossDown: 5,
  roundWin: 5,
  roundWinMvp: 5,
  coopLose: 5,
  draw: 5,
  suddenDeath: 5,
  giftBig: 4,
  streak5: 4,
  streak8: 4,
  bossRage: 4,
  coopStart: 4,
  gift: 3,
  streak3: 3,
  firstBlood: 3,
  lead: 3,
  oneMinute: 3,
  waveSpike: 3,
  join: 2,
  joinCoop: 2,
  joinMany: 2,
  enter: 1,
  enterMany: 1,
};

const STALE_MS = { 1: 6000, 2: 8000, 3: 9000, 4: 12000, 5: 15000 };
const QUEUE_MAX = 4;
const BUDGET = 6; // kalimat
const BUDGET_WINDOW_MS = 20000;
const MERGE_WINDOW_MS = 2500;
const GAP_MS = 450; // jeda antar kalimat

// Nama gift → bahasa ucapan
const GIFT_WORDS = {
  rose: 'mawar',
  'finger heart': 'finger heart',
  doughnut: 'donat',
  donut: 'donat',
  'hand heart': 'hand heart',
  'hand hearts': 'hand heart',
  corgi: 'korgi',
  galaxy: 'galaksi',
  perfume: 'parfum',
  'ice cream': 'es krim',
  'ice cream cone': 'es krim',
  tiktok: 'tiktok',
  gg: 'GG',
};
const EFFECT_WORDS = {
  laser: ['laser nyala', 'laser siap', 'laser meluncur'],
  twin: ['tembakan ganda', 'senjata kembar aktif', 'dobel tembakan'],
  missiles: ['rudal meluncur', 'empat rudal meluncur', 'rudal pelacak aktif'],
  overdrive: ['overdrive aktif', 'mode overdrive', 'tembakan super cepat'],
  wingman: ['wingman datang', 'bala bantuan datang', 'pesawat bantuan meluncur'],
  airstrike: ['bantuan udara', 'bantuan udara datang', 'pesawat bantuan lewat'],
};

// Kata kasar: nama yang mengandung ini tidak dibacakan.
const BAD_SUBSTR = ['kontol', 'memek', 'ngentot', 'bangsat', 'jancok', 'jancuk', 'pepek', 'fuck', 'bitch', 'porn', 'bokep', 'coli', 'pelacur', 'lonte'];
const BAD_WORDS = new Set(['anjing', 'anjg', 'ajg', 'babi', 'goblok', 'tolol', 'asu', 'tai', 'kampret', 'bego', 'idiot', 'sex', 'shit', 'dick', 'nigga', 'nigger']);

/**
 * Nama yang enak diucapkan: huruf hias dinormalkan (𝓾𝓬𝓾𝓹 → ucup), emoji/simbol dibuang.
 * Kalau nickname tidak bisa dipakai → dari username (kopi_susu88 → "kopi susu").
 * Nama kasar → null (jangan dibacakan).
 */
export function spokenName(nickname, uniqueId) {
  const clean = (s) =>
    String(s || '')
      .normalize('NFKC')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const letters = (s) => (s.match(/\p{L}/gu) || []).length;
  let name = clean(nickname);
  if (letters(name) < 2) {
    name = clean(String(uniqueId || '').replace(/[_.\-]+/g, ' '));
    const noDigits = name.replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
    if (letters(noDigits) >= 2) name = noDigits;
  }
  if (letters(name) < 2) return null;
  name = name.split(' ').slice(0, 3).join(' ');
  if (name.length > 20) name = name.slice(0, 20).replace(/\s+\S*$/, '') || name.slice(0, 20);
  // cek kata kasar, termasuk dari username asli
  if ([name, nickname, uniqueId].some(isRudeName)) return null;
  return name;
}

/** Nama/teks mengandung kata kasar? Termasuk gaya "leet" (k0nt0l, 4njing). */
export function isRudeName(raw) {
  const leet = (x) => x.toLowerCase().replace(/[0134578@$]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's' })[c]);
  const low = leet(String(raw || '').normalize('NFKC'));
  const compact = low.replace(/[^a-z]/g, '');
  if (BAD_SUBSTR.some((w) => compact.includes(w))) return true;
  return low.split(/[^a-z]+/).some((w) => BAD_WORDS.has(w));
}

export function giftWord(name) {
  const k = String(name || '').trim().toLowerCase();
  return GIFT_WORDS[k] || String(name || 'gift').trim();
}

function listNames(names) {
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} dan ${names[1]}`;
  return `${names[0]}, ${names[1]}, dan ${names.length - 2} lainnya`;
}

/**
 * Inti komentator (tanpa ketergantungan browser → bisa dites).
 * @param speak (text, done) => void — memutar kalimat lalu memanggil done()
 * @param clock () => ms
 */
export class VoiceAnnouncer {
  constructor({ speak, clock = () => Date.now(), random = Math.random } = {}) {
    this.speakFn = speak;
    this.clock = clock;
    this.random = random;
    this.enabled = true;
    this.greetViewers = true;
    this.queue = [];
    this.speaking = false;
    this.nextAt = 0;
    this.spent = []; // waktu kalimat diucapkan (untuk jatah)
    this.lastIdx = {};
    this.greeted = new Set();
    this.joinedRound = new Set();
    this.pending = { enter: [], join: [] }; // buffer penggabungan
    this.mergeTimer = { enter: 0, join: 0 };
    this.mode = 'pvp';
  }

  pick(type) {
    const arr = LINES[type];
    let i = Math.floor(this.random() * arr.length);
    if (arr.length > 1 && i === this.lastIdx[type]) i = (i + 1) % arr.length;
    this.lastIdx[type] = i;
    return arr[i];
  }

  fill(tpl, v) {
    return tpl.replace(/\{(\w+)\}/g, (_, k) => (v[k] !== undefined && v[k] !== null ? String(v[k]) : ''));
  }

  cmd() {
    return this.mode === 'coop' ? 'Komen join' : 'Komen A atau B';
  }

  /** Masukkan kalimat ke antrean (setelah filter prioritas/jatah). */
  enqueue(type, vars = {}) {
    if (!this.enabled || !LINES[type]) return false;
    const priority = PRIORITY[type] || 1;
    const now = this.clock();
    const text = this.fill(this.pick(type), { cmd: this.cmd(), ...vars });
    this.queue.push({ text, priority, born: now, type });
    this.queue.sort((a, b) => b.priority - a.priority || a.born - b.born);
    // antrean penuh → buang yang prioritasnya paling rendah (paling belakang)
    while (this.queue.length > QUEUE_MAX) this.queue.pop();
    return true;
  }

  /** Event dari game/server. data: { name, nickname, uniqueId, userId, team, gift, count, effect, ... } */
  event(type, data = {}) {
    if (!this.enabled) return;
    const n = data.name ?? spokenName(data.nickname, data.uniqueId);
    switch (type) {
      case 'enter': {
        if (!this.greetViewers || !n || !data.userId || this.greeted.has(data.userId)) return;
        this.greeted.add(data.userId);
        return this.buffer('enter', n);
      }
      case 'join': {
        if (!n || !data.userId || this.joinedRound.has(data.userId)) return;
        this.joinedRound.add(data.userId);
        this.greeted.add(data.userId); // sudah main → tidak perlu disapa "ayo main"
        return this.buffer('join', n, data.team);
      }
      case 'gift': {
        const count = Math.max(1, Number(data.count) || 1);
        const g = (count > 1 ? `${count} ` : '') + giftWord(data.gift);
        const eff = EFFECT_WORDS[data.effect] || ['efek spesial'];
        const e = eff[Math.floor(this.random() * eff.length)];
        return this.enqueue(data.big ? 'giftBig' : 'gift', { n: n || 'teman kita', g, e });
      }
      default:
        return this.enqueue(type, { n: n || 'seseorang', t: data.team, c: data.count });
    }
  }

  /** Gabungkan sapaan/join yang datang berdekatan. */
  buffer(kind, name, team) {
    const buf = this.pending[kind];
    buf.push({ name, team });
    if (!this.mergeTimer[kind]) this.mergeTimer[kind] = this.clock() + MERGE_WINDOW_MS;
  }

  flushBuffers(now) {
    for (const kind of ['enter', 'join']) {
      const buf = this.pending[kind];
      if (!buf.length || now < this.mergeTimer[kind]) continue;
      this.pending[kind] = [];
      this.mergeTimer[kind] = 0;
      const names = buf.map((b) => b.name);
      if (kind === 'enter') {
        if (names.length === 1) this.enqueue('enter', { n: names[0] });
        else this.enqueue('enterMany', { list: listNames(names) });
      } else if (names.length === 1) {
        this.enqueue(this.mode === 'coop' ? 'joinCoop' : 'join', { n: names[0], t: buf[0].team });
      } else {
        this.enqueue('joinMany', { list: listNames(names) });
      }
    }
  }

  newRound() {
    this.joinedRound.clear();
  }

  /** Panggil rutin (mis. tiap frame). */
  update() {
    const now = this.clock();
    this.flushBuffers(now);
    this.queue = this.queue.filter((q) => now - q.born <= STALE_MS[q.priority]);
    if (this.speaking || now < this.nextAt || !this.queue.length) return;
    this.spent = this.spent.filter((t) => now - t < BUDGET_WINDOW_MS);
    let item = this.queue[0];
    if (this.spent.length >= BUDGET && item.priority < 4) {
      // jatah habis: yang penting (≥4) tetap bicara, sisanya menunggu / basi sendiri
      return;
    }
    this.queue.shift();
    this.speaking = true;
    this.spent.push(now);
    this.speakFn(item.text, () => {
      this.speaking = false;
      this.nextAt = this.clock() + GAP_MS;
    }, item);
  }
}

// ---------------------------------------------------------------------------
// Adapter browser: Web Speech API
// ---------------------------------------------------------------------------
const VOICE_PREFS = [/google.*(bahasa indonesia|indonesian)/i, /damayanti.*(premium|enhanced)/i, /damayanti/i, /indonesia/i];

export function listVoices() {
  if (typeof speechSynthesis === 'undefined') return [];
  return speechSynthesis
    .getVoices()
    .filter((v) => /^id(-|_|$)/i.test(v.lang) || /indonesia/i.test(v.name))
    .map((v) => ({ name: v.name, lang: v.lang, local: v.localService }));
}

export function pickVoice(preferredName) {
  if (typeof speechSynthesis === 'undefined') return null;
  const voices = speechSynthesis.getVoices();
  if (preferredName) {
    const v = voices.find((x) => x.name === preferredName);
    if (v) return v;
  }
  const id = voices.filter((v) => /^id(-|_|$)/i.test(v.lang) || /indonesia/i.test(v.name));
  for (const re of VOICE_PREFS) {
    const v = id.find((x) => re.test(x.name));
    if (v) return v;
  }
  return id[0] || null;
}

/**
 * Buat komentator untuk browser. settings: { enabled, greetViewers, volume, rate, pitch, voiceName }
 * onDuck(bool): kecilkan musik/efek selama bicara.
 * onTalk({ type: 'start'|'boundary'|'end', text, rate, charIndex }): untuk animasi mulut host.
 */
export function createBrowserVoice({ onDuck, onTalk } = {}) {
  const supported = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
  const settings = { enabled: true, greetViewers: true, volume: 0.9, rate: 1.08, pitch: 1.05, voiceName: '' };
  let watchdog = 0;
  const speak = (text, done) => {
    if (!supported) return done();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(settings.voiceName);
    if (v) u.voice = v;
    u.lang = v?.lang || 'id-ID';
    u.volume = settings.volume;
    u.rate = settings.rate;
    u.pitch = settings.pitch;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(watchdog);
      onDuck?.(false);
      onTalk?.({ type: 'end' });
      done();
    };
    u.onstart = () => {
      onDuck?.(true);
      onTalk?.({ type: 'start', text, rate: settings.rate });
    };
    u.onboundary = (e) => onTalk?.({ type: 'boundary', charIndex: e.charIndex });
    u.onend = finish;
    u.onerror = finish;
    // Chrome kadang "macet" (onend tidak terpanggil) → paksa selesai
    watchdog = setTimeout(() => {
      try {
        speechSynthesis.cancel();
      } catch {}
      finish();
    }, 9000);
    try {
      speechSynthesis.speak(u);
    } catch (e) {
      console.warn('[voice] speak gagal', e);
      finish(); // jangan sampai komentator macet di status "sedang bicara"
    }
  };
  const announcer = new VoiceAnnouncer({ speak });
  return {
    supported,
    announcer,
    settings,
    apply(s = {}) {
      Object.assign(settings, s);
      announcer.enabled = !!settings.enabled && supported;
      announcer.greetViewers = !!settings.greetViewers;
      if (!announcer.enabled && supported) speechSynthesis.cancel();
    },
    test(text = 'Eh ada Ucup! Ayo main!') {
      if (!supported) return;
      speechSynthesis.cancel();
      speak(text, () => {});
    },
  };
}
