// AI bot & musuh: kepribadian yang bisa dibaca penonton + aturan target yang adil.
//  - Bot lebih suka menembak jet manusia (bobot 3:1), tapi maks 2 bot mengeroyok 1 manusia.
//  - Sniper membidik dulu 1,5 dtk (garis merah terlihat) sebelum menembak — bisa "dibaca".
//  - Interval & sebaran dikali pengali threat level (co-op) — lihat coop.js.
import { CONFIG } from './config.js';

const DEG = Math.PI / 180;

/** Profil tembak per kepribadian (bot PvP). */
export const PERSONALITIES = {
  rookie: { label: 'ROOKIE', interval: 1600, spread: 16, damage: 1, preferHumans: false },
  hunter: { label: 'HUNTER', interval: 1300, spread: 9, damage: 1, preferHumans: true },
  sniper: { label: 'SNIPER', interval: 3600, spread: 1.5, damage: 2, preferHumans: true, charge: 1500, speed: 1500 },
};

/** Pilih kepribadian acak untuk bot PvP (rookie paling sering). */
export function rollPersonality() {
  const r = Math.random();
  return r < 0.45 ? 'rookie' : r < 0.8 ? 'hunter' : 'sniper';
}

/** Hitung berapa bot yang sedang menarget jet manusia h. */
function attackersOf(game, h, except) {
  let n = 0;
  for (const p of game.planes.values()) if (p !== except && p.target === h && (p.kind === 'bot' || p.kind === 'enemy' || p.kind === 'boss')) n++;
  return n;
}

const isHuman = (p) => p.kind === 'player';

/**
 * Target bot: skor = bobot / (1 + jarak/500). Manusia berbobot 3 (kalau prefer), tapi
 * manusia yang sudah dikeroyok 2 bot dilewati. Target dipertahankan ±3 dtk (tidak lompat-lompat).
 */
export function chooseBotTarget(game, p, now) {
  const keep = p.target && game.planes.has(p.target.id) && !p.target.shielded && p.target.team !== p.team;
  if (keep && now < p.targetUntil) return p.target;
  const prefer = p.ai?.preferHumans ?? true;
  let best = null;
  let bestScore = -1;
  for (const q of game.planes.values()) {
    if (q.team === p.team || q.shielded) continue;
    let w = 1;
    if (isHuman(q)) {
      if (attackersOf(game, q, p) >= 2) continue;
      w = prefer ? 3 : 1;
    }
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    const score = (w / (1 + d / 500)) * (0.85 + Math.random() * 0.3);
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  p.target = best;
  p.targetUntil = now + 3000;
  return best;
}

/**
 * Jalankan AI tembak satu bot (PvP bot / musuh co-op / wingman).
 * @param mult { fire: pengali kecepatan tembak, spread: pengali sebaran } dari threat level
 */
export function updateBotFire(game, p, dtMs, now, mult = { fire: 1, spread: 1 }) {
  const ai = p.ai;
  if (!ai || ai.noGun) return;

  // sniper: fase membidik → tembak
  if (p.chargeUntil) {
    if (now < p.chargeUntil) {
      if (!p.target || !game.planes.has(p.target.id)) p.chargeUntil = 0; // target hilang → batal
      return;
    }
    p.chargeUntil = 0;
    if (p.target && game.planes.has(p.target.id) && !p.target.shielded) {
      game.fire(p, p.target, { spreadDeg: ai.spread * mult.spread, damage: ai.damage, speed: ai.speed, big: true });
    }
    p.botCd = ai.interval / mult.fire;
    return;
  }

  p.botCd -= dtMs;
  if (p.botCd > 0) return;
  const t = chooseBotTarget(game, p, now);
  p.botCd = (ai.interval / mult.fire) * (0.8 + Math.random() * 0.4);
  if (!t) return;
  if (ai.charge) {
    p.chargeUntil = now + ai.charge;
    p.chargeStart = now;
    game.sound('charge');
    return;
  }
  const burst = ai.burst || 1;
  for (let i = 0; i < burst; i++) {
    game.fire(p, t, { spreadDeg: ai.spread * mult.spread + i * 3, damage: ai.damage, speed: ai.speed });
  }
}

export { DEG };
