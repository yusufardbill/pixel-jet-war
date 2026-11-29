// State, update loop, dan aturan game (TRD §3).
import { CONFIG, TEAM_COLORS } from './config.js';
import { SlotGrid, makeOrbit } from './orbit.js';
import { Plane, Bullet, Explosion, Particle, Retreat } from './entities.js';
import { requestAvatar } from './avatars.js';

const DEG = Math.PI / 180;
const other = (t) => (t === 'A' ? 'B' : 'A');
const teamName = (t) => (t === 'A' ? CONFIG.TEAM_A_NAME : CONFIG.TEAM_B_NAME);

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

    // UI feeds
    this.toasts = [];
    this.killfeed = [];
    this.banners = [];
    this.hint = null;

    /** callback(roundSummary) — dipasang main.js untuk kirim ke server */
    this.onRoundEnd = null;
    /** callback(name, data) — hook efek suara (audio.js) */
    this.onSound = null;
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
        else if (ev.type === 'admin') this.handleAdmin(ev);
      } catch (e) {
        console.error('event error', ev, e);
      }
    }
  }

  realCount(team) {
    let n = 0;
    for (const p of this.planes.values()) if (p.team === team && !p.isBot) n++;
    return n;
  }

  handleJoin(ev) {
    const { userId } = ev;
    if (!userId || !ev.uniqueId) return;
    if (this.planes.has(userId)) return; // masih hidup → abaikan
    if (this.time < (this.cooldownUntil.get(userId) ?? -Infinity)) return;
    if (this.queue.A.some((q) => q.ev.userId === userId) || this.queue.B.some((q) => q.ev.userId === userId)) {
      return;
    }

    let team = ev.team;
    if (team !== 'A' && team !== 'B') {
      team = this.lastTeam.get(userId) ?? this.smallerTeam();
    }

    if (this.realCount(team) >= CONFIG.MAX_PLANES_PER_TEAM) {
      this.queue[team].push({ ev: { ...ev, team }, ts: this.time });
      this.toast(`${teamName(team)} penuh, @${short(ev.uniqueId)} antrian #${this.queue[team].length}`, team);
      return;
    }
    this.spawn({ ...ev, team });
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
    // Pemain asli menggantikan bot di kubu yang sama.
    let slot = opts.slotIndex !== undefined
      ? this.slots[team].acquireIndex(opts.slotIndex, ev.userId)
      : this.slots[team].acquire(ev.userId);
    if (!slot && !opts.isBot) {
      // slot habis karena bot → paksa mundurkan satu bot
      this.retreatBots(team, this.countBots(team) - 1);
      slot = this.slots[team].acquire(ev.userId);
    }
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
      now: this.time,
    });
    if (opts.hp !== undefined) plane.hp = Math.max(1, Math.min(CONFIG.MAX_HP, opts.hp));
    this.planes.set(plane.id, plane);
    this.cooldownUntil.set(plane.id, this.time + CONFIG.JOIN_COOLDOWN_MS);
    if (!plane.isBot) {
      this.lastTeam.set(plane.id, team);
      requestAvatar(plane.id, plane.avatarUrl);
      if (!this.roundKills.has(plane.id)) {
        this.roundKills.set(plane.id, { uniqueId: plane.uniqueId, team, kills: 0 });
      }
      this.roundKills.get(plane.id).team = team;
      if (!opts.silent) {
        this.toast(`✈ @${short(plane.uniqueId)} gabung ${teamName(team)}`, team);
        this.sound('join', { team });
      }
    }
    return plane;
  }

  handleLike(ev) {
    const plane = this.planes.get(ev.userId);
    if (!plane || plane.isBot) {
      if (this.time - this.lastLikeHintAt >= CONFIG.NO_TARGET_HINT_THROTTLE_MS) {
        this.lastLikeHintAt = this.time;
        this.hint = { text: 'Komen A / B dulu buat dapet pesawat ✈', until: this.time + 3500 };
      }
      return;
    }
    if (ev.avatarUrl && !plane.avatarUrl) {
      plane.avatarUrl = ev.avatarUrl;
      requestAvatar(plane.id, plane.avatarUrl);
    }
    if (this.round.phase === 'end') return; // tembakan dimatikan
    const n = Math.max(1, Number(ev.count) || 1);
    plane.ammo = Math.min(plane.ammo + n, CONFIG.AMMO_CAP);
    plane.glowUntil = this.time + 350;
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
    this.slots[p.team].release(p.slot);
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

  fire(p, target) {
    // Bidik ke posisi target + sebagian prediksi gerak (AIM_LEAD 0 = posisi saat ini,
    // 1 = intercept penuh). Peluru tetap lurus, tidak homing.
    const dist = Math.hypot(target.x - p.x, target.y - p.y);
    const lead = (dist / CONFIG.BULLET_SPEED) * CONFIG.AIM_LEAD;
    const tx = target.x + (target.vx || 0) * lead;
    const ty = target.y + (target.vy || 0) * lead;
    const spread = (Math.random() * 2 - 1) * CONFIG.AIM_SPREAD_DEG * DEG;
    const angle = Math.atan2(ty - p.y, tx - p.x) + spread;
    this.bullets.push(
      new Bullet({
        x: p.x + Math.cos(angle) * 30,
        y: p.y + Math.sin(angle) * 30,
        angle,
        team: p.team,
        ownerId: p.id,
        ownerName: p.uniqueId,
        ownerIsBot: p.isBot,
        now: this.time,
      }),
    );
    this.sound('shoot', { team: p.team });
    p.muzzleUntil = this.time + 60;
    p.muzzleAngle = angle;
  }

  // ------------------------------------------------------------------ rounds
  startRound() {
    this.round.number += 1;
    this.round.phase = 'play';
    this.round.timeLeft = CONFIG.ROUND_DURATION_S * 1000;
    this.round.winner = null;
    this.round.mvp = null;
    this.round.peakPlayers = 0;
    this.lastTickSec = null;
    this.sound('roundStart');
    this.scores = { A: 0, B: 0 };
    this.roundKills.clear();
    this.lastTeam.clear();
    for (const p of this.planes.values()) {
      p.hp = CONFIG.MAX_HP;
      p.streak = 0;
      if (!p.isBot) {
        this.lastTeam.set(p.id, p.team);
        this.roundKills.set(p.id, { uniqueId: p.uniqueId, team: p.team, kills: 0 });
      }
    }
  }

  endRound(winner) {
    if (this.round.phase === 'end') return;
    let mvp = null;
    for (const [userId, r] of this.roundKills) {
      if (r.kills > 0 && (!mvp || r.kills > mvp.kills)) mvp = { userId, ...r };
    }
    this.round.phase = 'end';
    this.round.winner = winner;
    this.round.mvp = mvp;
    this.round.endUntil = this.time + CONFIG.ROUND_END_SCREEN_MS;
    this.bullets = [];
    for (const p of this.planes.values()) p.ammo = 0;
    this.sound('roundEnd', { winner });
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
    if (secs <= 10 && secs > 0 && secs !== this.lastTickSec) {
      this.lastTickSec = secs;
      this.sound('tick', { secs });
    }
    if (r.timeLeft > 0) return;
    r.timeLeft = 0;
    if (r.phase === 'play') {
      if (this.scores.A === this.scores.B) {
        r.phase = 'sudden';
        r.timeLeft = CONFIG.SUDDEN_DEATH_S * 1000;
        this.lastTickSec = null;
        this.sound('suddenDeath');
        this.banners.push({ text: 'SUDDEN DEATH! KILL PERTAMA MENANG', until: this.time + 3000, big: true });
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
    this.explosions.push(new Explosion(victim.x, victim.y, this.time, 1));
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
    if (shooter) shooter.streak += 1;

    this.killfeed.push({
      killer: bullet.ownerName,
      killerTeam: bullet.team,
      victim: victim.uniqueId,
      victimTeam: victim.team,
      until: this.time + CONFIG.KILLFEED_TTL_MS,
    });
    while (this.killfeed.length > CONFIG.KILLFEED_MAX) this.killfeed.shift();

    if (victim.isBot) {
      this.botRespawnQueue[victim.team].push(this.time + CONFIG.BOT_RESPAWN_DELAY_MS);
      this.botRespawnQueue[victim.team].sort((a, b) => a - b);
    }
    if (!victim.isBot) {
      this.banners.push({ text: `@${short(victim.uniqueId)} tertembak! Komen JOIN buat balik`, until: this.time + 3000 });
      while (this.banners.length > 2) this.banners.shift();
    }

    if (this.round.phase === 'sudden' && scoring) this.endRound(bullet.team);
    else if (this.round.phase === 'play' && this.scores[bullet.team] >= this.targetKills()) {
      this.endRound(bullet.team);
    }
  }

  // ------------------------------------------------------------------ bots
  /** Bot per kubu: tetap BOTS_PER_TEAM, kecuali live sudah ramai (bot pensiun pelan-pelan). */
  botsWanted() {
    const real = this.realCount('A') + this.realCount('B');
    return real >= CONFIG.BOT_RETIRE_AT_PLAYERS ? 0 : CONFIG.BOTS_PER_TEAM;
  }

  updateBots() {
    if (!this.botsEnabled || this.round.phase === 'end') return;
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
        let n = 1;
        while (used.has(botName(n))) n++;
        const name = botName(n);
        this.spawn({ userId: `bot-${name}`, uniqueId: name, nickname: name, avatarUrl: null, team }, { isBot: true });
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

    // 2. orbit
    for (const p of this.planes.values()) p.update(now);
    this.retreats = this.retreats.filter((r) => r.update(dt));

    // 3. tembakan
    if (this.round.phase !== 'end') {
      for (const p of this.planes.values()) {
        if (p.isBot) {
          p.botCd -= dtMs;
          if (p.botCd <= 0) {
            const t = this.nearestTarget(p);
            if (t) this.fire(p, t);
            p.botCd = CONFIG.BOT_FIRE_INTERVAL_MS * (0.7 + Math.random() * 0.6);
          }
        } else {
          p.fireCd -= dtMs;
          if (p.ammo > 0 && p.fireCd <= 0) {
            const t = this.nearestTarget(p);
            if (t) {
              this.fire(p, t);
              p.ammo -= 1;
              p.fireCd = CONFIG.FIRE_INTERVAL_MS;
            }
          }
        }
      }
    }

    // 4. peluru + 5. tabrakan
    const r2 = CONFIG.HIT_RADIUS * CONFIG.HIT_RADIUS;
    for (const b of this.bullets) {
      b.update(dt, now);
      if (b.dead) continue;
      for (const p of this.planes.values()) {
        if (p.team === b.team || p.shielded) continue;
        if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 > r2) continue;
        b.dead = true;
        p.hp -= CONFIG.BULLET_DAMAGE;
        p.flashUntil = now + 80;
        for (let i = 0; i < 3; i++) this.particles.push(new Particle(b.x, b.y, '#ffe9a8', now));
        // 6. kematian & skor (peluru pertama yang diproses dapat credit)
        if (p.hp <= 0) this.kill(p, b);
        else this.sound('hit');
        break;
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead);

    // 7. bot, antrian
    this.updateBots();
    this.updateQueue();

    // 8. ronde
    this.updateRound(dtMs);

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

function botName(n) {
  return `BOT-${String(n).padStart(2, '0')}`;
}

export function short(name, n = 12) {
  name = String(name || '');
  return name.length > n ? name.slice(0, n - 1) + '…' : name;
}
