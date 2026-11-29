// Gift → power-up. Prinsip (reports/Riset MVP 2 Pixel Jet War.md):
//  - Efek TETAP & diketahui (tanpa acak — hindari kesan judi), SEMENTARA, TANPA HEAL,
//    tidak pernah instan-menang.
//  - Tier ditentukan dari nilai koin (bukan nama), karena katalog gift beda per region.
//  - Gift termurah = laser yang sama persis dengan hasil meter like → gift membeli WAKTU,
//    bukan kekuatan eksklusif.
//  - Satu jet satu efek besar aktif; sisanya antre (maks GIFT_QUEUE_MAX).

export const GIFT_TIERS = [
  { min: 1000, effect: 'airstrike', label: 'SERANGAN UDARA', lockMs: 1500 },
  { min: 299, effect: 'wingman', label: 'WINGMAN', lockMs: 1500 },
  { min: 100, effect: 'overdrive', label: 'OVERDRIVE 8 DTK', lockMs: 8000 },
  { min: 10, effect: 'missiles', label: 'RUDAL ×4', lockMs: 2000 },
  { min: 5, effect: 'twin', label: 'TWIN GUN', lockMs: 5000 },
  { min: 1, effect: 'laser', label: 'LASER', lockMs: 8000 },
];

/** Tier untuk nilai koin tertentu (≥1). */
export function giftTier(diamonds) {
  const d = Math.max(1, Number(diamonds) || 1);
  return GIFT_TIERS.find((t) => d >= t.min) || GIFT_TIERS[GIFT_TIERS.length - 1];
}

/**
 * Legenda di banner: ikon + nama gift contoh per tier → efek. Ikon resmi TikTok dipakai
 * kalau sudah pernah diterima dari live (server menyimpan gambarnya); sebelum itu emoji.
 * Kecil & statis — sesuai panduan TikTok soal ajakan gift.
 */
export const GIFT_LEGEND = [
  { gift: 'Rose', emoji: '🌹', effect: 'LASER' },
  { gift: 'Finger Heart', emoji: '🫰', effect: 'TWIN' },
  { gift: 'Doughnut', emoji: '🍩', effect: 'RUDAL' },
  { gift: 'Hand Heart', emoji: '💗', effect: 'OVERDRIVE' },
  { gift: 'Corgi', emoji: '🐶', effect: 'WINGMAN' },
  { gift: 'Galaxy', emoji: '🌌', effect: 'SERANGAN UDARA' },
];
