// Plane, Bullet, Explosion, Particle.
import { CONFIG } from './config.js';
import { orbitPose } from './orbit.js';

export class Plane {
  constructor({ userId, uniqueId, nickname, avatarUrl, team, isBot = false, slot, orbit, now }) {
    this.id = userId;
    this.uniqueId = uniqueId;
    this.nickname = nickname || uniqueId;
    this.avatarUrl = avatarUrl || null;
    this.team = team;
    this.isBot = isBot;
    this.slot = slot;
    this.orbit = orbit;
    this.hp = CONFIG.MAX_HP;
    this.ammo = 0;
    this.fireCd = 0;
    this.botCd = isBot ? CONFIG.BOT_FIRE_INTERVAL_MS * (0.5 + Math.random()) : 0;
    this.spawnedAt = now;
    this.shieldUntil = now + CONFIG.SPAWN_SHIELD_MS;
    this.flashUntil = 0;
    this.muzzleUntil = 0;
    this.glowUntil = 0;
    this.streak = 0;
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
    this._now = now;
    const p = orbitPose(this.orbit, now / 1000);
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
  constructor({ x, y, angle, team, ownerId, ownerName, ownerIsBot, now }) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * CONFIG.BULLET_SPEED;
    this.vy = Math.sin(angle) * CONFIG.BULLET_SPEED;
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
