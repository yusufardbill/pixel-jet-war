// Slot & gerak orbit (TRD §4.4). Grid 5×5 per kubu, slot baru = yang paling jauh dari pesawat lain.
import { CONFIG } from './config.js';

const COLS = 5;
const ROWS = 5;

const rand = (a, b) => a + Math.random() * (b - a);

export class SlotGrid {
  constructor(team) {
    this.team = team;
    const zone = team === 'A' ? CONFIG.ZONE_A : CONFIG.ZONE_B;
    // inset supaya orbit terbesar (r + jitter) tetap di dalam zona; atas diberi ruang ekstra
    // karena avatar + nama digambar di atas pesawat.
    const inset = CONFIG.ORBIT_R_MAX + CONFIG.SLOT_JITTER;
    const left = CONFIG.SAFE_LEFT + inset;
    const right = CONFIG.WIDTH - CONFIG.SAFE_RIGHT - inset;
    const top = zone.top + inset + 110; // badge (avatar+nama+HP) ±126px di atas pesawat
    const bottom = Math.max(top, zone.bottom - inset);
    this.slots = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        this.slots.push({
          index: r * COLS + c,
          x: left + ((right - left) * c) / (COLS - 1),
          y: top + ((bottom - top) * r) / (ROWS - 1),
          taken: null,
        });
      }
    }
  }

  freeCount() {
    return this.slots.filter((s) => !s.taken).length;
  }

  /** Ambil slot kosong yang jarak minimumnya ke slot terisi paling besar. */
  acquire(owner) {
    const free = this.slots.filter((s) => !s.taken);
    if (!free.length) return null;
    const used = this.slots.filter((s) => s.taken);
    let best = null;
    let bestScore = -1;
    for (const s of free) {
      let minD = Infinity;
      for (const u of used) minD = Math.min(minD, Math.hypot(s.x - u.x, s.y - u.y));
      if (!used.length) minD = Math.random() * 1000; // kosong: acak
      const score = minD + Math.random() * 20; // sedikit acak supaya tidak monoton
      if (score > bestScore) {
        bestScore = score;
        best = s;
      }
    }
    best.taken = owner;
    return best;
  }

  release(slot) {
    if (slot) slot.taken = null;
  }

  /** Klaim slot dengan index tertentu (untuk restore snapshot). */
  acquireIndex(index, owner) {
    const s = this.slots[index];
    if (!s || s.taken) return this.acquire(owner);
    s.taken = owner;
    return s;
  }
}

export function makeOrbit(slot) {
  return {
    cx: slot.x + rand(-CONFIG.SLOT_JITTER, CONFIG.SLOT_JITTER),
    cy: slot.y + rand(-CONFIG.SLOT_JITTER, CONFIG.SLOT_JITTER),
    r: rand(CONFIG.ORBIT_R_MIN, CONFIG.ORBIT_R_MAX),
    w: rand(CONFIG.ORBIT_W_MIN, CONFIG.ORBIT_W_MAX) * (Math.random() < 0.5 ? -1 : 1),
    theta0: rand(0, Math.PI * 2),
  };
}

/** Posisi + sudut hadap (tangen orbit) pada waktu t (detik). */
export function orbitPose(o, t) {
  const th = o.theta0 + o.w * t;
  const x = o.cx + o.r * Math.cos(th);
  const ry = o.ry ?? o.r; // ry < r → orbit elips (dipakai boss)
  const y = o.cy + ry * Math.sin(th);
  // turunan posisi → arah terbang
  const vx = -o.r * o.w * Math.sin(th);
  const vy = ry * o.w * Math.cos(th);
  return { x, y, vx, vy, angle: Math.atan2(vy, vx) };
}
