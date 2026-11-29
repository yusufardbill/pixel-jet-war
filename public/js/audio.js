// Audio: SFX chiptune disintesis via Web Audio + lagu latar dari server.
//
// Aturan mixing: lagu TIDAK PERNAH lebih keras dari efek.
//   lagu → limiter (normalisasi: lagu keras & pelan keluar di level ±sama)
//        → gain = musicVolume × MUSIC_MAX_GAIN × sfxVolume × duck
//   - Diukur di Chrome: volume lagu 100% ≈ −24 dBFS RMS, efek terpelan (tembak) ≈ −18,
//     ledakan / ronde mulai / selesai ≈ −11. Jadi lagu selalu ≥6 dB di bawah tembakan.
//   - ikut sfxVolume: kalau efek dikecilkan, lagu ikut turun.
//   - ducking: saat ledakan / ronde mulai / ronde selesai / sudden death, lagu turun sementara.

const MUSIC_MAX_GAIN = 0.4;

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.state = { sfxVolume: 0.8, musicVolume: 0.7, track: null, playing: false, shuffle: true, tracks: [] };
    this.duck = 1;
    this.voiceDuckK = 1; // < 1 selama komentator bicara
    this.lastPlay = {}; // throttle per jenis efek
    this.activeShots = 0;
    this.music = new Audio();
    this.music.crossOrigin = 'anonymous';
    this.music.preload = 'auto';
    // lagu habis → main.js memutuskan: minta server pilih lagu berikutnya, atau ganti lokal
    this.music.addEventListener('ended', () => (this.onEnded ? this.onEnded(this.currentTrack) : this.nextTrack()));
    this.music.addEventListener('error', () => {
      console.warn('[audio] gagal memutar', this.music.src);
      if (this.state.playing && this.state.tracks.length > 1) setTimeout(() => this.nextTrack(), 1500);
    });
    this.currentTrack = null;
    this.onUnlockNeeded = null;
  }

  // ------------------------------------------------------------ setup
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;

    // SFX bus → compressor (cegah clipping saat banyak tembakan) → master
    this.sfxBus = c.createGain();
    this.sfxComp = c.createDynamicsCompressor();
    this.sfxComp.threshold.value = -14;
    this.sfxComp.ratio.value = 6;
    this.sfxComp.attack.value = 0.003;
    this.sfxComp.release.value = 0.15;
    this.sfxBus.connect(this.sfxComp).connect(c.destination);

    // Music bus: limiter dulu (normalisasi lagu keras/pelan ke plafon yang sama), baru gain.
    this.musicSrc = c.createMediaElementSource(this.music);
    this.musicLimiter = c.createDynamicsCompressor();
    this.musicLimiter.threshold.value = -30;
    this.musicLimiter.knee.value = 6;
    this.musicLimiter.ratio.value = 20;
    this.musicLimiter.attack.value = 0.005;
    this.musicLimiter.release.value = 0.25;
    this.musicBus = c.createGain();
    this.musicSrc.connect(this.musicLimiter).connect(this.musicBus).connect(c.destination);

    this.noise = makeNoise(c);
    this.applyVolumes(true);
    this.tryResume();
    const unlock = () => this.tryResume();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  get locked() {
    return !this.ctx || this.ctx.state !== 'running';
  }

  tryResume() {
    if (!this.ctx) return;
    this.ctx.resume().then(() => {
      if (this.state.playing && this.music.paused && this.currentTrack) this.music.play().catch(() => {});
    }).catch(() => {});
  }

  // ------------------------------------------------------------ state dari server
  setState(s) {
    const prevTrack = this.state.track;
    const prevPlaying = this.state.playing;
    this.state = { ...this.state, ...s };
    this.music.loop = this.state.tracks.length === 1; // satu lagu → ulang terus
    this.applyVolumes();
    if (this.state.track !== prevTrack || this.state.playing !== prevPlaying || !this.currentTrack) {
      this.syncMusic();
    }
  }

  musicGain() {
    const s = this.state;
    return clamp01(s.musicVolume) * MUSIC_MAX_GAIN * clamp01(s.sfxVolume) * this.duck * this.voiceDuckK;
  }

  applyVolumes(immediate = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(clamp01(this.state.sfxVolume) * (this.voiceDuckK < 1 ? 0.7 : 1), t, immediate ? 0.001 : 0.05);
    this.musicBus.gain.setTargetAtTime(this.musicGain(), t, immediate ? 0.001 : 0.08);
  }

  /** Komentator bicara → musik turun banyak, efek turun sedikit (suara tetap jelas). */
  setVoiceDuck(on) {
    this.voiceDuckK = on ? 0.35 : 1;
    this.applyVolumes();
  }

  syncMusic() {
    const { track, playing, tracks } = this.state;
    if (!playing || !track || !tracks.includes(track)) {
      this.music.pause();
      if (!track || !tracks.includes(track)) {
        this.currentTrack = null;
        this.music.removeAttribute('src');
      }
      return;
    }
    if (this.currentTrack !== track) {
      this.currentTrack = track;
      this.music.src = `/music/${encodeURIComponent(track)}`;
    }
    this.music.play().catch(() => this.onUnlockNeeded?.());
  }

  nextTrack() {
    const { tracks, shuffle } = this.state;
    if (!tracks.length) return;
    let next;
    if (tracks.length === 1) next = tracks[0];
    else if (shuffle) {
      do next = tracks[(Math.random() * tracks.length) | 0];
      while (next === this.currentTrack);
    } else {
      next = tracks[(tracks.indexOf(this.currentTrack) + 1) % tracks.length];
    }
    // ganti lagu lokal (tanpa round-trip server); server akan sinkron saat admin ubah lagi
    this.state.track = next;
    this.currentTrack = null;
    if (tracks.length === 1) {
      this.music.currentTime = 0;
      this.currentTrack = next;
      this.music.play().catch(() => {});
      return;
    }
    this.syncMusic();
  }

  /** Kecilkan lagu sementara (dB-ish factor), lalu pulih. */
  duckMusic(factor, holdS, releaseS) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = this.musicBus.gain;
    const base = this.musicGain() / (this.duck || 1);
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(base * factor, t + 0.05);
    g.setValueAtTime(base * factor, t + 0.05 + holdS);
    g.linearRampToValueAtTime(base, t + 0.05 + holdS + releaseS);
  }

  // ------------------------------------------------------------ SFX
  /** Dipanggil dari game.onSound(name, data). */
  play(name, data = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.state.sfxVolume <= 0) return;
    const now = performance.now();
    const minGap = { shoot: 35, hit: 30, explode: 60, join: 120, tick: 200, laser: 150, announce: 300, charge: 400, dive: 250, gift: 150, missile: 200 }[name] ?? 0;
    if (now - (this.lastPlay[name] || 0) < minGap) return;
    this.lastPlay[name] = now;

    const fn = SFX[name];
    if (!fn) return;
    fn(this, this.ctx.currentTime, data);

    if (name === 'explode') this.duckMusic(0.45, 0.15, 0.6);
    else if (name === 'roundStart') this.duckMusic(0.3, 0.6, 0.8);
    else if (name === 'roundEnd') this.duckMusic(0.25, 2.2, 1.5);
    else if (name === 'suddenDeath') this.duckMusic(0.3, 1.0, 0.8);
    else if (name === 'airstrike') this.duckMusic(0.3, 1.0, 1.0);
    else if (name === 'bossWarn') this.duckMusic(0.4, 0.6, 0.8);
  }

  // helper sintesis
  tone({ type = 'square', f0, f1 = f0, t, dur, gain, attack = 0.004, curve = 'exp' }) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      else o.frequency.linearRampToValueAtTime(f1, t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
    return o;
  }

  noiseBurst({ t, dur, gain, filter = 'lowpass', f0 = 4000, f1 = f0, q = 0.7 }) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const bq = c.createBiquadFilter();
    bq.type = filter;
    bq.Q.value = q;
    bq.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) bq.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bq).connect(g).connect(this.sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }
}

// Gain puncak tiap efek. Level lagu sudah dinormalkan limiter, jadi perbandingan yang relevan
// adalah hasil ukur (lihat header), bukan angka gain mentah.
const SFX = {
  shoot(a, t, { team }) {
    const base = team === 'B' ? 700 : 950;
    const f = base * (0.94 + Math.random() * 0.12);
    a.tone({ type: 'square', f0: f, f1: f * 0.3, t, dur: 0.09, gain: 0.45 });
    a.noiseBurst({ t, dur: 0.04, gain: 0.25, filter: 'highpass', f0: 3000 });
  },
  hit(a, t) {
    a.noiseBurst({ t, dur: 0.08, gain: 0.5, filter: 'bandpass', f0: 1800, q: 0.8 });
    a.tone({ type: 'square', f0: 300, f1: 120, t, dur: 0.07, gain: 0.45 });
  },
  explode(a, t) {
    a.noiseBurst({ t, dur: 0.7, gain: 0.9, filter: 'lowpass', f0: 3000, f1: 120, q: 1 });
    a.tone({ type: 'triangle', f0: 140, f1: 35, t, dur: 0.45, gain: 0.8 });
    a.tone({ type: 'square', f0: 90, f1: 30, t: t + 0.02, dur: 0.3, gain: 0.35 });
  },
  join(a, t, { team }) {
    const r = team === 'B' ? 0.85 : 1;
    a.tone({ type: 'square', f0: 660 * r, t, dur: 0.08, gain: 0.3 });
    a.tone({ type: 'square', f0: 990 * r, t: t + 0.08, dur: 0.12, gain: 0.3 });
  },
  tick(a, t, { secs }) {
    const f = secs <= 3 ? 1480 : 990;
    a.tone({ type: 'square', f0: f, t, dur: 0.09, gain: secs <= 3 ? 0.45 : 0.35 });
  },
  roundStart(a, t) {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => a.tone({ type: 'square', f0: f, t: t + i * 0.1, dur: 0.12, gain: 0.45 }));
    a.tone({ type: 'square', f0: 1046.5, t: t + 0.42, dur: 0.45, gain: 0.5 });
    a.tone({ type: 'triangle', f0: 261.6, t: t + 0.42, dur: 0.45, gain: 0.5 });
  },
  roundEnd(a, t, { winner }) {
    // fanfare naik; seri → nada menggantung
    const seq = winner
      ? [[392, 0.12], [523.25, 0.12], [659.25, 0.12], [783.99, 0.3], [659.25, 0.12], [783.99, 0.6]]
      : [[523.25, 0.2], [493.88, 0.2], [466.16, 0.2], [440, 0.7]];
    let tt = t;
    for (const [f, d] of seq) {
      a.tone({ type: 'square', f0: f, t: tt, dur: d + 0.05, gain: 0.45 });
      a.tone({ type: 'triangle', f0: f / 2, t: tt, dur: d + 0.05, gain: 0.4 });
      tt += d;
    }
  },
  laser(a, t, { team }) {
    // charge pendek lalu dengung 2 dtk (vibrato) — cukup jelas tapi tidak menutupi tembakan
    const base = team === 'B' ? 180 : 220;
    a.tone({ type: 'sawtooth', f0: base * 2, f1: base * 6, t, dur: 0.12, gain: 0.3, curve: 'exp' });
    const c = a.ctx;
    const o = c.createOscillator();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * 3, t + 0.1);
    lfo.frequency.value = 22;
    lfoGain.gain.value = base * 0.25;
    lfo.connect(lfoGain).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t + 0.1);
    g.gain.linearRampToValueAtTime(0.22, t + 0.15);
    g.gain.setValueAtTime(0.22, t + 1.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
    o.connect(g).connect(a.sfxBus);
    o.start(t + 0.1);
    lfo.start(t + 0.1);
    o.stop(t + 2.15);
    lfo.stop(t + 2.15);
  },
  announce(a, t, { priority = 1 }) {
    const notes = priority >= 3 ? [659.25, 880, 1318.5] : priority >= 2 ? [587.33, 880] : [783.99, 1046.5];
    notes.forEach((f, i) => a.tone({ type: 'square', f0: f, t: t + i * 0.07, dur: 0.1, gain: 0.35 }));
  },
  charge(a, t) {
    // sniper mulai membidik: nada naik pelan (peringatan)
    a.tone({ type: 'triangle', f0: 300, f1: 1200, t, dur: 1.4, gain: 0.3, curve: 'lin' });
  },
  dive(a, t) {
    a.tone({ type: 'sawtooth', f0: 1400, f1: 300, t, dur: 0.6, gain: 0.3 });
  },
  bossWarn(a, t) {
    for (let i = 0; i < 3; i++) a.tone({ type: 'square', f0: 220, f1: 180, t: t + i * 0.28, dur: 0.22, gain: 0.45, curve: 'lin' });
  },
  gift(a, t, { big }) {
    const notes = big ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => a.tone({ type: 'triangle', f0: f, t: t + i * 0.06, dur: 0.14, gain: 0.4 }));
  },
  missile(a, t) {
    for (let i = 0; i < 4; i++) a.noiseBurst({ t: t + i * 0.07, dur: 0.18, gain: 0.35, filter: 'bandpass', f0: 1200, f1: 3000 });
  },
  airstrike(a, t) {
    a.tone({ type: 'sawtooth', f0: 1800, f1: 200, t, dur: 0.7, gain: 0.3 });
    for (let i = 0; i < 5; i++) a.noiseBurst({ t: t + 0.5 + i * 0.12, dur: 0.5, gain: 0.8, filter: 'lowpass', f0: 2500, f1: 100 });
  },
  suddenDeath(a, t) {
    for (let i = 0; i < 4; i++) {
      a.tone({ type: 'sawtooth', f0: i % 2 ? 620 : 880, t: t + i * 0.18, dur: 0.17, gain: 0.35, curve: 'lin' });
    }
  },
};

function makeNoise(c) {
  const len = c.sampleRate * 1.2;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function clamp01(v) {
  v = Number(v);
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

export const audio = new AudioEngine();
export { MUSIC_MAX_GAIN };
