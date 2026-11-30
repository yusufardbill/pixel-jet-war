// State, update loop, dan aturan game (TRD §3).
import { CONFIG, TEAM_COLORS } from './config.js';
import { SlotGrid, makeOrbit, makeFlight } from './orbit.js';
import { Plane, Bullet, Missile, Explosion, Particle, Retreat } from './entities.js';
import { requestAvatar } from './avatars.js';
import { CoopDirector } from './coop.js';
import { PERSONALITIES, rollPersonality, chooseBotTarget, updateBotFire } from './botai.js';
import { giftTier } from './gifts.js';
import { isRudeName } from './voice.js';

const DEG = Math.PI / 180;
const other = (t) => (t === 'A' ? 'B' : 'A');

export class Game {
  constructor() {
    this.time = 0; // ms waktu simulasi
    this.inbox = [];
    this.planes = new Map(); // userId → Plane (hidup)
    this.retreats = [];
    this.bullets = [];
    this.explosions = [];
    this.particles = [];
    this.slots = { A: new SlotGrid('A'), B: new SlotGrid('B') };
    this.queue = { A: [], B: [] };
    this.cooldownUntil = new Map(); // userId → time
    this.lastTeam = new Map(); // userId → team (ronde ini)
    this.roundKills = new Map(); // userId → { uniqueId, team, kills }
    this.scores = { A: 0, B: 0 };
    this.round = { number: 0, phase: 'play', timeLeft: 0, endUntil: 0, winner: null, mvp: null, peakPlayers: 0 };
    this.botsEnabled = CONFIG.BOTS_ENABLED;
    this.botSpawnAt = { A: 0, B: 0 }; // stagger saat mengisi awal
    this.botRespawnQueue = { A: [], B: [] }; // waktu respawn bot yang mati
    this.lastLikeHintAt = -Infinity;
    this.shake = 0;
    this.missiles = [];
    this.airstrikes = []; // efek visual serangan udara
    // mode: 'pvp' (dua kubu) | 'coop' (semua manusia vs mesin). Dipilih di awal ronde
    // dari jumlah penonton aktif (lihat decideMode).
    this.mode = 'pvp';
    this.nextMode = null; // pratinjau mode ronde berikutnya (layar hasil)
    this.coop = new CoopDirector(this);
    this.activity = new Map(); // userId manusia → waktu aktivitas terakhir (join/like/gift)
    this.sessionBest = new Map(); // userId → kill terbanyak dalam satu ronde (sesi ini)
    this.airstrikeNextAt = 0;

    // UI feeds
    this.toasts = [];
    this.killfeed = [];
    this.banners = [];
    this.hint = null;
    this.announcer = { current: null, queue: [] };
    this.leader = null; // kubu yang sedang unggul (untuk pengumuman "ambil alih")
    this.oneMinuteWarned = false;
    this.overdriveAnnounced = new Set(); // userId yang sudah diumumkan overdrive-nya ronde ini

    /** callback(roundSummary) — dipasang main.js untuk kirim ke server */
    this.onRoundEnd = null;
    /** callback(name, data) — hook efek suara (audio.js) */
    this.onSound = null;
    /** callback(type, data) — hook komentator suara/TTS (voice.js) */
    this.onVoice = null;
    this.firstBloodDone = false;
    this.lastTickSec = null;

    this.startRound();
  }

  // ------------------------------------------------------------------ input
  push(ev) {
    if (ev && typeof ev === 'object') this.inbox.push(ev);
  }

  processInbox() {
    const evs = this.inbox;
    this.inbox = [];
    for (const ev of evs) {
      try {
        if (ev.type === 'join') this.handleJoin(ev);
        else if (ev.type === 'like') this.handleLike(ev);
        else if (ev.type === 'gift') this.handleGift(ev);
        else if (ev.type === 'enter') this.handleEnter(ev);
        else if (ev.type === 'admin') this.handleAdmin(ev);
      } catch (e) {
        console.error('event error', ev, e);
      }
    }
  }

  /** Nama kubu sesuai mode (co-op: PILOT vs MESIN). */
  tname(t) {
    if (this.mode === 'coop') return t === 'A' ? CONFIG.COOP_TEAM_A_NAME : CONFIG.COOP_TEAM_B_NAME;
    return t === 'A' ? CONFIG.TEAM_A_NAME : CONFIG.TEAM_B_NAME;
  }

  /** Penonton manusia yang aktif (komen/like/gift) dalam 60 dtk terakhir. */
  activeHumans() {
    let n = 0;
    for (const [, t] of this.activity) if (this.time - t <= 60000) n++;
    return n;
  }

  markActive(userId) {
    if (userId) this.activity.set(userId, this.time);
    if (this.activity.size > 500) {
      for (const [id, t] of this.activity) if (this.time - t > 60000) this.activity.delete(id);
    }
  }

  /**
   * Mode ronde berikutnya. Co-op saat 1–2 penonton aktif; PvP saat ≥4 (atau 0 = demo bot vs bot).
   * H = 3 mempertahankan mode sekarang (hysteresis supaya tidak bolak-balik).
   */
  decideMode() {
    if (!CONFIG.COOP_ENABLED) return 'pvp';
    const h = this.activeHumans();
    if (h === 0) return 'pvp';
    if (h <= 2) return 'coop';
    if (h >= 4) return 'pvp';
    return this.mode;
  }

  realCount(team) {
    let n = 0;
    for (const p of this.planes.values()) if (p.team === team && !p.isBot) n++;
    return n;
  }

  handleJoin(ev) {
    const { userId } = ev;
    if (!userId || !ev.uniqueId) return;
    this.markActive(userId);
    if (this.planes.has(userId)) return; // masih hidup → abaikan
    if (this.time < (this.cooldownUntil.get(userId) ?? -Infinity)) return;
    if (this.queue.A.some((q) => q.ev.userId === userId) || this.queue.B.some((q) => q.ev.userId === userId)) {
      return;
    }

    let team = ev.team;
    if (team !== 'A' && team !== 'B') {
      team = this.lastTeam.get(userId) ?? this.smallerTeam();
    }
    if (this.mode === 'coop') {
      if (team === 'B') this.toast('Mode CO-OP: semua pilot satu kubu lawan MESIN!', 'A');
      team = 'A';
    }

    if (this.realCount(team) >= CONFIG.MAX_PLANES_PER_TEAM) {
      this.queue[team].push({ ev: { ...ev, team }, ts: this.time });
      this.toast(`${this.tname(team)} penuh, @${short(ev.uniqueId)} antrian #${this.queue[team].length}`, team);
      return;
    }
    this.spawn({ ...ev, team });

    // Ronde demo (belum ada manusia) + penonton pertama datang → langsung mulai co-op,
    // jangan suruh dia menunggu ronde demo habis.
    if (CONFIG.COOP_ENABLED && this.mode === 'pvp' && this.round.peakPlayers === 0 && this.round.phase !== 'end') {
      this.updatePeakPlayers();
      if (this.decideMode() === 'coop') this.startRound({ forceMode: 'coop' });
    }
  }

  /** Target kill ronde: maks(MIN, PER_PLAYER × pemain asli terbanyak di ronde ini). */
  targetKills() {
    return Math.max(CONFIG.ROUND_TARGET_MIN_KILLS, CONFIG.ROUND_KILLS_PER_PLAYER * this.round.peakPlayers);
  }

  updatePeakPlayers() {
    const n = this.realCount('A') + this.realCount('B');
    if (n > this.round.peakPlayers) this.round.peakPlayers = n;
  }

  smallerTeam() {
    const a = this.realCount('A') + this.queue.A.length;
    const b = this.realCount('B') + this.queue.B.length;
    if (a === b) return Math.random() < 0.5 ? 'A' : 'B';
    return a < b ? 'A' : 'B';
  }

  spawn(ev, opts = {}) {
    const team = ev.team;
    let slot = opts.slotIndex !== undefined
      ? this.slots[team].acquireIndex(opts.slotIndex, ev.userId)
      : this.slots[team].acquire(ev.userId);
    if (!slot && !opts.isBot) {
      // slot habis karena bot → paksa mundurkan satu bot
      this.retreatBots(team, this.countBots(team) - 1);
      slot = this.slots[team].acquire(ev.userId);
    }
    if (!slot && opts.force) slot = { index: -1, x: CONFIG.WIDTH / 2, y: (team === 'A' ? CONFIG.ZONE_A : CONFIG.ZONE_B).top + 200 };
    if (!slot) return null;

    const plane = new Plane({
      userId: ev.userId,
      uniqueId: ev.uniqueId,
      nickname: ev.nickname,
      avatarUrl: ev.avatarUrl,
      team,
      isBot: !!opts.isBot,
      slot,
      orbit: makeOrbit(slot),
      flight: CONFIG.FLIGHT_MODE === 'free' ? makeFlight(slot, team) : null,
      now: this.time,
      kind: opts.kind,
      maxHp: opts.maxHp,
      scale: opts.scale,
    });
    if (opts.hp !== undefined) plane.hp = Math.max(1, Math.min(plane.maxHp, opts.hp));
    this.planes.set(plane.id, plane);
    this.cooldownUntil.set(plane.id, this.time + CONFIG.JOIN_COOLDOWN_MS);
    if (!plane.isBot) {
      this.lastTeam.set(plane.id, team);
      requestAvatar(plane.id, plane.avatarUrl);
      if (!this.roundKills.has(plane.id)) {
        this.roundKills.set(plane.id, newStats(plane.uniqueId, team));
      }
      this.roundKills.get(plane.id).team = team;
      if (!opts.silent) {
        this.toast(`✈ @${short(plane.uniqueId)} gabung ${this.tname(team)}`, team);
        this.sound('join', { team });
        this.voice('join', { userId: plane.id, nickname: plane.nickname, uniqueId: plane.uniqueId, team: this.spokenTeam(team) });
      }
    }
    return plane;
  }

  handleLike(ev) {
    this.markActive(ev.userId);
    const plane = this.planes.get(ev.userId);
    if (!plane || plane.isBot) {
      if (this.time - this.lastLikeHintAt >= CONFIG.NO_TARGET_HINT_THROTTLE_MS) {
        this.lastLikeHintAt = this.time;
        this.hint = { text: this.mode === 'coop' ? 'Komen JOIN dulu buat dapet pesawat ✈' : 'Komen A / B dulu buat dapet pesawat ✈', until: this.time + 3500 };
      }
      return;
    }
    if (ev.avatarUrl && !plane.avatarUrl) {
      plane.avatarUrl = ev.avatarUrl;
      requestAvatar(plane.id, plane.avatarUrl);
    }
    if (this.round.phase === 'end') return; // tembakan dimatikan
    const rk = this.roundKills.get(plane.id);
    if (rk) rk.likes += Math.max(1, Number(ev.count) || 1);
    const instant = plane.power.add(ev.count, this.time);
    plane.ammo = Math.min(plane.ammo + instant, CONFIG.AMMO_CAP);
    plane.glowUntil = this.time + 350;
  }

  /**
   * Gift → efek tetap per tier koin. Pengirim tanpa pesawat otomatis dideploy (gift tidak
   * boleh terbuang). Efek masuk antrian per jet; streak ×N = N efek (dibatasi antrian).
   */
  handleGift(ev) {
    if (!ev.userId || !ev.uniqueId) return;
    this.markActive(ev.userId);
    const tier = giftTier(ev.diamonds);
    let plane = this.planes.get(ev.userId);
    if (!plane) {
      this.cooldownUntil.delete(ev.userId); // gift melewati cooldown join
      this.handleJoin({ ...ev, type: 'join', team: this.lastTeam.get(ev.userId) || 'AUTO' });
      plane = this.planes.get(ev.userId);
    }
    if (!plane || plane.isBot) return;
    const count = Math.max(1, Math.min(Number(ev.count) || 1, CONFIG.GIFT_QUEUE_MAX));
    for (let i = 0; i < count && plane.giftQueue.length < CONFIG.GIFT_QUEUE_MAX; i++) plane.giftQueue.push(tier);
    const rk = this.roundKills.get(plane.id);
    if (rk) rk.coins += Math.max(1, Number(ev.diamonds) || 1) * Math.max(1, Number(ev.count) || 1);
    const who = `@${short(plane.uniqueId)}`;
    const name = String(ev.giftName || 'Gift').slice(0, 16);
    this.announce(`${who} ${name}${count > 1 ? ` ×${count}` : ''} → ${tier.label}!`, {
      team: plane.team,
      priority: tier.min >= 100 ? 3 : 2,
    });
    this.sound('gift', { big: tier.min >= 100 });
    this.voice('gift', { userId: plane.id, nickname: ev.nickname || plane.nickname, uniqueId: plane.uniqueId, gift: ev.giftName, count, effect: tier.effect, big: tier.min >= 100 });
  }

  /** Jalankan antrian efek gift satu jet. */
  updateGifts(p, now) {
    if (!p.giftQueue.length || now < p.giftLockUntil || this.round.phase === 'end') return;
    const tier = p.giftQueue[0];
    if (tier.effect === 'airstrike' && now < this.airstrikeNextAt) return; // jeda global
    p.giftQueue.shift();
    p.giftLockUntil = now + tier.lockMs;
    switch (tier.effect) {
      case 'laser':
        // sama persis dengan laser dari meter like
        p.power.meter = Math.max(p.power.meter, CONFIG.OVERDRIVE_FULL);
        p.laserCdUntil = 0;
        break;
      case 'twin':
        p.twinUntil = now + 5000;
        break;
      case 'missiles':
        this.launchMissiles(p, 4);
        break;
      case 'overdrive':
        p.overdriveUntil = now + 8000;
        p.power.meter = Math.max(p.power.meter, CONFIG.OVERDRIVE_FULL);
        p.laserCdUntil = 0;
        break;
      case 'wingman':
        this.spawnWingman({ name: `${short(p.uniqueId, 9)}✈`, team: p.team, expireAt: now + 30000 });
        break;
      case 'airstrike':
        this.airstrikeNextAt = now + CONFIG.AIRSTRIKE_SPACING_MS;
        this.airstrike(p);
        break;
    }
  }

  launchMissiles(p, n) {
    const t = this.nearestTarget(p);
    for (let i = 0; i < n; i++) {
      const base = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.team === 'A' ? -Math.PI / 2 : Math.PI / 2;
      this.missiles.push(
        new Missile({
          x: p.x,
          y: p.y,
          angle: base + (i - (n - 1) / 2) * 0.5,
          target: t,
          team: p.team,
          ownerId: p.id,
          ownerName: p.uniqueId,
          now: this.time,
        }),
      );
    }
    this.sound('missile');
  }

  /** Serangan udara: tiap musuh kena min(40% HP maks, 6) — kuat, tapi tidak instan-kill dari penuh. */
  airstrike(p) {
    const src = { team: p.team, ownerId: p.id, ownerName: p.uniqueId, ownerIsBot: false, ownerKind: 'player' };
    for (const q of [...this.planes.values()]) {
      if (q.team === p.team || q.shielded) continue;
      this.airstrikes.push({ x: q.x, y: q.y, at: this.time + Math.random() * 500 });
      this.applyDamage(q, Math.min(q.maxHp * 0.4, 6), src);
    }
    this.shake = Math.min(18, this.shake + 12);
    this.sound('airstrike');
  }

  /** Wingman: bot sekutu (lebih lemah, menyerahkan last hit ke manusia). */
  spawnWingman({ name, team, expireAt = 0 }) {
    const id = `wing-${name}-${Math.round(this.time)}`;
    const p = this.spawn({ userId: id, uniqueId: name, nickname: name, avatarUrl: null, team }, { isBot: true, kind: 'wingman', silent: true });
    if (!p) return null;
    p.personality = 'wingman';
    p.ai = { interval: 1300, spread: 10, damage: 1, preferHumans: false };
    p.botCd = 600;
    p.expireAt = expireAt;
    return p;
  }

  handleAdmin(ev) {
    switch (ev.action) {
      case 'resetRound':
        this.startRound();
        this.toast('Ronde di-reset oleh admin', null);
        break;
      case 'kick': {
        const id = String(ev.uniqueId || '').toLowerCase();
        for (const p of [...this.planes.values()]) {
          if (!p.isBot && p.uniqueId.toLowerCase() === id) {
            this.removePlane(p);
            this.puff(p);
          }
        }
        for (const t of ['A', 'B']) this.queue[t] = this.queue[t].filter((q) => q.ev.uniqueId.toLowerCase() !== id);
        break;
      }
      case 'toggleBots':
        this.botsEnabled = !this.botsEnabled;
        if (!this.botsEnabled) {
          for (const t of ['A', 'B']) {
            this.retreatBots(t, 0);
            this.botRespawnQueue[t] = [];
          }
        }
        this.toast(`Bot ${this.botsEnabled ? 'ON' : 'OFF'}`, null);
        break;
      case 'clearAll':
        for (const p of [...this.planes.values()]) this.removePlane(p);
        this.bullets = [];
        this.queue = { A: [], B: [] };
        this.cooldownUntil.clear();
        break;
    }
  }

  // ------------------------------------------------------------------ helpers
  /**
   * Pengumuman besar di layar (otomatis menggantikan kerja host). Antrian pendek; prioritas
   * lebih tinggi menyalip. Yang terlalu lama antre dibuang supaya tidak basi.
   */
  announce(text, { team = null, priority = 1, sound = true } = {}) {
    const a = this.announcer;
    const item = { text, team, priority, born: this.time };
    a.queue.push(item);
    a.queue.sort((x, y) => y.priority - x.priority || x.born - y.born);
    if (a.queue.length > 3) a.queue.length = 3;
    if (sound) item.sound = true;
  }

  updateAnnouncer() {
    const a = this.announcer;
    if (a.current && this.time >= a.current.until) a.current = null;
    a.queue = a.queue.filter((q) => this.time - q.born < 6000);
    if (!a.current && a.queue.length) {
      const next = a.queue.shift();
      a.current = { ...next, start: this.time, until: this.time + CONFIG.ANNOUNCE_MS };
      if (next.sound) this.sound('announce', { priority: next.priority });
    }
  }

  /** Nama tim untuk diucapkan (huruf kecil supaya TTS tidak mengeja per huruf). */
  spokenTeam(t) {
    const n = this.tname(t).toLowerCase();
    return n.replace(/ (a|b)$/, (m) => m.toUpperCase());
  }

  voice(type, data = {}) {
    try {
      this.onVoice?.(type, data);
    } catch (e) {
      console.warn('voice error', e);
    }
  }

  /** Penonton masuk live (belum tentu main) → hanya disapa komentator. */
  handleEnter(ev) {
    if (!ev.userId) return;
    this.voice('enter', { userId: ev.userId, nickname: ev.nickname, uniqueId: ev.uniqueId, playing: this.planes.has(ev.userId) });
  }

  sound(name, data) {
    try {
      this.onSound?.(name, data);
    } catch (e) {
      console.warn('sound error', e);
    }
  }

  toast(text, team) {
    this.toasts.push({ text, team, until: this.time + CONFIG.TOAST_TTL_MS, born: this.time });
    while (this.toasts.length > CONFIG.TOAST_MAX) this.toasts.shift();
  }

  removePlane(p) {
    this.planes.delete(p.id);
    if (p.slot && p.slot.index >= 0) this.slots[p.team].release(p.slot);
    if (p.laserTarget) p.laserTarget = null;
  }

  boom(x, y, scale = 1) {
    this.explosions.push(new Explosion(x, y, this.time, scale));
    for (let i = 0; i < 14; i++) this.particles.push(new Particle(x, y, i % 2 ? '#ffd23f' : '#ff8c1a', this.time));
    this.sound('explode');
  }

  chooseTargetFor(p, now = this.time) {
    return chooseBotTarget(this, p, now);
  }

  puff(p) {
    for (let i = 0; i < 10; i++) this.particles.push(new Particle(p.x, p.y, '#cfd6e6', this.time));
  }

  countBots(team) {
    let n = 0;
    for (const p of this.planes.values()) if (p.isBot && p.team === team) n++;
    return n;
  }

  /** Mundurkan bot sampai jumlah bot di kubu ≤ keep. */
  retreatBots(team, keep) {
    keep = Math.max(0, keep);
    const bots = [...this.planes.values()].filter((p) => p.isBot && p.team === team);
    while (bots.length > keep) {
      const b = bots.pop();
      this.removePlane(b);
      this.retreats.push(new Retreat(b, this.time));
    }
  }

  nearestTarget(p) {
    let best = null;
    let bestD = Infinity;
    for (const q of this.planes.values()) {
      if (q.team === p.team || q.shielded) continue;
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
    return best;
  }

  /**
   * Tembak ke target. Bidik ke posisi target + sebagian prediksi gerak (AIM_LEAD).
   * Peluru tetap lurus (tidak homing). opts: spreadDeg, offsetDeg, damage, speed, big.
   */
  fire(p, target, opts = {}) {
    const speed = opts.speed || CONFIG.BULLET_SPEED;
    const dist = Math.hypot(target.x - p.x, target.y - p.y);
    const lead = (dist / speed) * CONFIG.AIM_LEAD;
    const tx = target.x + (target.vx || 0) * lead;
    const ty = target.y + (target.vy || 0) * lead;
    const spreadDeg = opts.spreadDeg ?? CONFIG.AIM_SPREAD_DEG;
    const spread = (Math.random() * 2 - 1) * spreadDeg * DEG + (opts.offsetDeg || 0) * DEG;
    const angle = Math.atan2(ty - p.y, tx - p.x) + spread;
    this.fireAngle(p, angle, opts);
    // twin gun (gift): peluru kedua sejajar
    if (p.twinUntil > this.time && !opts.noTwin) {
      const off = 12;
      const nx = -Math.sin(angle) * off;
      const ny = Math.cos(angle) * off;
      this.fireAngle(p, angle, { ...opts, dx: nx, dy: ny, silent: true });
    }
  }

  fireAngle(p, angle, opts = {}) {
    const r = 30 * (p.scale || 1);
    this.bullets.push(
      new Bullet({
        x: p.x + Math.cos(angle) * r + (opts.dx || 0),
        y: p.y + Math.sin(angle) * r + (opts.dy || 0),
        angle,
        team: p.team,
        ownerId: p.id,
        ownerName: p.uniqueId,
        ownerIsBot: p.isBot,
        ownerKind: p.kind,
        now: this.time,
        damage: opts.damage,
        speed: opts.speed,
        big: opts.big,
      }),
    );
    if (!opts.silent) this.sound('shoot', { team: p.team });
    p.muzzleUntil = this.time + 60;
    p.muzzleAngle = angle;
  }

  /**
   * Satu pintu untuk semua damage (peluru, laser, rudal, kamikaze, serangan udara).
   *  - Wingman: damage ke boss ×WINGMAN_BOSS_DAMAGE, dan tidak bisa memberi last hit
   *    ke musuh biasa (menyisakan 0,5 HP) → kill tetap milik manusia.
   * @returns true kalau target mati
   */
  applyDamage(target, dmg, src) {
    if (!this.planes.has(target.id) || target.shielded) return false;
    if (src.ownerKind === 'wingman') {
      if (target.kind === 'boss') dmg *= CONFIG.WINGMAN_BOSS_DAMAGE;
      else if (target.hp - dmg <= 0) {
        target.hp = Math.min(target.hp, 0.5);
        target.flashUntil = this.time + 80;
        return false;
      }
    }
    target.hp -= dmg;
    target.flashUntil = this.time + 80;
    if (target.hp <= 0) {
      this.kill(target, src);
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------------ rounds
  startRound({ forceMode } = {}) {
    const mode = forceMode || this.decideMode();
    if (mode !== this.mode) this.switchMode(mode);
    else if (mode === 'coop') this.clearMachines(); // ronde co-op baru: musuh/boss lama dibersihkan
    this.nextMode = null;
    this.round.number += 1;
    this.round.phase = 'play';
    this.round.timeLeft = CONFIG.ROUND_DURATION_S * 1000;
    this.round.winner = null;
    this.round.mvp = null;
    this.round.peakPlayers = 0;
    this.lastTickSec = null;
    this.leader = null;
    this.oneMinuteWarned = false;
    this.overdriveAnnounced.clear();
    this.sound('roundStart');
    this.scores = { A: 0, B: 0 };
    this.roundKills.clear();
    this.lastTeam.clear();
    for (const p of this.planes.values()) {
      p.hp = p.maxHp;
      p.streak = 0;
      if (!p.isBot) {
        this.lastTeam.set(p.id, p.team);
        this.roundKills.set(p.id, newStats(p.uniqueId, p.team));
      }
    }
    this.firstBloodDone = false;
    this.voice('newRound', { mode: this.mode });
    if (this.mode === 'coop') {
      this.announce('MODE CO-OP: SEMUA PILOT vs MESIN!', { priority: 3, team: 'A' });
      if (this.round.number > 0) this.voice('coopStart');
    }
  }

  /** Bersihkan musuh, boss, dan peluru/rudal (dipakai saat ronde co-op baru). */
  clearMachines() {
    for (const p of [...this.planes.values()]) {
      if (p.kind === 'enemy' || p.kind === 'boss') {
        this.removePlane(p);
        if (p.kind === 'enemy') this.retreats.push(new Retreat(p, this.time));
      }
    }
    this.bullets = [];
    this.missiles = [];
    this.coop.reset();
  }

  /** Ganti mode di awal ronde: bersihkan bot/musuh mode lama, pindahkan manusia ke kubu A (co-op). */
  switchMode(mode) {
    for (const p of [...this.planes.values()]) {
      if (p.isBot) {
        this.removePlane(p);
        if (p.kind !== 'boss') this.retreats.push(new Retreat(p, this.time));
      }
    }
    this.botRespawnQueue = { A: [], B: [] };
    this.bullets = [];
    this.missiles = [];
    this.mode = mode;
    if (mode === 'coop') {
      for (const p of [...this.planes.values()]) {
        if (p.team !== 'B') continue;
        // pindah kubu: spawn ulang di A (identitas & antrian gift tetap)
        const queue = p.giftQueue;
        this.removePlane(p);
        const np = this.spawn({ userId: p.id, uniqueId: p.uniqueId, nickname: p.nickname, avatarUrl: p.avatarUrl, team: 'A' }, { silent: true });
        if (np) np.giftQueue = queue;
      }
      this.coop.reset();
    }
  }

  endRound(winner) {
    if (this.round.phase === 'end') return;
    let mvp = null;
    let tapper = null;
    let gifter = null;
    const records = [];
    for (const [userId, r] of this.roundKills) {
      if (r.kills > 0 && (!mvp || r.kills > mvp.kills)) mvp = { userId, ...r };
      if (r.likes > 0 && (!tapper || r.likes > tapper.likes)) tapper = { userId, ...r };
      if (r.coins > 0 && (!gifter || r.coins > gifter.coins)) gifter = { userId, ...r };
      const best = this.sessionBest.get(userId) || 0;
      if (r.kills > best) {
        if (r.kills >= 3 && best > 0) records.push({ userId, uniqueId: r.uniqueId, kills: r.kills, prev: best });
        this.sessionBest.set(userId, r.kills);
      }
    }
    this.round.phase = 'end';
    this.round.winner = winner;
    this.round.mvp = mvp;
    this.round.tapper = tapper;
    this.round.gifter = gifter;
    this.round.records = records.slice(0, 3);
    this.nextMode = this.decideMode();
    for (const x of [tapper, gifter]) if (x) requestAvatar(x.userId, this.planes.get(x.userId)?.avatarUrl);
    this.round.endUntil = this.time + CONFIG.ROUND_END_SCREEN_MS;
    this.bullets = [];
    for (const p of this.planes.values()) {
      p.ammo = 0;
      p.laserUntil = 0;
      p.laserTarget = null;
      p.chargeUntil = 0;
      p.telegraphUntil = 0;
    }
    this.missiles = [];
    this.sound('roundEnd', { winner });
    if (this.bossDownSpoken) this.bossDownSpoken = false;
    else if (!winner) this.voice('draw');
    else if (this.mode === 'coop' && winner === 'B') this.voice('coopLose');
    else if (mvp) this.voice('roundWinMvp', { team: this.spokenTeam(winner), nickname: this.planes.get(mvp.userId)?.nickname, uniqueId: mvp.uniqueId });
    else this.voice('roundWin', { team: this.spokenTeam(winner) });
    if (mvp) requestAvatar(mvp.userId, this.planes.get(mvp.userId)?.avatarUrl);
    this.onRoundEnd?.({
      round: this.round.number,
      winner,
      scores: { ...this.scores },
      mvpUserId: mvp?.userId,
      players: [...this.roundKills].map(([userId, r]) => ({ userId, uniqueId: r.uniqueId, kills: r.kills })),
    });
  }

  updateRound(dtMs) {
    const r = this.round;
    if (r.phase === 'end') {
      if (this.time >= r.endUntil) this.startRound();
      return;
    }
    r.timeLeft -= dtMs;
    const secs = Math.ceil(r.timeLeft / 1000);
    if (this.mode === 'pvp' && r.phase === 'play' && !this.oneMinuteWarned && secs <= 60 && secs > 55) {
      this.oneMinuteWarned = true;
      this.announce('1 MENIT LAGI!', { priority: 2 });
      this.voice('oneMinute');
    }
    if (secs <= 10 && secs > 0 && secs !== this.lastTickSec) {
      this.lastTickSec = secs;
      this.sound('tick', { secs });
    }
    if (r.timeLeft > 0) return;
    r.timeLeft = 0;
    if (this.mode === 'coop') {
      this.endRound('B'); // waktu habis, boss belum jatuh → MESIN menang
      return;
    }
    if (r.phase === 'play') {
      if (this.scores.A === this.scores.B) {
        r.phase = 'sudden';
        r.timeLeft = CONFIG.SUDDEN_DEATH_S * 1000;
        this.lastTickSec = null;
        this.sound('suddenDeath');
        this.voice('suddenDeath');
        this.banners.push({ text: 'PENENTUAN! POIN PERTAMA MENANG', until: this.time + 3000, big: true });
      } else {
        this.endRound(this.scores.A > this.scores.B ? 'A' : 'B');
      }
    } else if (r.phase === 'sudden') {
      this.endRound(null); // seri
    }
  }

  // ------------------------------------------------------------------ combat
  kill(victim, bullet) {
    this.removePlane(victim);
    this.explosions.push(new Explosion(victim.x, victim.y, this.time, victim.scale || 1));
    const colors = [TEAM_COLORS[victim.team].main, TEAM_COLORS[victim.team].light, '#ffd23f', '#ff8c1a', '#ffffff'];
    for (let i = 0; i < 22; i++) this.particles.push(new Particle(victim.x, victim.y, colors[i % colors.length], this.time));
    this.shake = Math.min(12, this.shake + 5);
    this.sound('explode');
    this.cooldownUntil.set(victim.id, this.time + CONFIG.JOIN_COOLDOWN_MS);

    const scoring = !bullet.ownerIsBot || CONFIG.BOT_KILLS_COUNT;
    if (scoring) this.scores[bullet.team] += 1;
    if (!bullet.ownerIsBot) {
      const rk = this.roundKills.get(bullet.ownerId);
      if (rk) rk.kills += 1;
      else this.roundKills.set(bullet.ownerId, { uniqueId: bullet.ownerName, team: bullet.team, kills: 1 });
    }
    const shooter = this.planes.get(bullet.ownerId);
    if (shooter) {
      shooter.streak += 1;
      if (!shooter.isBot) {
        const s = shooter.streak;
        const who = `@${short(shooter.uniqueId)}`;
        const vd = { nickname: shooter.nickname, uniqueId: shooter.uniqueId, count: s };
        if (s === 3) {
          this.announce(`${who} ON FIRE! 🔥`, { team: shooter.team, priority: 2 });
          this.voice('streak3', vd);
        } else if (s === 5) {
          this.announce(`${who} ACE! ✈✈✈`, { team: shooter.team, priority: 3 });
          this.voice('streak5', vd);
        } else if (s >= 8 && s % 4 === 0) {
          this.announce(`${who} TAK TERHENTIKAN! ${s} BERUNTUN`, { team: shooter.team, priority: 3 });
          this.voice('streak8', vd);
        } else if (!this.firstBloodDone) {
          this.voice('firstBlood', vd);
        }
        this.firstBloodDone = true;
      }
    }
    if (scoring && this.round.phase === 'play' && this.mode === 'pvp') {
      const lead = this.scores.A === this.scores.B ? null : this.scores.A > this.scores.B ? 'A' : 'B';
      if (lead && this.leader && lead !== this.leader) {
        this.announce(`${this.tname(lead)} AMBIL ALIH!`, { team: lead, priority: 2 });
        this.voice('lead', { team: this.spokenTeam(lead) });
      }
      if (lead) this.leader = lead;
    }

    this.killfeed.push({
      killer: bullet.ownerName,
      killerIsBot: !!bullet.ownerIsBot,
      killerTeam: bullet.team,
      victim: victim.uniqueId,
      victimIsBot: !!victim.isBot, // penonton asli tidak disebut namanya sebagai korban
      victimTeam: victim.team,
      until: this.time + CONFIG.KILLFEED_TTL_MS,
    });
    while (this.killfeed.length > CONFIG.KILLFEED_MAX) this.killfeed.shift();

    if (victim.kind === 'bot') {
      this.botRespawnQueue[victim.team].push(this.time + CONFIG.BOT_RESPAWN_DELAY_MS);
      this.botRespawnQueue[victim.team].sort((a, b) => a - b);
    }
    if (victim.kind === 'player' && this.mode === 'coop') this.coop.onHumanDeath(this.time);
    if (victim.kind === 'boss' && this.mode === 'coop') {
      this.shake = 20;
      for (let i = 0; i < 4; i++) this.airstrikes.push({ x: victim.x + (Math.random() - 0.5) * 160, y: victim.y + (Math.random() - 0.5) * 80, at: this.time + i * 150 });
      this.announce('BOSS JATUH! 🏆', { priority: 3, team: 'A' });
      this.voice('bossDown');
      this.bossDownSpoken = true;
      this.endRound('A');
      return;
    }
    // Penonton yang pesawatnya jatuh TIDAK disebut namanya di layar (dipermalukan di depan umum
    // = risiko "Harassment and Bullying"). Cukup info umum, maksimal sekali per 12 dtk.
    if (!victim.isBot && this.time >= (this.rejoinHintAt || 0)) {
      this.rejoinHintAt = this.time + 12000;
      this.banners.push({ text: 'Pesawatmu jatuh? Komen JOIN buat terbang lagi', until: this.time + 3000 });
      while (this.banners.length > 2) this.banners.shift();
    }

    if (this.round.phase === 'sudden' && scoring) this.endRound(bullet.team);
    else if (this.mode === 'pvp' && this.round.phase === 'play' && this.scores[bullet.team] >= this.targetKills()) {
      this.endRound(bullet.team);
    }
  }

  // ------------------------------------------------------------------ laser overdrive
  updateLaser(p, now) {
    if (now < p.laserUntil) {
      if (now < p.laserNextTick) return;
      p.laserNextTick += CONFIG.LASER_TICK_MS;
      let t = p.laserTarget;
      if (!t || !this.planes.has(t.id) || t.shielded) t = p.laserTarget = this.nearestTarget(p);
      if (!t) return;
      if (Math.random() < 0.6) this.particles.push(new Particle(t.x, t.y, TEAM_COLORS[p.team].light, now));
      const src = { team: p.team, ownerId: p.id, ownerName: p.uniqueId, ownerIsBot: false, ownerKind: 'player' };
      if (this.applyDamage(t, CONFIG.LASER_TICK_DAMAGE, src)) p.laserTarget = null;
      return;
    }
    if (p.laserUntil) {
      // beam baru selesai → mulai cooldown, reset status beam
      p.laserCdUntil = p.laserUntil + CONFIG.LASER_COOLDOWN_MS;
      p.laserUntil = 0;
      p.laserTarget = null;
    }
    if (!p.power.full || now < p.laserCdUntil) return;
    const t = this.nearestTarget(p);
    if (!t) return; // meter disimpan sampai ada target
    this.fireLaser(p, t, now);
  }

  fireLaser(p, t, now) {
    p.power.consume();
    p.laserTarget = t;
    p.laserUntil = now + CONFIG.LASER_DURATION_MS;
    p.laserNextTick = now;
    this.sound('laser', { team: p.team });
    if (!this.overdriveAnnounced.has(p.id)) {
      // umumkan sekali per pemain per ronde: mengajari penonton bahwa tap cepat = laser
      this.overdriveAnnounced.add(p.id);
      this.announce(`@${short(p.uniqueId)} OVERDRIVE! ⚡ LASER`, { team: p.team, priority: 1 });
    }
  }

  // ------------------------------------------------------------------ bots
  /** Bot per kubu: tetap BOTS_PER_TEAM, kecuali live sudah ramai (bot pensiun pelan-pelan). */
  botsWanted() {
    const real = this.realCount('A') + this.realCount('B');
    return real >= CONFIG.BOT_RETIRE_AT_PLAYERS ? 0 : CONFIG.BOTS_PER_TEAM;
  }

  updateBots() {
    if (this.mode !== 'pvp' || !this.botsEnabled || this.round.phase === 'end') return;
    const want = this.botsWanted();
    for (const team of ['A', 'B']) {
      const q = this.botRespawnQueue[team];
      const missing = want - this.countBots(team);
      if (missing <= 0) {
        q.length = 0; // live ramai: bot yang ada tetap bertarung, yang mati tidak diganti
        continue;
      }
      if (q.length > missing) q.splice(0, q.length - missing);
      let spawnNow = false;
      if (missing > q.length) {
        // kursi bot kosong tanpa antrian (awal game / bot baru diaktifkan) → isi bertahap
        if (this.time >= this.botSpawnAt[team]) {
          this.botSpawnAt[team] = this.time + 1500;
          spawnNow = true;
        }
      } else if (q[0] <= this.time) {
        q.shift();
        spawnNow = true;
      }
      if (spawnNow) {
        const used = new Set([...this.planes.values()].filter((p) => p.isBot).map((p) => p.uniqueId));
        const personality = rollPersonality();
        const label = PERSONALITIES[personality].label;
        let n = 1;
        while (used.has(botName(label, n))) n++;
        const name = botName(label, n);
        const bot = this.spawn({ userId: `bot-${name}`, uniqueId: name, nickname: name, avatarUrl: null, team }, { isBot: true, kind: 'bot' });
        if (bot) {
          bot.personality = personality;
          bot.ai = { ...PERSONALITIES[personality] };
        }
      }
    }
  }

  // ------------------------------------------------------------------ queue
  updateQueue() {
    for (const team of ['A', 'B']) {
      const q = this.queue[team];
      while (q.length && this.realCount(team) < CONFIG.MAX_PLANES_PER_TEAM) {
        const item = q.shift();
        if (this.time - item.ts > CONFIG.QUEUE_EXPIRE_MS) continue;
        if (this.planes.has(item.ev.userId)) continue;
        this.spawn(item.ev);
      }
      // buang yang kedaluwarsa
      if (q.length && this.time - q[0].ts > CONFIG.QUEUE_EXPIRE_MS) {
        this.queue[team] = q.filter((i) => this.time - i.ts <= CONFIG.QUEUE_EXPIRE_MS);
      }
    }
  }

  // ------------------------------------------------------------------ tick
  /** Satu langkah simulasi (dt detik, fixed 1/60). Urutan sesuai TRD §5.6. */
  tick(dt) {
    const dtMs = dt * 1000;
    this.time += dtMs;
    const now = this.time;

    // 1. event
    this.processInbox();

    this.updatePeakPlayers();

    // 2. orbit (+ wingman gift yang habis waktunya pulang)
    for (const p of [...this.planes.values()]) {
      if (p.expireAt && now >= p.expireAt) {
        this.removePlane(p);
        this.retreats.push(new Retreat(p, now));
        continue;
      }
      p.update(now);
    }
    this.retreats = this.retreats.filter((r) => r.update(dt));

    // 3. tembakan
    if (this.round.phase !== 'end') {
      for (const p of [...this.planes.values()]) {
        if (!this.planes.has(p.id)) continue;
        if (p.isBot) {
          // musuh co-op & boss diatur coop.js; bot PvP & wingman di sini
          if (p.kind === 'bot' || p.kind === 'wingman') updateBotFire(this, p, dtMs, now);
        } else {
          // like mengalir → ammo; interval tembak mengikuti kecepatan tap
          const released = p.power.update(dtMs, now);
          if (released) p.ammo = Math.min(p.ammo + released, CONFIG.AMMO_CAP);
          p.fireCd -= dtMs;
          const overdrive = p.overdriveUntil > now; // gift: tembak cepat tanpa makan ammo
          if ((p.ammo > 0 || overdrive) && p.fireCd <= 0) {
            const t = this.nearestTarget(p);
            if (t) {
              this.fire(p, t);
              if (!overdrive) p.ammo -= 1;
              p.fireCd = overdrive ? 200 : p.power.fireInterval(now);
            }
          }
          this.updateLaser(p, now);
          this.updateGifts(p, now);
        }
      }
      if (this.mode === 'coop') this.coop.update(dtMs, now);
    }

    // rudal gift
    for (const m of this.missiles) {
      m.update(dt, now, (mm) => this.nearestTarget({ team: mm.team, x: mm.x, y: mm.y }));
      if (m.dead) continue;
      for (const q of this.planes.values()) {
        if (q.team === m.team || q.shielded) continue;
        if ((q.x - m.x) ** 2 + (q.y - m.y) ** 2 > q.hitR * q.hitR) continue;
        m.dead = true;
        this.particles.push(new Particle(m.x, m.y, '#ff8c1a', now));
        this.applyDamage(q, m.damage, m);
        this.sound('hit');
        break;
      }
    }
    this.missiles = this.missiles.filter((m) => !m.dead);
    this.airstrikes = this.airstrikes.filter((a) => now - a.at < 600);

    // 4. peluru + 5. tabrakan
    for (const b of this.bullets) {
      b.update(dt, now);
      if (b.dead) continue;
      for (const p of this.planes.values()) {
        if (p.team === b.team || p.shielded) continue;
        if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 > p.hitR * p.hitR) continue;
        b.dead = true;
        for (let i = 0; i < 3; i++) this.particles.push(new Particle(b.x, b.y, '#ffe9a8', now));
        // 6. kematian & skor (peluru pertama yang diproses dapat credit)
        if (!this.applyDamage(p, b.damage, b)) this.sound('hit');
        break;
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead);

    // 7. bot, antrian
    this.updateBots();
    this.updateQueue();

    // 8. ronde + announcer
    this.updateRound(dtMs);
    this.updateAnnouncer();

    // 9. cleanup
    this.explosions = this.explosions.filter((e) => !e.done(now));
    this.particles = this.particles.filter((p) => p.update(dt, now));
    if (this.particles.length > 600) this.particles.splice(0, this.particles.length - 600);
    this.toasts = this.toasts.filter((t) => t.until > now);
    this.killfeed = this.killfeed.filter((k) => k.until > now);
    this.banners = this.banners.filter((b) => b.until > now);
    if (this.hint && this.hint.until <= now) this.hint = null;
    this.shake *= 0.9;
    if (this.cooldownUntil.size > 2000) {
      for (const [id, t] of this.cooldownUntil) if (t < now) this.cooldownUntil.delete(id);
    }
  }

  topPlayers(n = 3) {
    return [...this.roundKills]
      .filter(([, r]) => r.kills > 0)
      .sort((a, b) => b[1].kills - a[1].kills)
      .slice(0, n)
      .map(([userId, r]) => ({ userId, ...r }));
  }

  // ------------------------------------------------------------------ snapshot
  snapshot() {
    return {
      v: 1,
      mode: this.mode,
      round: {
        number: this.round.number,
        phase: this.round.phase,
        timeLeft: this.round.timeLeft,
        peakPlayers: this.round.peakPlayers,
      },
      scores: { ...this.scores },
      roundKills: [...this.roundKills],
      planes: [...this.planes.values()]
        .filter((p) => !p.isBot)
        .map((p) => ({
          userId: p.id,
          uniqueId: p.uniqueId,
          nickname: p.nickname,
          avatarUrl: p.avatarUrl,
          team: p.team,
          hp: p.hp,
          slotIndex: p.slot.index,
        })),
      queue: {
        A: this.queue.A.map((q) => q.ev),
        B: this.queue.B.map((q) => q.ev),
      },
    };
  }

  restore(s) {
    if (!s || s.v !== 1) return false;
    this.round.number = s.round?.number ?? 1;
    this.round.phase = s.round?.phase === 'sudden' ? 'sudden' : 'play';
    this.round.timeLeft = Math.max(1000, s.round?.timeLeft ?? CONFIG.ROUND_DURATION_S * 1000);
    if (s.round?.phase === 'end') this.round.timeLeft = CONFIG.ROUND_DURATION_S * 1000;
    this.round.peakPlayers = s.round?.peakPlayers | 0;
    this.scores = { A: s.scores?.A | 0, B: s.scores?.B | 0 };
    this.roundKills = new Map(Array.isArray(s.roundKills) ? s.roundKills : []);
    for (const p of s.planes || []) {
      if (!p?.userId || (p.team !== 'A' && p.team !== 'B')) continue;
      if (this.planes.has(p.userId)) continue;
      this.spawn(p, { slotIndex: p.slotIndex, hp: p.hp, silent: true });
    }
    for (const t of ['A', 'B']) {
      for (const ev of s.queue?.[t] || []) this.queue[t].push({ ev, ts: this.time });
    }
    this.toast('State ronde dipulihkan', null);
    return true;
  }
}

function botName(label, n) {
  return `${label}-${n}`;
}

function newStats(uniqueId, team) {
  return { uniqueId, team, kills: 0, likes: 0, coins: 0 };
}

export function short(name, n = 12) {
  name = String(name || '');
  // nama kasar tidak ditampilkan utuh di layar (live bisa dibatasi karena teks di layar)
  if (isRudeName(name)) name = name.slice(0, 2) + '•••';
  return name.length > n ? name.slice(0, n - 1) + '…' : name;
}
