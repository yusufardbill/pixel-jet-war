// Plane, Bullet, Explosion, Particle.
import { CONFIG } from './config.js';
import { orbitPose, stepFlight } from './orbit.js';
import { LikePower } from './power.js';

export class Plane {
  constructor({ userId, uniqueId, nickname, avatarUrl, team, isBot = false, slot, orbit, flight = null, now, kind, maxHp, scale = 1 }) {
    this.id = userId;
    this.uniqueId = uniqueId;
    this.nickname = nickname || uniqueId;
    this.avatarUrl = avatarUrl || null;
    this.team = team;
    this.isBot = isBot;
    this.slot = slot;
    this.orbit = orbit;
    this.flight = flight; // model terbang bebas; null → orbit (boss)
    this.bank = 0;
    this.frozen = false; // tes: kunci posisi
    // kind: 'player' | 'bot' (PvP) | 'wingman' (sekutu) | 'enemy' (co-op) | 'boss'
    this.kind = kind || (isBot ? 'bot' : 'player');
    this.maxHp = maxHp || CONFIG.MAX_HP;
    this.hp = this.maxHp;
    this.scale = scale;
    this.hitR = CONFIG.HIT_RADIUS * (scale > 1 ? scale * 0.9 : 1);
    this.ammo = 0;
    this.fireCd = 0;
    this.botCd = isBot ? CONFIG.BOT_FIRE_INTERVAL_MS * (0.5 + Math.random()) : 0;
    this.spawnedAt = now;
    this.shieldUntil = now + CONFIG.SPAWN_SHIELD_MS;
    this.flashUntil = 0;
    this.muzzleUntil = 0;
    this.glowUntil = 0;
    this.streak = 0;
    this.power = isBot ? null : new LikePower();
    // laser overdrive
    this.laserUntil = 0; // > now → beam aktif
    this.laserNextTick = 0;
    this.laserTarget = null;
    this.laserCdUntil = 0;
    // AI bot/musuh (diisi botai.js / coop.js)
    this.personality = null; // 'rookie' | 'hunter' | 'sniper' | 'kamikaze' | ...
    this.ai = null; // { interval, spread, damage, burst, ... }
    this.target = null;
    this.targetUntil = 0;
    this.chargeUntil = 0; // sniper: sedang membidik (telegraph)
    this.diving = false; // kamikaze
    this.expireAt = 0; // wingman dari gift: hilang setelah ini
    // efek gift
    this.giftQueue = [];
    this.giftLockUntil = 0;
    this.twinUntil = 0;
    this.overdriveUntil = 0;
    this.telegraphUntil = 0; // boss: serangan besar akan datang
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.spawnAnim = 0; // 0→1 selama 300ms (scale-in)
    // cache render
    this.label = null;
    this.badge = null;
    this.badgeFromAvatar = false;
    this.update(now);
  }

  get shielded() {
    return this._now < this.shieldUntil;
  }

  update(now) {
    const dt = this._now === undefined ? 0 : Math.max(0, Math.min(0.1, (now - this._now) / 1000));
    this._now = now;
    if (this.diving || this.frozen) return; // kamikaze digerakkan coop.js
    const p = this.flight && !this.orbitOverride ? stepFlight(this.flight, dt, now) : orbitPose(this.orbit, now / 1000);
    this.bank = p.bank || 0;
    this.x = p.x;
    this.y = p.y;
    this.angle = p.angle;
    this.vx = p.vx;
    this.vy = p.vy;
    this.spawnAnim = Math.min(1, (now - this.spawnedAt) / 300);
  }

  get streakLabel() {
    if (this.streak >= 5) return 'ACE';
    if (this.streak >= 3) return 'ON FIRE 🔥';
    return null;
  }
}

/** Pesawat bot yang sedang mundur keluar layar (bukan meledak). */
export class Retreat {
  constructor(plane, now) {
    this.plane = plane;
    this.start = now;
    this.x = plane.x;
    this.y = plane.y;
    this.vy = plane.team === 'A' ? 500 : -500; // A turun keluar bawah, B naik keluar atas
    this.angle = plane.team === 'A' ? Math.PI / 2 : -Math.PI / 2;
  }
  update(dt) {
    this.y += this.vy * dt;
    return this.y > -150 && this.y < CONFIG.HEIGHT + 150;
  }
}

export class Bullet {
  constructor({ x, y, angle, team, ownerId, ownerName, ownerIsBot, now, damage = CONFIG.BULLET_DAMAGE, speed = CONFIG.BULLET_SPEED, ownerKind = 'player', big = false }) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.damage = damage;
    this.ownerKind = ownerKind;
    this.big = big;
    this.angle = angle;
    this.team = team;
    this.ownerId = ownerId;
    this.ownerName = ownerName;
    this.ownerIsBot = ownerIsBot;
    this.dieAt = now + CONFIG.BULLET_LIFETIME_MS;
    this.dead = false;
  }
  update(dt, now) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (
      now >= this.dieAt ||
      this.x < -50 ||
      this.x > CONFIG.WIDTH + 50 ||
      this.y < CONFIG.ZONE_B.top - 10 || // jangan masuk area HUD/leaderboard
      this.y > CONFIG.ZONE_A.bottom + 10
    ) {
      this.dead = true;
    }
  }
}

/** Rudal homing dari gift (bukan peluru biasa: berbelok mengejar target). */
export class Missile {
  constructor({ x, y, angle, target, team, ownerId, ownerName, now, damage = 1 }) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 260;
    this.target = target;
    this.team = team;
    this.ownerId = ownerId;
    this.ownerName = ownerName;
    this.ownerIsBot = false;
    this.ownerKind = 'player';
    this.damage = damage;
    this.born = now;
    this.dieAt = now + 4000;
    this.dead = false;
    this.trail = [];
  }
  update(dt, now, retarget) {
    if (!this.target || this.target.hp <= 0) this.target = retarget(this);
    if (this.target) {
      const want = Math.atan2(this.target.y - this.y, this.target.x - this.x);
      let d = want - this.angle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const turn = 5 * dt;
      this.angle += Math.max(-turn, Math.min(turn, d));
    }
    this.speed = Math.min(780, this.speed + 900 * dt);
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 8) this.trail.shift();
    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;
    if (now >= this.dieAt) this.dead = true;
  }
}

export class Explosion {
  constructor(x, y, now, scale = 1) {
    this.x = x;
    this.y = y;
    this.start = now;
    this.scale = scale;
    this.duration = 400;
  }
  frame(now) {
    return Math.floor(((now - this.start) / this.duration) * 6);
  }
  done(now) {
    return now - this.start >= this.duration;
  }
}

export class Particle {
  constructor(x, y, color, now) {
    const a = Math.random() * Math.PI * 2;
    const s = 120 + Math.random() * 360;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(a) * s;
    this.vy = Math.sin(a) * s;
    this.color = color;
    this.size = 4 + Math.floor(Math.random() * 3) * 4;
    this.start = now;
    this.life = 400 + Math.random() * 500;
  }
  update(dt, now) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.94;
    this.vy *= 0.94;
    return now - this.start < this.life;
  }
  alpha(now) {
    return Math.max(0, 1 - (now - this.start) / this.life);
  }
}
