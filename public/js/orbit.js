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

// ---------------------------------------------------------------------------
// Model terbang "bebas" (MVP 2): pesawat terbang ke titik tujuan acak di sekitar slotnya,
// dengan kecepatan belok terbatas (momentum), kecepatan yang berubah-ubah, sedikit goyangan,
// dan banking saat belok. Lebih hidup daripada orbit lingkaran sempurna.
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2;

function zoneBounds(team) {
  const z = team === 'A' ? CONFIG.ZONE_A : CONFIG.ZONE_B;
  return {
    left: CONFIG.SAFE_LEFT + 60,
    right: CONFIG.WIDTH - CONFIG.SAFE_RIGHT - 60,
    top: z.top + 150, // ruang untuk avatar + nama di atas pesawat
    bottom: z.bottom - 50,
  };
}

export function makeFlight(slot, team) {
  const b = zoneBounds(team);
  const f = {
    team,
    home: { x: slot.x, y: slot.y },
    bounds: b,
    x: Math.max(b.left, Math.min(b.right, slot.x + rand(-30, 30))),
    y: Math.max(b.top, Math.min(b.bottom, slot.y + rand(-30, 30))),
    heading: rand(0, TAU),
    base: rand(CONFIG.FLIGHT_SPEED_MIN, CONFIG.FLIGHT_SPEED_MAX),
    maxTurn: rand(1.6, 2.6), // rad/dtk
    wobFreq: rand(0.4, 0.9),
    spFreq: rand(0.2, 0.5),
    phase: rand(0, TAU),
    bank: 0,
    wx: 0,
    wy: 0,
    retargetAt: 0,
  };
  pickWaypoint(f, 0);
  return f;
}

function pickWaypoint(f, now) {
  const r = CONFIG.FLIGHT_ROAM;
  const a = rand(0, TAU);
  const d = rand(r * 0.35, r);
  f.wx = Math.max(f.bounds.left, Math.min(f.bounds.right, f.home.x + Math.cos(a) * d));
  f.wy = Math.max(f.bounds.top, Math.min(f.bounds.bottom, f.home.y + Math.sin(a) * d * 0.7));
  f.retargetAt = now + rand(2000, 5000);
}

/** Satu langkah terbang. Kembalikan pose { x, y, vx, vy, angle, bank }. */
export function stepFlight(f, dt, now) {
  if (now >= f.retargetAt || Math.hypot(f.wx - f.x, f.wy - f.y) < 50) pickWaypoint(f, now);
  const t = now / 1000;
  let desired = Math.atan2(f.wy - f.y, f.wx - f.x) + Math.sin(t * f.wobFreq * TAU + f.phase) * 0.35;
  // keluar batas zona → putar balik ke tengah dengan tegas
  const b = f.bounds;
  if (f.x < b.left - 40 || f.x > b.right + 40 || f.y < b.top - 60 || f.y > b.bottom + 40) {
    desired = Math.atan2((b.top + b.bottom) / 2 - f.y, (b.left + b.right) / 2 - f.x);
  }
  let diff = desired - f.heading;
  while (diff > Math.PI) diff -= TAU;
  while (diff < -Math.PI) diff += TAU;
  const maxStep = f.maxTurn * dt;
  const turn = Math.max(-maxStep, Math.min(maxStep, diff));
  f.heading += turn;
  const turnK = maxStep > 0 ? turn / maxStep : 0; // -1..1
  f.bank += (turnK - f.bank) * Math.min(1, dt * 6); // halus
  const speed = f.base * (0.85 + 0.15 * Math.sin(t * f.spFreq * TAU + f.phase * 1.7)) * (1 - 0.3 * Math.abs(f.bank));
  const vx = Math.cos(f.heading) * speed;
  const vy = Math.sin(f.heading) * speed;
  f.x += vx * dt;
  f.y += vy * dt;
  return { x: f.x, y: f.y, vx, vy, angle: f.heading, bank: f.bank };
}
