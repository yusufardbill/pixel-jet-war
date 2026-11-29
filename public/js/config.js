// Tunable gameplay (TRD §6.2). Bisa di-override lewat query string, mis. ?ROUND_DURATION_S=60
export const CONFIG = {
  MAX_HP: 15, // TRD: 5 — dinaikkan; simulasi: umur pesawat ~5 dtk → ~20 dtk (rata-rata)
  BULLET_DAMAGE: 1,
  AMMO_CAP: 16, // TRD: 10 — menutup ±6 dtk tembakan di antara paket like (±5 dtk sekali)
  FIRE_INTERVAL_MS: 400, // TRD: 200 — interval untuk tapper santai
  FIRE_INTERVAL_FAST_MS: 300, // interval untuk tapper cepat (MVP 2)

  // --- MVP 2: like → tenaga (lihat public/js/power.js & reports/Riset MVP 2 Pixel Jet War.md) ---
  LIKE_INSTANT: 2, // like pertama di paket yang langsung dilepas (feedback instan)
  LIKE_FLOW_MS: 5000, // sisa paket dialirkan merata selama ini
  TAP_WINDOW_MS: 10000, // jendela untuk mengukur kecepatan tap
  TAP_RATE_SLOW: 1.5, // like/dtk → interval FIRE_INTERVAL_MS
  TAP_RATE_FAST: 3.5, // like/dtk → interval FIRE_INTERVAL_FAST_MS
  TAP_RATE_CAP: 4, // kecepatan efektif maksimum (auto-clicker tidak untung)
  LIKE_DR_WINDOW_MS: 5000, // diminishing returns meter per jendela:
  LIKE_DR_FULL: 10, //   like 1–10 = 1 poin
  LIKE_DR_HALF: 20, //   like 11–20 = 0,5 poin, sisanya 0
  OVERDRIVE_FULL: 30, // poin untuk 1 laser
  OVERDRIVE_CARRY: 0.5, // sisa meter yang disimpan setelah laser (× penuh)
  OVERDRIVE_DECAY_AFTER_MS: 15000, // meter meluruh kalau tidak ada like selama ini
  OVERDRIVE_DECAY_PER_S: 0.05,
  LASER_DURATION_MS: 2000, // beam pasti kena (kecuali target ber-shield)
  LASER_TICK_MS: 250,
  LASER_TICK_DAMAGE: 0.5, // 8 tick × 0,5 = 4 HP
  LASER_COOLDOWN_MS: 4000, // jeda setelah laser selesai
  ANNOUNCE_MS: 1800, // durasi tiap pengumuman di layar

  // --- MVP 2 (P1): mode co-op untuk 1–2 penonton (lihat public/js/coop.js) ---
  COOP_ENABLED: true,
  COOP_TEAM_A_NAME: 'PILOT',
  COOP_TEAM_B_NAME: 'MESIN',
  COOP_WINGMEN: 2, // bot sekutu yang menemani penonton
  COOP_MAX_ENEMIES: 12, // musuh bersamaan maks
  COOP_BOSS_AT_S: 95, // boss datang saat sisa waktu ronde ≤ ini (hasil simulasi)
  COOP_WAVE_BREAK_MS: 3500, // jeda antar gelombang
  COOP_SPIKE_BREAK_MS: 6000, // jeda setelah gelombang besar (tiap ke-3)
  BOSS_BASE_HP: 160, // simulasi: 2 penonton ±55–75 dtk; 1 tapper cepat menang ±5/6; tapper santai kalah tipis
  BOSS_HP_PER_PLAYER: 0.45, // HP × (1 + 0,45·(n−1))
  WINGMAN_BOSS_DAMAGE: 0.5,
  THREAT_START: 2, // level ancaman awal (1–5)
  THREAT_EVAL_MS: 5000,
  THREAT_CHANGE_MIN_MS: 20000, // maks berubah 1 level per 20 dtk

  // --- gift (lihat public/js/gifts.js) ---
  GIFT_QUEUE_MAX: 6, // efek gift yang antre per jet
  AIRSTRIKE_SPACING_MS: 10000, // jeda global antar serangan udara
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
  ROUND_END_SCREEN_MS: 10000, // layar hasil: MVP, top tapper, top gifter, rekor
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
  FLIGHT_MODE: 'free', // 'free' = terbang bebas ke titik acak (MVP 2) | 'orbit' = lingkaran (TRD)
  FLIGHT_SPEED_MIN: 110, // px/dtk
  FLIGHT_SPEED_MAX: 170,
  FLIGHT_ROAM: 200, // radius jelajah dari slot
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
  SHOW_DEMO_TAG: true, // label 'DEMO · TIKTOK OFFLINE' (matikan untuk rekaman promo: ?SHOW_DEMO_TAG=0)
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
