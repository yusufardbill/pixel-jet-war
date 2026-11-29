// Tunable gameplay (TRD §6.2). Bisa di-override lewat query string, mis. ?ROUND_DURATION_S=60
export const CONFIG = {
  MAX_HP: 15, // TRD: 5 — dinaikkan; simulasi: umur pesawat ~5 dtk → ~20 dtk (rata-rata)
  BULLET_DAMAGE: 1,
  AMMO_CAP: 10,
  FIRE_INTERVAL_MS: 400, // TRD: 200 — diperlambat supaya 1 paket like tidak langsung membunuh
  BULLET_SPEED: 900,
  BULLET_LIFETIME_MS: 2500,
  AIM_SPREAD_DEG: 4, // TRD: 6 — diturunkan supaya hit rate live sepi ~70% (hasil simulasi)
  AIM_LEAD: 0.5, // 0..1 — porsi prediksi gerak target; mengatur hit rate (~60–75%)
  HIT_RADIUS: 28,
  SPAWN_SHIELD_MS: 2000,
  JOIN_COOLDOWN_MS: 3000,
  MAX_PLANES_PER_TEAM: 25,
  QUEUE_EXPIRE_MS: 120000,
  ROUND_DURATION_S: 300,
  // Target kill ronde menyesuaikan jumlah pemain: maks(MIN, PER_PLAYER × pemain terbanyak ronde ini).
  // TRD: tetap 50 — di live ramai ronde jadi selesai ±1 menit. Target hanya naik, tidak turun.
  ROUND_TARGET_MIN_KILLS: 30,
  ROUND_KILLS_PER_PLAYER: 4,
  HP_BAR_SEGMENTS: 5,
  ROUND_END_SCREEN_MS: 8000,
  SUDDEN_DEATH_S: 30,
  BOTS_ENABLED: true,
  // Bot: jumlah tetap per kubu (pemain asli MENAMBAH, bukan menggantikan bot → 4 vs 3).
  // TRD: bot hanya pengisi sampai 2 pemain per kubu dan mundur saat pemain asli masuk.
  BOTS_PER_TEAM: 3,
  BOT_RESPAWN_DELAY_MS: 10000, // jeda bot yang mati sebelum muncul lagi
  BOT_RETIRE_AT_PLAYERS: 12, // live sudah ramai (total pemain asli ≥ ini) → bot yang mati tidak diganti
  BOT_FIRE_INTERVAL_MS: 1500,
  BOT_KILLS_COUNT: true,
  TEAM_A_NAME: 'KUBU A',
  TEAM_B_NAME: 'KUBU B',
  SAFE_TOP: 180,
  SAFE_BOTTOM: 1640, // TRD: 1340 — arena diperbesar; bagian bawah arena bisa tertimpa kolom komen TikTok
  SAFE_RIGHT: 24, // TRD: 160 — arena full width; tombol TikTok kanan-bawah bisa menutupi sebagian pesawat
  SAFE_LEFT: 24,

  // --- layout & feel (turunan, jarang diubah) ---
  WIDTH: 1080,
  HEIGHT: 1920,
  ZONE_B: { top: 430, bottom: 1015 }, // kubu B (atas, merah, menghadap bawah)
  ZONE_A: { top: 1055, bottom: 1640 }, // kubu A (bawah, biru, menghadap atas)
  ORBIT_R_MIN: 50,
  ORBIT_R_MAX: 120,
  ORBIT_W_MIN: 0.6,
  ORBIT_W_MAX: 1.2,
  SLOT_JITTER: 30,
  PIXEL_SCALE: 4,
  NO_TARGET_HINT_THROTTLE_MS: 10000,
  KILLFEED_MAX: 5,
  KILLFEED_TTL_MS: 5000,
  TOAST_MAX: 3,
  TOAST_TTL_MS: 2500,
  SNAPSHOT_INTERVAL_MS: 5000,
  SHOW_FPS: false,
};

// Override dari query string (untuk tes cepat: ?ROUND_DURATION_S=30&SHOW_FPS=1)
const qs = new URLSearchParams(location.search);
for (const [k, v] of qs) {
  if (!(k in CONFIG) || typeof CONFIG[k] === 'object') continue;
  const cur = CONFIG[k];
  if (typeof cur === 'number') {
    const n = Number(v);
    if (Number.isFinite(n)) CONFIG[k] = n;
  } else if (typeof cur === 'boolean') CONFIG[k] = ['1', 'true', 'yes'].includes(v.toLowerCase());
  else CONFIG[k] = v;
}

export const TEAM_COLORS = {
  A: { main: '#3aa0ff', light: '#9fd4ff', dark: '#1550a8', bullet: '#bfe6ff' },
  B: { main: '#ff4d5a', light: '#ffb0b5', dark: '#a8152a', bullet: '#ffd0d3' },
};
