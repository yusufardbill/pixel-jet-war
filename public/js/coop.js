// Mode Co-op Survival (untuk 1–2 penonton aktif): semua manusia satu kubu (A) + 2 wingman,
// melawan gelombang musuh mesin lalu boss. Sumber angka: reports/Riset MVP 2 Pixel Jet War.md.
//
//  - Gelombang: anggaran ancaman budget(w) = 4 + 3w (×1,5 tiap gelombang ke-3, lalu jeda lebih lama),
//    diskalakan jumlah manusia. Biaya: drone 1, kamikaze 2, gunship 3, elite 5.
//  - Boss datang saat sisa waktu ≤ COOP_BOSS_AT_S. HP = BOSS_BASE_HP × (1 + 0,6·(n−1)).
//    3 segmen HP; tiap segmen menambah serangan; serangan besar ditandai (telegraph) dulu.
//  - Threat level 1–5 terlihat di layar; dinilai tiap 5 dtk, maks berubah 1 level / 20 dtk.
//    Mengatur kecepatan tembak & akurasi musuh (bukan HP) → adil dan bisa dibaca.
import { CONFIG } from './config.js';
import { updateBotFire } from './botai.js';

export const ENEMY_TYPES = {
  drone: { cost: 1, hp: 5, interval: 2200, spread: 14, damage: 1, label: 'DRONE', minWave: 1 },
  kamikaze: { cost: 2, hp: 4, noGun: true, label: 'KAMIKAZE', minWave: 2, diveDamage: 3 },
  gunship: { cost: 3, hp: 12, interval: 1500, spread: 10, damage: 1, burst: 2, label: 'GUNSHIP', minWave: 2 },
  elite: { cost: 5, hp: 20, interval: 1000, spread: 7, damage: 1, label: 'ELITE', minWave: 4, preferHumans: true },
};

// threat level 1..5 → pengali kecepatan tembak & sebaran (spread 18° → 6° di level 5)
const THREAT_FIRE = [0.6, 0.8, 1.0, 1.15, 1.3];
const THREAT_SPREAD = [18, 14, 10, 8, 6];

export class CoopDirector {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.wave = 0;
    this.pending = []; // tipe musuh yang menunggu spawn
    this.nextSpawnAt = 0;
    this.nextWaveAt = this.game.time + 2500;
    this.phase = 'waves'; // 'waves' | 'bossIncoming' | 'boss'
    this.waveState = 'between'; // 'between' | 'active'
    this.boss = null;
    this.bossAt = 0;
    this.bossSegment = 1;
    this.threat = CONFIG.THREAT_START;
    this.threatChangedAt = this.game.time;
    this.nextThreatEval = this.game.time + CONFIG.THREAT_EVAL_MS;
    this.humanDeaths = []; // waktu kematian manusia (untuk DDA)
    this.wingRespawn = []; // waktu respawn wingman
    this.wingSeq = 0;
    this.enemySeq = 0;
  }

  get mult() {
    const i = this.threat - 1;
    return { fire: THREAT_FIRE[i], spread: THREAT_SPREAD[i] / 10 };
  }

  humans() {
    return [...this.game.planes.values()].filter((p) => p.kind === 'player');
  }

  enemies() {
    return [...this.game.planes.values()].filter((p) => p.kind === 'enemy' || p.kind === 'boss');
  }

  /** Jumlah manusia untuk skala (min 1). */
  playerScale() {
    return Math.max(1, this.game.activeHumans());
  }

  // ------------------------------------------------------------ waves
  budget(w) {
    let b = 4 + 3 * w;
    if (w % 3 === 0) b *= 1.5; // gelombang "spike"
    return Math.round(b * (1 + 0.5 * (this.playerScale() - 1)));
  }

  buildWave(w) {
    let left = this.budget(w);
    const pool = Object.entries(ENEMY_TYPES).filter(([, t]) => w >= t.minWave);
    const list = [];
    let guard = 100;
    while (left > 0 && guard-- > 0) {
      const afford = pool.filter(([, t]) => t.cost <= left);
      if (!afford.length) break;
      // gelombang awal didominasi drone; makin tinggi makin banyak tipe berat
      const weights = afford.map(([k, t]) => (k === 'drone' ? Math.max(1, 6 - w) : 1 + w * 0.35 * (t.cost / 3)));
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      let pick = afford[0];
      for (let i = 0; i < afford.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          pick = afford[i];
          break;
        }
      }
      list.push(pick[0]);
      left -= pick[1].cost;
    }
    return list;
  }

  startWave() {
    this.wave += 1;
    this.pending = this.buildWave(this.wave);
    this.nextSpawnAt = this.game.time;
    const spike = this.wave % 3 === 0;
    this.game.announce(spike ? `GELOMBANG ${this.wave}! ⚠ SERBUAN BESAR` : `GELOMBANG ${this.wave}!`, { priority: 2, team: 'B' });
    if (spike) this.game.voice('waveSpike', { count: this.wave });
  }

  spawnEnemy(type) {
    const t = ENEMY_TYPES[type];
    this.enemySeq += 1;
    const name = `${t.label}-${this.enemySeq}`;
    const p = this.game.spawn(
      { userId: `enemy-${this.enemySeq}`, uniqueId: name, nickname: name, avatarUrl: null, team: 'B' },
      { isBot: true, kind: 'enemy', maxHp: t.hp, silent: true },
    );
    if (!p) return null;
    p.personality = type;
    p.ai = { ...t, interval: t.interval, preferHumans: t.preferHumans ?? true };
    p.botCd = 800 + Math.random() * 1200;
    if (type === 'kamikaze') p.diveAt = this.game.time + 2500 + Math.random() * 2000;
    return p;
  }

  // ------------------------------------------------------------ boss
  spawnBoss() {
    const g = this.game;
    const n = this.playerScale();
    const hp = Math.round(CONFIG.BOSS_BASE_HP * (1 + CONFIG.BOSS_HP_PER_PLAYER * (n - 1)));
    const p = g.spawn(
      { userId: 'boss', uniqueId: 'BOSS', nickname: 'BOSS', avatarUrl: null, team: 'B' },
      { isBot: true, kind: 'boss', maxHp: hp, scale: 2.6, silent: true, force: true },
    );
    if (!p) return;
    const z = CONFIG.ZONE_B;
    p.orbitOverride = true; // boss: lintasan elips berpola, bukan terbang bebas
    p.orbit = { cx: CONFIG.WIDTH / 2, cy: z.top + (z.bottom - z.top) * 0.42, r: 260, ry: 70, w: 0.35, theta0: Math.PI / 2 };
    p.update(g.time);
    p.personality = 'boss';
    p.ai = { interval: 2000, spread: 8, damage: 1, preferHumans: true };
    p.botCd = 1500;
    p.ringAt = g.time + 6000;
    this.boss = p;
    this.bossSegment = 1;
    this.phase = 'boss';
    g.sound('bossWarn');
  }

  updateBoss(now, dtMs) {
    const g = this.game;
    const b = this.boss;
    if (!b || !g.planes.has(b.id)) return;
    const frac = b.hp / b.maxHp;
    const seg = frac > 2 / 3 ? 1 : frac > 1 / 3 ? 2 : 3;
    if (seg !== this.bossSegment) {
      this.bossSegment = seg;
      g.announce(seg === 2 ? 'BOSS MARAH! ⚠' : 'BOSS MENGAMUK! ⚠⚠', { priority: 3, team: 'B' });
      g.voice('bossRage');
      g.shake = Math.min(14, g.shake + 8);
    }
    if (g.round.phase === 'end') return;
    const enrage = seg === 3 ? 2 : 1;

    // serangan 1: tembakan beruntun 3 peluru ke manusia
    b.botCd -= dtMs * enrage * this.mult.fire;
    if (b.botCd <= 0) {
      b.botCd = b.ai.interval;
      const t = g.chooseTargetFor(b, now);
      if (t) for (let i = -1; i <= 1; i++) g.fire(b, t, { spreadDeg: 0, offsetDeg: i * 7, damage: 1, big: true });
    }

    // serangan 2 (segmen ≥2): cincin peluru — ditandai dulu (telegraph) supaya terasa adil
    if (seg >= 2) {
      if (!b.telegraphUntil && now >= b.ringAt) {
        b.telegraphUntil = now + (seg === 3 ? 1000 : 1500);
        g.sound('bossWarn');
      } else if (b.telegraphUntil && now >= b.telegraphUntil) {
        b.telegraphUntil = 0;
        b.ringAt = now + (seg === 3 ? 4500 : 7000);
        const n = seg === 3 ? 14 : 10;
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2;
          g.fireAngle(b, ang, { damage: 1, speed: 520, big: true });
        }
        g.shake = Math.min(14, g.shake + 4);
      }
    }
  }

  // ------------------------------------------------------------ kamikaze
  updateKamikaze(p, dt, now) {
    if (!p.diving) {
      if (now >= p.diveAt && !p.shielded) {
        p.diving = true;
        p.target = this.game.chooseTargetFor(p, now);
        this.game.sound('dive');
      }
      return;
    }
    const g = this.game;
    if (!p.target || !g.planes.has(p.target.id)) p.target = g.chooseTargetFor(p, now);
    const t = p.target;
    if (!t) return;
    const ang = Math.atan2(t.y - p.y, t.x - p.x);
    const speed = 300;
    p.vx = Math.cos(ang) * speed;
    p.vy = Math.sin(ang) * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle = ang;
    if (Math.hypot(t.x - p.x, t.y - p.y) < 36) {
      // meledak: damage ke target (kecuali shield), kamikaze ikut hancur tanpa skor
      if (!t.shielded) g.applyDamage(t, ENEMY_TYPES.kamikaze.diveDamage, { team: 'B', ownerId: p.id, ownerName: p.uniqueId, ownerIsBot: true, ownerKind: 'enemy' });
      g.removePlane(p);
      g.boom(p.x, p.y, 0.8);
    }
  }

  // ------------------------------------------------------------ wingman
  updateWingmen(now) {
    const g = this.game;
    const wings = [...g.planes.values()].filter((p) => p.kind === 'wingman' && !p.expireAt);
    const missing = CONFIG.COOP_WINGMEN - wings.length - this.wingRespawn.length;
    for (let i = 0; i < missing; i++) this.wingRespawn.push(now + (this.wave === 0 ? 300 * i : CONFIG.BOT_RESPAWN_DELAY_MS));
    this.wingRespawn.sort((a, b) => a - b);
    while (this.wingRespawn.length && this.wingRespawn[0] <= now) {
      this.wingRespawn.shift();
      this.wingSeq += 1;
      g.spawnWingman({ name: `WING-${this.wingSeq}`, team: 'A' });
    }
  }

  // ------------------------------------------------------------ threat level (DDA terlihat)
  onHumanDeath(now) {
    this.humanDeaths.push(now);
  }

  updateThreat(now) {
    if (now < this.nextThreatEval) return;
    this.nextThreatEval = now + CONFIG.THREAT_EVAL_MS;
    this.humanDeaths = this.humanDeaths.filter((t) => now - t < 30000);
    const hs = this.humans();
    if (!hs.length) return;
    const avgHp = hs.reduce((a, p) => a + p.hp / p.maxHp, 0) / hs.length;
    let dir = 0;
    if (this.humanDeaths.length === 0 && avgHp > 0.6) dir = 1; // pemain nyaman → naikkan
    else if (this.humanDeaths.length >= 2 || avgHp < 0.3) dir = -1; // pemain kewalahan → turunkan
    if (!dir || now - this.threatChangedAt < CONFIG.THREAT_CHANGE_MIN_MS) return;
    const next = Math.max(1, Math.min(5, this.threat + dir));
    if (next === this.threat) return;
    this.threat = next;
    this.threatChangedAt = now;
    this.game.toast(`ANCAMAN ${dir > 0 ? 'NAIK' : 'TURUN'} → LEVEL ${next}`, dir > 0 ? 'B' : 'A');
  }

  // ------------------------------------------------------------ main
  update(dtMs, now) {
    const g = this.game;
    const dt = dtMs / 1000;
    if (g.round.phase === 'end') return;

    this.updateWingmen(now);
    this.updateThreat(now);

    // boss masuk saat waktu tinggal sedikit
    const bossDue = g.round.timeLeft <= CONFIG.COOP_BOSS_AT_S * 1000;
    if (this.phase === 'waves' && bossDue) {
      this.phase = 'bossIncoming';
      this.pending = [];
      this.bossAt = now + 3000;
      g.announce('⚠ BOSS DATANG! ⚠', { priority: 3, team: 'B' });
      g.voice('bossIncoming');
    }
    if (this.phase === 'bossIncoming' && now >= this.bossAt) this.spawnBoss();

    // gelombang: status 'between' (jeda) ↔ 'active'
    if (this.phase === 'waves') {
      if (this.waveState !== 'active') {
        if (now >= this.nextWaveAt) {
          this.startWave();
          this.waveState = 'active';
        }
      } else {
        const alive = this.enemies().length;
        if (this.pending.length && now >= this.nextSpawnAt && alive < CONFIG.COOP_MAX_ENEMIES) {
          this.spawnEnemy(this.pending.shift());
          this.nextSpawnAt = now + 400;
        }
        if (!this.pending.length && alive === 0) {
          // gelombang habis → jeda (lebih lama setelah gelombang spike)
          this.waveState = 'between';
          this.nextWaveAt = now + (this.wave % 3 === 0 ? CONFIG.COOP_SPIKE_BREAK_MS : CONFIG.COOP_WAVE_BREAK_MS);
          g.toast(`Gelombang ${this.wave} beres! ✔`, 'A');
        }
      }
    }

    // musuh: kamikaze & tembakan
    for (const p of [...g.planes.values()]) {
      if (p.kind === 'enemy') {
        if (p.personality === 'kamikaze') this.updateKamikaze(p, dt, now);
        else updateBotFire(g, p, dtMs, now, this.mult);
      }
    }
    this.updateBoss(now, dtMs);
  }
}
